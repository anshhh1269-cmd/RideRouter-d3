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
const TAGS = ["name", "name:en", "opening_hours", "addr:housenumber", "addr:street", "addr:district", "addr:suburb"]

type Element = {
  type?: string
  id?: number
  lat?: number
  lon?: number
  center?: { lat?: number; lon?: number }
  tags?: Record<string, unknown>
}

async function fetchListings(kind: "cafe" | "shop") {
  const bbox = [BOUNDS.south, BOUNDS.west, BOUNDS.north, BOUNDS.east].join(",")
  const selector = kind === "cafe"
    ? `nwr["amenity"="cafe"](${bbox});`
    : `(nwr["shop"="bicycle"](${bbox});nwr["amenity"="bicycle_rental"](${bbox}););`
  const query = `[out:json][timeout:15];${selector}out center tags qt;`
  const controllers: AbortController[] = []
  let winnerChosen = false
  const attempts = MIRRORS.map(async (endpoint, index) => {
    if (index) await new Promise((resolve) => setTimeout(resolve, index * 120))
    if (winnerChosen) throw new Error("Another OSM mirror responded first")
    const controller = new AbortController()
    controllers.push(controller)
    const timeout = setTimeout(() => controller.abort(), 7000)
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/x-www-form-urlencoded",
          "user-agent": "RideRouter/1.0 (Bangkok cycling listings)",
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

export async function GET(request: Request) {
  const kind = new URL(request.url).searchParams.get("kind")
  if (kind !== "cafe" && kind !== "shop")
    return NextResponse.json({ error: "Unsupported listing type." }, { status: 400 })

  try {
    const elements = await fetchListings(kind)
    const listings = elements.flatMap((element) => {
      const lat = element.lat ?? element.center?.lat
      const lon = element.lon ?? element.center?.lon
      if (
        !element.type || !Number.isSafeInteger(element.id) ||
        !Number.isFinite(lat) || !Number.isFinite(lon) ||
        lat! < BOUNDS.south || lat! > BOUNDS.north || lon! < BOUNDS.west || lon! > BOUNDS.east
      ) return []
      const tags = Object.fromEntries(
        Object.entries(element.tags ?? {}).filter(
          ([key, value]) => TAGS.includes(key) && typeof value === "string" && value.length <= 160
        )
      )
      return [{ type: element.type, id: element.id, lat, lon, tags }]
    })
    return NextResponse.json(
      { elements: listings, source: "OpenStreetMap", bounds: BOUNDS },
      { headers: { "cache-control": "public, s-maxage=21600, stale-while-revalidate=86400" } }
    )
  } catch {
    return NextResponse.json(
      { error: "OpenStreetMap listings are temporarily unavailable." },
      { status: 503, headers: { "cache-control": "no-store" } }
    )
  }
}

export const runtime = "nodejs"
