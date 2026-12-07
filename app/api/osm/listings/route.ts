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
  "name", "name:en", "amenity", "shop", "craft", "service:bicycle:repair", "bicycle",
  "bicycle_parking", "cycling", "opening_hours", "addr:housenumber", "addr:street",
  "addr:district", "addr:suburb", "website", "brand", "operator", "wikidata", "wikipedia",
  "outdoor_seating",
]

type Element = {
  type?: string
  id?: number
  lat?: number
  lon?: number
  center?: { lat?: number; lon?: number }
  tags?: Record<string, unknown>
}
type Listing = { type: string; id: number; lat: number; lon: number; tags: Record<string, string> }

async function fetchListings(kind: "cafe" | "shop") {
  const bbox = [BOUNDS.south, BOUNDS.west, BOUNDS.north, BOUNDS.east].join(",")
  const selector = kind === "cafe"
    ? `nwr["amenity"="cafe"](${bbox});`
    : `(nwr["shop"="bicycle"](${bbox});nwr["amenity"="bicycle_rental"](${bbox});nwr["craft"="bicycle"](${bbox});nwr["service:bicycle:repair"~"^(yes|only)$"](${bbox}););`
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

function relevance(tags: Record<string, string>, kind: "cafe" | "shop") {
  const cyclingAccess = ["yes", "designated", "permissive"].includes(tags.bicycle)
  const score = kind === "cafe"
    ? (cyclingAccess ? 10 : 0) + (tags.bicycle_parking ? 8 : 0) + (tags.cycling === "yes" ? 8 : 0) + (tags.outdoor_seating === "yes" ? 1 : 0)
    : (tags.shop === "bicycle" ? 10 : 0) + (tags.amenity === "bicycle_rental" ? 8 : 0) +
      (tags.craft === "bicycle" ? 7 : 0) + (tags["service:bicycle:repair"] === "yes" ? 6 : 0)
  return score + (tags.opening_hours ? 2 : 0) + (tags.website ? 2 : 0) +
    (tags.brand || tags.operator ? 1 : 0) + (tags.wikidata || tags.wikipedia ? 1 : 0)
}

function citywideSelection(items: Listing[], kind: "cafe" | "shop") {
  const cells = new Map<number, Listing[]>()
  for (const item of items) {
    const row = Math.min(2, Math.floor((item.lat - BOUNDS.south) / (BOUNDS.north - BOUNDS.south) * 3))
    const column = Math.min(4, Math.floor((item.lon - BOUNDS.west) / (BOUNDS.east - BOUNDS.west) * 5))
    const key = row * 5 + column
    cells.set(key, [...(cells.get(key) ?? []), item])
  }
  cells.forEach((list) => list.sort((a, b) => relevance(b.tags, kind) - relevance(a.tags, kind)))
  const selected: Listing[] = []
  for (let rank = 0; selected.length < 15; rank++) {
    let added = false
    for (const list of cells.values()) {
      if (list[rank] && selected.length < 15) {
        selected.push(list[rank])
        added = true
      }
    }
    if (!added) break
  }
  return selected
}

export async function GET(request: Request) {
  const kind = new URL(request.url).searchParams.get("kind")
  if (kind !== "cafe" && kind !== "shop")
    return NextResponse.json({ error: "Unsupported listing type." }, { status: 400 })

  try {
    const elements = await fetchListings(kind)
    const seen = new Set<string>()
    const listings = elements.flatMap((element): Listing[] => {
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
      ) as Record<string, string>
      if (!(tags.name || tags["name:en"])) return []
      if (kind === "cafe" && !(
        ["yes", "designated", "permissive"].includes(tags.bicycle) ||
        (tags.bicycle_parking && tags.bicycle_parking !== "no") || tags.cycling === "yes"
      )) return []
      const key = `${(tags.name || tags["name:en"]).toLowerCase()}|${lat!.toFixed(4)}|${lon!.toFixed(4)}`
      if (seen.has(key)) return []
      seen.add(key)
      return [{ type: element.type, id: element.id!, lat: lat!, lon: lon!, tags }]
    })
    const curated = citywideSelection(listings, kind)
    return NextResponse.json(
      { elements: curated, source: "OpenStreetMap", bounds: BOUNDS, maxPerCategory: 15 },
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
