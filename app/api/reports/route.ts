import { NextResponse } from "next/server"

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://mishbgyzhswkiccvwnpi.supabase.co"
const SB_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_jVpZFihicDaNDx1CPEQabA_ryiCqOq9"
const SB_SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || ""

const REPORT_HRS: Record<string, number> = {
  crash: 12, flood: 12, blocked_lane: 24, obstruction: 24, other: 24,
  construction: 48, unsafe_intersection: 48, difficult_crossing: 48,
  difficult_junction: 48, pothole: 72, drain_cover: 72, surface_damage: 72,
}

export async function POST(request: Request) {
  let body: { report_type?: unknown; note?: unknown; latitude?: unknown; longitude?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }

  const { report_type, note, latitude, longitude } = body
  if (!report_type || typeof report_type !== "string") {
    return NextResponse.json({ error: "report_type is required." }, { status: 400 })
  }
  if (typeof latitude !== "number" || typeof longitude !== "number") {
    return NextResponse.json({ error: "Valid latitude and longitude are required." }, { status: 400 })
  }

  const hrs = REPORT_HRS[report_type] || 24
  const draft = {
    report_type,
    note: typeof note === "string" ? note.trim().slice(0, 240) : "",
    latitude,
    longitude,
    severity: "medium",
    expires_at: new Date(Date.now() + hrs * 36e5).toISOString(),
  }

  // Prefer the service role key so inserts work regardless of RLS; fall back to anon key.
  const key = SB_SERVICE || SB_ANON
  const headers: Record<string, string> = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  }

  try {
    const response = await fetch(`${SB_URL}/rest/v1/road_reports`, {
      method: "POST",
      headers,
      body: JSON.stringify(draft),
      signal: AbortSignal.timeout(10000),
    })
    const bodyText = await response.text()
    if (!response.ok) {
      return NextResponse.json(
        { error: `Supabase ${response.status}: ${bodyText.slice(0, 200)}` },
        { status: response.status >= 500 ? 502 : 400 },
      )
    }
    return NextResponse.json({ ok: true }, { status: 200 })
  } catch (error) {
    console.error("[reports] submit failed:", error)
    return NextResponse.json(
      { error: "Could not submit report. Check your connection and try again." },
      { status: 502 },
    )
  }
}

export const runtime = "nodejs"
