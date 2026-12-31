import { NextResponse } from "next/server"

const BOUNDS = { south: 13.45, west: 100.3, north: 14, east: 100.98 }
const MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
  "https://z.overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.openstreetmap.fr/api/interpreter",
]
const TAGS = [
  "name", "name:en", "amenity", "bicycle_parking", "bicycle_parking:stand_type", "capacity", "covered", "access",
  "opening_hours", "fee", "operator", "check_date", "survey:date", "lockable", "secure",
  "supervised", "surveillance", "description", "website",
]

type Element = {
  type?: string
  id?: number
  lat?: number
  lon?: number
  center?: { lat?: number; lon?: number }
  tags?: Record<string, unknown>
}

async function fetchParking() {
  const bbox = [BOUNDS.south, BOUNDS.west, BOUNDS.north, BOUNDS.east].join(",")
  const query = `[out:json][timeout:25];(node[\\\"amenity\\\"=\\\"bicycle_parking\\\"](${bbox});way[\\\"amenity\\\"=\\\"bicycle_parking\\\"](${bbox});relation[\\\"amenity\\\"=\\\"bicycle_parking\\\"](${bbox});node[\\\"bicycle_parking\\\"](${bbox});way[\\\"bicycle_parking\\\"](${bbox});relation[\\\"bicycle_parking\\\"](${bbox});node[\\\"bicycle_parking:stand_type\\\"](${bbox});way[\\\"bicycle_parking:stand_type\\\"](${bbox});relation[\\\"bicycle_parking:stand_type\\\"](${bbox}););out center tags qt;`
  const controllers: AbortController[] = []
  let winnerChosen = false
  const attempts = MIRRORS.map(async (endpoint, index) => {
    if (index) await new Promise((resolve) => setTimeout(resolve, index * 120))
    if (winnerChosen) throw new Error("Another OSM mirror responded first")
    const controller = new AbortController()
    controllers.push(controller)
    const timeout = setTimeout(() => controller.abort(), 12000)
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/x-www-form-urlencoded",
          "user-agent": "RideRouter/1.0 (Bangkok bicycle parking map)",
        },
        body: `data=${encodeURIComponent(query)}`,
        cache: "no-store",
        signal: controller.signal,
      })
      if (!response.ok) throw new Error(`OSM returned ${response.status}`)
      const json = await response.json()
      if (!Array.isArray(json?.elements)) throw new Error("Invalid OSM response")
      winnerChosen = true
      return json.elements as Element[]
    } finally {
      clearTimeout(timeout)
    }
  })
  try {
    const result = await Promise.any(attempts)
    controllers.forEach((controller) => controller.abort())
    return result
  } catch (error) {
    controllers.forEach((controller) => controller.abort())
    throw error
  }
}

function isULock(tags: Record<string, string>) {
  const stand = String(tags["bicycle_parking:stand_type"] || "").toLowerCase()
  const bp = String(tags["bicycle_parking"] || "").toLowerCase()
  const isBikeParking = tags.amenity === "bicycle_parking" || bp !== "" && bp !== "no"
  const isStandOrRack = /stands|u.?shaped|inverted.?u|u-rack|rack/.test(stand) || /stands/.test(bp)
  return tags.amenity === "bicycle_parking" && (isStandOrRack || bp === "stands" || bp === "yes")
}

export async function GET() {
  try {
    const elements = await fetchParking()
    const seen = new Set<string>()
    const features = elements.flatMap((element) => {
      const lat = element.lat ?? element.center?.lat
      const lon = element.lon ?? element.center?.lon
      if (
        !Number.isFinite(lat) || !Number.isFinite(lon) ||
        lat! < BOUNDS.south || lat! > BOUNDS.north || lon! < BOUNDS.west || lon! > BOUNDS.east ||
        !element.type || !Number.isSafeInteger(element.id)
      ) return []
      const tags = Object.fromEntries(
        Object.entries(element.tags ?? {}).filter(
          ([key, value]) => TAGS.includes(key) && typeof value === "string" && value.length <= 200
        )
      ) as Record<string, string>
      if (!isULock(tags)) return []
      const key = `${(tags.name || tags["name:en"] || "").toLowerCase()}|${lat!.toFixed(4)}|${lon!.toFixed(4)}`
      if (seen.has(key)) return []
      seen.add(key)
      return [{ id: `${element.type}/${element.id}`, lat, lon, tags }]
    })

    return NextResponse.json(
      { features, source: "OpenStreetMap", bounds: BOUNDS, retrievedAt: new Date().toISOString() },
      { headers: { "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" } }
    )
  } catch {
    return NextResponse.json(
      { error: "OpenStreetMap bicycle parking data is temporarily unavailable." },
      { status: 503, headers: { "cache-control": "no-store" } }
    )
  }
}

export const runtime = "nodejs"
