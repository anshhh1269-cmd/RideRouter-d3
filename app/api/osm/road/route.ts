import { NextResponse } from "next/server"

const BOUNDS = { south: 13.35, west: 100.25, north: 14.05, east: 101.03 }
const MIRRORS = ["https://overpass-api.de/api/interpreter", "https://lz4.overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"]

type Way = { type?: string; id?: number; tags?: Record<string, string>; geometry?: { lat: number; lon: number }[] }

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const id = Number(params.get("id"))
  const name = (params.get("name") || "").trim().slice(0, 160)
  if (!Number.isSafeInteger(id) || id <= 0 || !name) return NextResponse.json({ error: "Invalid road selection." }, { status: 400 })
  const bbox = `${BOUNDS.south},${BOUNDS.west},${BOUNDS.north},${BOUNDS.east}`
  const safeName = name.replace(/["\\]/g, " ")
  const query = `[out:json][timeout:18];way(${id});out tags geom;way[highway][name="${safeName}"](${bbox});out tags geom;`
  for (const endpoint of MIRRORS) {
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" }, body: `data=${encodeURIComponent(query)}`, cache: "no-store", signal: AbortSignal.timeout(20000) })
      if (!response.ok) continue
      const data = await response.json()
      const ways = (data.elements as Way[] || []).filter(item => item.type === "way" && item.id && item.tags?.highway && item.geometry?.length > 1 && (item.id === id || item.tags.name === name)).map(item => ({ id: item.id, name: item.tags?.name || name, points: item.geometry!.map(point => [point.lat, point.lon]) }))
      return NextResponse.json({ ways }, { headers: { "cache-control": "public, s-maxage=86400, stale-while-revalidate=604800" } })
    } catch {}
  }
  return NextResponse.json({ error: "Could not load this road's full OpenStreetMap extent." }, { status: 503 })
}

export const runtime = "nodejs"
