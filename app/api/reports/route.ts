import { NextResponse } from "next/server"

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://mishbgyzhswkiccvwnpi.supabase.co"
const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_jVpZFihicDaNDx1CPEQabA_ryiCqOq9"
const REPORT_HRS: Record<string, number> = {
  crash: 12, flood: 12, blocked_lane: 24, obstruction: 24, other: 24,
  construction: 48, unsafe_intersection: 48, difficult_crossing: 48,
  difficult_junction: 48, pothole: 72, drain_cover: 72, surface_damage: 72,
}
const headers = {
  apikey: SB_KEY,
  Authorization: `Bearer ${SB_KEY}`,
  "Content-Type": "application/json",
}

async function nearestRoadName(latitude: number, longitude: number) {
  const query = `[out:json][timeout:4];way(around:35,${latitude},${longitude})[highway][name];out tags center 1;`
  try {
    const response = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    })
    if (!response.ok) return "Not matched in OpenStreetMap"
    const data = await response.json()
    return typeof data.elements?.[0]?.tags?.name === "string" ? data.elements[0].tags.name : "Not matched in OpenStreetMap"
  } catch {
    return "Not matched in OpenStreetMap"
  }
}

export async function GET() {
  try {
    const url = new URL(`${SB_URL}/rest/v1/road_reports`)
    url.searchParams.set("select", "id,report_type,note,latitude,longitude,created_at,expires_at")
    url.searchParams.set("expires_at", `gt.${new Date().toISOString()}`)
    url.searchParams.set("order", "created_at.desc")
    url.searchParams.set("limit", "120")
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(8000), cache: "no-store" })
    if (!response.ok) return NextResponse.json({ error: "Could not load community reports." }, { status: 502 })
    return NextResponse.json(await response.json(), { headers: { "cache-control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Could not load community reports." }, { status: 502 })
  }
}

export async function POST(request: Request) {
  let body: { report_type?: unknown; note?: unknown; latitude?: unknown; longitude?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }
  const { report_type, note, latitude, longitude } = body
  if (typeof report_type !== "string" || !Object.hasOwn(REPORT_HRS, report_type)) {
    return NextResponse.json({ error: "Choose a valid cycling road issue." }, { status: 400 })
  }
  if (
    typeof latitude !== "number" || typeof longitude !== "number" ||
    !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
    latitude < 13.35 || latitude > 14.05 || longitude < 100.25 || longitude > 101.03
  ) {
    return NextResponse.json({ error: "A valid Bangkok report location is required." }, { status: 400 })
  }
  const draft = {
    report_type,
    note: typeof note === "string" ? note.trim().slice(0, 240) : "",
    latitude,
    longitude,
    severity: "medium",
    expires_at: new Date(Date.now() + REPORT_HRS[report_type] * 36e5).toISOString(),
  }
  try {
    const response = await fetch(`${SB_URL}/rest/v1/road_reports`, {
      method: "POST",
      headers: { ...headers, Prefer: "return=representation" },
      body: JSON.stringify(draft),
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) {
      console.error("[reports] Supabase insert failed:", response.status, (await response.text()).slice(0, 200))
      return NextResponse.json({ error: "Could not publish the report. Please try again." }, { status: 502 })
    }
    const sheetUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL
    let sheetSynced = false
    if (sheetUrl) {
      try {
        const road_name = await nearestRoadName(latitude, longitude)
        const sheetResponse = await fetch(sheetUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event: "road_report", report: { ...draft, road_name } }),
          signal: AbortSignal.timeout(8000),
        })
        sheetSynced = sheetResponse.ok
        if (!sheetSynced) console.error("[reports] spreadsheet webhook returned", sheetResponse.status)
      } catch (error) {
        console.error("[reports] spreadsheet webhook failed:", error)
      }
    }
    return NextResponse.json({ ok: true, sheetConfigured: Boolean(sheetUrl), sheetSynced }, { status: 200 })
  } catch (error) {
    console.error("[reports] submit failed:", error)
    return NextResponse.json({ error: "Could not publish the report. Check your connection and try again." }, { status: 502 })
  }
}

export const runtime = "nodejs"
