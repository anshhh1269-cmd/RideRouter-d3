import { NextResponse } from "next/server"

const MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
]

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const name = (params.get("name") || "").trim().slice(0, 120)
  const lat = Number(params.get("lat"))
  const lng = Number(params.get("lng"))
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < 13.35 || lat > 14.05 || lng < 100.25 || lng > 101.03) {
    return NextResponse.json({ error: "Invalid shop lookup." }, { status: 400 })
  }

  const safeName = name.replace(/["\\]/g, "")
  const query = `[out:json][timeout:5];nwr(around:120,${lat},${lng})[name="${safeName}"];out tags;`
  for (const endpoint of MIRRORS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(5500),
        next: { revalidate: 86400 },
      })
      if (!response.ok) continue
      const data = await response.json()
      const image = data.elements?.map((element: { tags?: Record<string, string> }) => element.tags?.image).find((value: unknown) => typeof value === "string" && /^https:\/\//i.test(value))
      if (image) return NextResponse.json({ photoUrl: image }, { headers: { "cache-control": "public, s-maxage=86400" } })
    } catch {
      continue
    }
  }

  return NextResponse.json({ photoUrl: null }, { headers: { "cache-control": "public, s-maxage=86400" } })
}
