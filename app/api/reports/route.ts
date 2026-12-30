import { NextResponse } from "next/server"

const REPORT_HRS: Record<string, number> = {
  crash: 12, flood: 12, blocked_lane: 24, obstruction: 24, other: 24,
  construction: 48, unsafe_intersection: 48, difficult_crossing: 48,
  difficult_junction: 48, pothole: 72, drain_cover: 72, surface_damage: 72,
}

const webhook = process.env.GOOGLE_SHEETS_WEBHOOK_URL

export async function GET() {
  if (!webhook) return NextResponse.json([], { headers: { "cache-control": "no-store" } })
  try {
    const response = await fetch(webhook, { method: "GET", signal: AbortSignal.timeout(8000), cache: "no-store" })
    if (!response.ok) throw new Error("Report store unavailable")
    const reports = await response.json()
    return NextResponse.json(Array.isArray(reports) ? reports : [], { headers: { "cache-control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Could not load community reports." }, { status: 502 })
  }
}

export async function POST(request: Request) {
  let body: { report_type?: unknown; note?: unknown; latitude?: unknown; longitude?: unknown }
  try { body = await request.json() } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }) }
  const { report_type, note, latitude, longitude } = body
  if (typeof report_type !== "string" || !Object.hasOwn(REPORT_HRS, report_type)) return NextResponse.json({ error: "Choose a valid cycling road issue." }, { status: 400 })
  if (typeof latitude !== "number" || typeof longitude !== "number" || !Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < 13.35 || latitude > 14.05 || longitude < 100.25 || longitude > 101.03) return NextResponse.json({ error: "A valid Bangkok report location is required." }, { status: 400 })
  if (!webhook) return NextResponse.json({ error: "Free shared report storage is not configured. Set GOOGLE_SHEETS_WEBHOOK_URL to a Google Apps Script web app URL." }, { status: 503 })
  const draft = { id: crypto.randomUUID(), report_type, note: typeof note === "string" ? note.trim().slice(0, 240) : "", latitude, longitude, created_at: new Date().toISOString(), expires_at: new Date(Date.now() + REPORT_HRS[report_type] * 36e5).toISOString() }
  try {
    const response = await fetch(webhook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: "road_report", report: draft }), signal: AbortSignal.timeout(10000) })
    if (!response.ok) return NextResponse.json({ error: "The free report sheet rejected the report. Please reconnect and try again." }, { status: 502 })
    return NextResponse.json({ ok: true, sheetConfigured: true, sheetSynced: true })
  } catch {
    return NextResponse.json({ error: "Could not reach the free report sheet. Check your connection and try again." }, { status: 502 })
  }
}

export const runtime = "nodejs"
