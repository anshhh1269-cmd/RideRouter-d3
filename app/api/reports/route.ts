import { NextResponse } from "next/server"

const REPORT_HRS: Record<string, number> = {
  crash: 12, flood: 12, blocked_lane: 24, obstruction: 24, other: 24,
  construction: 48, unsafe_intersection: 48, difficult_crossing: 48,
  difficult_junction: 48, pothole: 72, drain_cover: 72, surface_damage: 72,
}

const webhook = process.env.GOOGLE_SHEETS_WEBHOOK_URL

async function nearestRoad(latitude: number, longitude: number) {
  const query = `[out:json][timeout:4];way(around:45,${latitude},${longitude})[highway][name];out tags center 1;`
  try {
    const response = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    })
    const data = response.ok ? await response.json() : null
    return typeof data?.elements?.[0]?.tags?.name === "string" ? data.elements[0].tags.name : "Not matched in OpenStreetMap"
  } catch { return "Not matched in OpenStreetMap" }
}

export async function GET() {
  if (!webhook) {
    return NextResponse.json({ error: "Shared reports are not configured. Set GOOGLE_SHEETS_WEBHOOK_URL." }, { status: 503, headers: { "cache-control": "no-store" } })
  }
  try {
    const response = await fetch(webhook, { method: "GET", signal: AbortSignal.timeout(10000), cache: "no-store" })
    if (!response.ok) throw new Error("Shared reports are unavailable")
    const reports = await response.json()
    const now = Date.now()
    const clean = Array.isArray(reports) ? reports.filter((r: any) =>
      Number.isFinite(r.latitude) && Number.isFinite(r.longitude) &&
      new Date(r.expires_at).getTime() > now
    ) : []
    return NextResponse.json(clean, { headers: { "cache-control": "no-store" } })
  } catch { return NextResponse.json({ error: "Could not load shared rider reports." }, { status: 502, headers: { "cache-control": "no-store" } }) }
}

export async function POST(request: Request) {
  let body: { report_type?: unknown; note?: unknown; latitude?: unknown; longitude?: unknown }
  try { body = await request.json() } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }) }

  if (!webhook) return NextResponse.json({ error: "Shared reports are not configured. Set GOOGLE_SHEETS_WEBHOOK_URL." }, { status: 503 })

  const { report_type, note, latitude, longitude } = body
  if (typeof report_type !== "string" || !Object.hasOwn(REPORT_HRS, report_type)) return NextResponse.json({ error: "Choose a valid cycling road issue." }, { status: 400 })
  if (typeof latitude !== "number" || typeof longitude !== "number" || !Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < 13.35 || latitude > 14.05 || longitude < 100.25 || longitude > 101.03) return NextResponse.json({ error: "A valid Bangkok report location is required." }, { status: 400 })

  const id = `rr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  const road_name = await nearestRoad(latitude, longitude)
  const now = new Date().toISOString()
  const report = {
    id,
    report_type,
    note: typeof note === "string" ? note.trim().slice(0, 240) : "",
    latitude,
    longitude,
    road_name,
    created_at: now,
    expires_at: new Date(Date.now() + REPORT_HRS[report_type] * 36e5).toISOString(),
    device: "web",
    status: "active",
  }

  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "road_report", report }),
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) throw new Error("Shared report sheet rejected the report")
    return NextResponse.json({ ok: true, shared: true, sheetSynced: true, report }, { status: 201 })
  } catch { return NextResponse.json({ error: "Could not save the shared report. Check the spreadsheet connection and try again." }, { status: 502 }) }
}

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
