import { NextRequest, NextResponse } from "next/server"
import { readProfile, SESSION_COOKIE } from "../google/route"

export async function GET(request: NextRequest) {
  const profile = readProfile(request.cookies.get(SESSION_COOKIE)?.value)
  return NextResponse.json({
    authenticated: Boolean(profile),
    googleConfigured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && (process.env.GOOGLE_SESSION_SECRET || process.env.GOOGLE_CLIENT_SECRET)),
    profile,
  }, { headers: { "cache-control": "no-store" } })
}

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
