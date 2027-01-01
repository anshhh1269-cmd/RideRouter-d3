import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"

const STATE_COOKIE = "rr_google_oauth_state"
const SESSION_COOKIE = "rr_profile_session"
const SESSION_DAYS = 30

type Profile = { sub: string; name: string; email: string; picture: string; exp: number }

function sessionSecret() {
  return process.env.GOOGLE_SESSION_SECRET || process.env.GOOGLE_CLIENT_SECRET || ""
}

function sign(value: string) {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url")
}

function cookieOptions(maxAge: number) {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge }
}

function returnHome(request: NextRequest) {
  return NextResponse.redirect(new URL("/", request.url))
}

export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET
  if (!clientId || !clientSecret || !sessionSecret()) {
    return NextResponse.json({ error: "Google sign-in is not configured." }, { status: 503, headers: { "cache-control": "no-store" } })
  }

  const code = request.nextUrl.searchParams.get("code")
  if (request.nextUrl.searchParams.has("error")) {
    const response = returnHome(request)
    response.cookies.set(STATE_COOKIE, "", cookieOptions(0))
    return response
  }
  if (!code) {
    const state = randomBytes(32).toString("base64url")
    const redirectUri = new URL("/api/auth/google", request.url).toString()
    const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth")
    authorize.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state,
      prompt: "select_account",
    }).toString()
    const response = NextResponse.redirect(authorize)
    response.cookies.set(STATE_COOKIE, state, cookieOptions(600))
    return response
  }

  const receivedState = request.nextUrl.searchParams.get("state") || ""
  const expectedState = request.cookies.get(STATE_COOKIE)?.value || ""
  const clearState = (response: NextResponse) => response.cookies.set(STATE_COOKIE, "", cookieOptions(0))
  if (!expectedState || receivedState.length !== expectedState.length || !timingSafeEqual(Buffer.from(receivedState), Buffer.from(expectedState))) {
    return clearState(returnHome(request))
  }

  const redirectUri = new URL("/api/auth/google", request.url).toString()
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" }),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  }).catch(() => null)
  if (!tokenResponse?.ok) return clearState(returnHome(request))

  const tokens = await tokenResponse.json().catch(() => null)
  if (typeof tokens?.access_token !== "string") return clearState(returnHome(request))
  const userResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${tokens.access_token}`, accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  }).catch(() => null)
  if (!userResponse?.ok) return clearState(returnHome(request))
  const user = await userResponse.json().catch(() => null)
  if (typeof user?.sub !== "string" || typeof user?.email !== "string" || user.email_verified !== true) return clearState(returnHome(request))

  const profile: Profile = {
    sub: user.sub,
    name: typeof user.name === "string" ? user.name.slice(0, 100) : user.email,
    email: user.email.slice(0, 254),
    picture: typeof user.picture === "string" && user.picture.startsWith("https://") ? user.picture.slice(0, 1000) : "",
    exp: Date.now() + SESSION_DAYS * 86400000,
  }
  const payload = Buffer.from(JSON.stringify(profile)).toString("base64url")
  const response = clearState(returnHome(request))
  response.cookies.set(SESSION_COOKIE, `${payload}.${sign(payload)}`, cookieOptions(SESSION_DAYS * 86400))
  return response
}

export async function POST() {
  const response = NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } })
  response.cookies.set(SESSION_COOKIE, "", cookieOptions(0))
  response.cookies.set(STATE_COOKIE, "", cookieOptions(0))
  return response
}

export function readProfile(token: string | undefined): Omit<Profile, "exp"> | null {
  if (!token || !sessionSecret()) return null
  const splitAt = token.lastIndexOf(".")
  if (splitAt < 1) return null
  const payload = token.slice(0, splitAt)
  const signature = token.slice(splitAt + 1)
  const expected = sign(payload)
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null
  try {
    const profile = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Profile
    if (typeof profile.sub !== "string" || typeof profile.email !== "string" || !Number.isFinite(profile.exp) || profile.exp < Date.now()) return null
    return { sub: profile.sub, name: profile.name, email: profile.email, picture: profile.picture }
  } catch { return null }
}

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export { SESSION_COOKIE }
