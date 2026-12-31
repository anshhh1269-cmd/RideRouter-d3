import { NextResponse } from "next/server"

const REPORT_HRS: Record<string, number> = {
  crash: 12, flood: 12, blocked_lane: 24, obstruction: 24, other: 24,
  construction: 48, unsafe_intersection: 48, difficult_crossing: 48,
  difficult_junction: 48, pothole: 72, drain_cover: 72, surface_damage: 72,
}
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://mishbgyzhswkiccvwnpi.supabase.co"
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "sb_publishable_jVpZFihicDaNDx1CPEQabA_ryiCqOq9"
const webhook = process.env.GOOGLE_SHEETS_WEBHOOK_URL
const reportHeaders = { apikey: SUPABASE_ANON_KEY, authorization: `Bearer ${SUPABASE_ANON_KEY}`, "content-type": "application/json" }

async function nearestRoad(latitude: number, longitude: number) {
  const query = `[out:json][timeout:4];way(around:45,${latitude},${longitude})[highway][name];out tags center 1;`
  try {
    const response = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" }, body: `data=${encodeURIComponent(query)}`, signal: AbortSignal.timeout(5000), cache: "no-store" })
    const data = response.ok ? await response.json() : null
    return typeof data?.elements?.[0]?.tags?.name === "string" ? data.elements[0].tags.name : "Not matched in OpenStreetMap"
  } catch { return "Not matched in OpenStreetMap" }
}

export async function GET() {
  try {
    const query = new URLSearchParams({ select: "id,report_type,note,latitude,longitude,created_at,expires_at", expires_at: `gt.${new Date().toISOString()}`, order: "created_at.desc", limit: "80" })
    const response = await fetch(`${SUPABASE_URL}/rest/v1/road_reports?${query}`, { headers: reportHeaders, signal: AbortSignal.timeout(8000), cache: "no-store" })
    if (!response.ok) throw new Error("Shared reports are unavailable")
    const reports = await response.json()
    return NextResponse.json(Array.isArray(reports) ? reports : [], { headers: { "cache-control": "no-store" } })
  } catch { return NextResponse.json({ error: "Could not load shared rider reports." }, { status: 502, headers: { "cache-control": "no-store" } }) }
}

export async function POST(request: Request) {
  let body: { action?: unknown; report_id?: unknown; report_type?: unknown; note?: unknown; latitude?: unknown; longitude?: unknown }
  try { body = await request.json() } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }) }
  if (body.action === "resolve") {
    if (!webhook) return NextResponse.json({ error: "Reports expire automatically; shared manual clearing is not enabled." }, { status: 501 })
    if (typeof body.report_id !== "string" || body.report_id.length > 100) return NextResponse.json({ error: "A valid report ID is required." }, { status: 400 })
    try {
      const response = await fetch(webhook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: "resolve_report", id: body.report_id }), signal: AbortSignal.timeout(10000) })
      if (!response.ok) throw new Error("Resolve failed")
      return NextResponse.json({ ok: true })
    } catch { return NextResponse.json({ error: "Could not update the shared report." }, { status: 502 }) }
  }

  const { report_type, note, latitude, longitude } = body
  if (typeof report_type !== "string" || !Object.hasOwn(REPORT_HRS, report_type)) return NextResponse.json({ error: "Choose a valid cycling road issue." }, { status: 400 })
  if (typeof latitude !== "number" || typeof longitude !== "number" || !Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < 13.35 || latitude > 14.05 || longitude < 100.25 || longitude > 101.03) return NextResponse.json({ error: "A valid Bangkok report location is required." }, { status: 400 })

  const record = {
    report_type,
    note: typeof note === "string" ? note.trim().slice(0, 240) : "",
    latitude,
    longitude,
    severity: "medium",
    expires_at: new Date(Date.now() + REPORT_HRS[report_type] * 36e5).toISOString(),
  }
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/road_reports`, {
      method: "POST",
      headers: { ...reportHeaders, Prefer: "return=representation" },
      body: JSON.stringify(record),
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) throw new Error("Shared report database rejected the report")
    const [saved] = await response.json()
    if (!saved?.id) throw new Error("Shared report database did not return the saved report")
    const report = { ...saved, road_name: await nearestRoad(latitude, longitude) }
    let sheetSynced = false
    if (webhook) {
      try {
        const sheetResponse = await fetch(webhook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: "road_report", report }), signal: AbortSignal.timeout(10000) })
        sheetSynced = sheetResponse.ok
      } catch {}
    }
    return NextResponse.json({ ok: true, shared: true, sheetConfigured: Boolean(webhook), sheetSynced, report }, { status: 201 })
  } catch { return NextResponse.json({ error: "Could not save the shared report. Check the database connection and try again." }, { status: 502 }) }
}

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
