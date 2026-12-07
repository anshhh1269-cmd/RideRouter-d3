import { NextResponse } from "next/server"

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
  "https://z.overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.openstreetmap.fr/api/interpreter",
]
const ROAD_TAGS = [
  "highway",
  "name",
  "name:en",
  "ref",
  "maxspeed",
  "maxspeed:forward",
  "lanes",
  "bicycle",
  "bicycle:conditional",
  "access",
  "access:conditional",
  "cycleway",
  "cycleway:left",
  "cycleway:right",
  "cycleway:both",
  "oneway",
  "oneway:bicycle",
  "bridge",
  "motorroad",
  "expressway",
  "junction",
  "segregated",
  "surface",
  "smoothness",
  "tracktype",
  "lit",
  "layer",
  "tunnel",
  "crossing",
  "crossing:signals",
  "crossing:markings",
  "crossing:island",
  "crossing_ref",
  "traffic_calming",
  "barrier",
  "kerb",
  "tactile_paving",
  "button_operated",
  "highway",
]
const BANGKOK = { south: 13.35, west: 100.25, north: 14.05, east: 101.03 }

type OverpassElement = {
  type?: string
  id?: number
  lat?: number
  lon?: number
  nodes?: number[]
  tags?: Record<string, unknown>
  geometry?: Array<{ lat?: number; lon?: number }>
}
type OverpassResponse = { elements: OverpassElement[] }

function coordinate(params: URLSearchParams, key: string) {
  const value = Number(params.get(key))
  return Number.isFinite(value) ? value : null
}

function validBounds(south: number, west: number, north: number, east: number, maxSpan: number) {
  return (
    south >= BANGKOK.south &&
    west >= BANGKOK.west &&
    north <= BANGKOK.north &&
    east <= BANGKOK.east &&
    south < north &&
    west < east &&
    north - south <= maxSpan &&
    east - west <= maxSpan
  )
}

async function fetchOverpass(query: string): Promise<OverpassResponse> {
  let winnerChosen = false
  const controllers: AbortController[] = []
  const requests = OVERPASS_ENDPOINTS.map(async (endpoint, index) => {
    if (index) await new Promise((resolve) => setTimeout(resolve, index * 100))
    if (winnerChosen) throw new Error("Another OSM mirror responded first")
    const controller = new AbortController()
    controllers.push(controller)
    const timeout = setTimeout(() => controller.abort(), 5000)
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/x-www-form-urlencoded",
          "user-agent": "RideRouter/1.0 (Bangkok cycling road-tag lookup)",
        },
        body: `data=${encodeURIComponent(query)}`,
        cache: "no-store",
        signal: controller.signal,
      })
      if (!response.ok) throw new Error(`OSM provider returned ${response.status}`)
      const result = await response.json()
      if (!Array.isArray(result?.elements)) throw new Error("OSM provider returned invalid data")
      winnerChosen = true
      return result as OverpassResponse
    } finally {
      clearTimeout(timeout)
    }
  })
  try {
    const result = await Promise.any(requests)
    controllers.forEach((controller) => controller.abort())
    return result
  } catch (error) {
    controllers.forEach((controller) => controller.abort())
    throw error
  }
}

function selectRoadTags(tags: Record<string, unknown> = {}) {
  return Object.fromEntries(
    Object.entries(tags).filter(
      ([key, value]) => ROAD_TAGS.includes(key) && typeof value === "string" && value.length <= 160
    )
  )
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const south = coordinate(params, "south")
  const west = coordinate(params, "west")
  const north = coordinate(params, "north")
  const east = coordinate(params, "east")

  if (
    south === null ||
    west === null ||
    north === null ||
    east === null ||
    !validBounds(south, west, north, east, 0.012)
  ) {
    return NextResponse.json(
      { error: "Invalid Bangkok road-data tile." },
      { status: 400 }
    )
  }

  const bbox = [south, west, north, east].map((value) => value.toFixed(5)).join(",")
  const query = `[out:json][timeout:5];(way["highway"]["highway"!~"^(steps|corridor|platform|proposed|construction|elevator|raceway|bus_guideway|bridleway)$"](${bbox});node["highway"~"^(crossing|traffic_signals|stop|give_way)$"](${bbox}););out tags geom qt;`
  try {
    const payload = await fetchOverpass(query)
    const elements = payload.elements
      .filter((element) =>
        element.type === "node"
          ? typeof element.lat === "number" && Number.isFinite(element.lat) && typeof element.lon === "number" && Number.isFinite(element.lon)
          : element.type === "way" && element.geometry?.length && element.geometry.length > 1
      )
      .slice(0, 12000)
      .map((element) => element.type === "node"
        ? { type: "node", id: element.id, lat: element.lat, lon: element.lon, tags: selectRoadTags(element.tags) }
        : {
            type: "way",
            id: element.id,
            tags: selectRoadTags(element.tags),
            geometry: (element.geometry ?? [])
              .filter(
                (point): point is { lat: number; lon: number } =>
                  typeof point.lat === "number" &&
                  Number.isFinite(point.lat) &&
                  typeof point.lon === "number" &&
                  Number.isFinite(point.lon)
              )
              .map((point) => ({ lat: point.lat, lon: point.lon })),
          })

    return NextResponse.json(
      { elements },
      {
        headers: {
          "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    )
  } catch {
    return NextResponse.json(
      { error: "OpenStreetMap road-tag servers are unavailable." },
      { status: 503 }
    )
  }
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") || 0)
  if (contentLength > 80000)
    return NextResponse.json({ error: "Node list is too large." }, { status: 413 })

  let body: { nodes?: unknown; bbox?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Expected a JSON node list." }, { status: 400 })
  }

  if (!Array.isArray(body.nodes) || body.nodes.length < 3 || body.nodes.length > 4000) {
    return NextResponse.json(
      { error: "Invalid OSM route-node list." },
      { status: 400 }
    )
  }
  const nodes = [...new Set(body.nodes)]
  if (!nodes.every((node): node is number => Number.isSafeInteger(node) && node > 0)) {
    return NextResponse.json(
      { error: "OSM node IDs must be positive integers." },
      { status: 400 }
    )
  }
  if (!Array.isArray(body.bbox) || body.bbox.length !== 4 || !body.bbox.every((value) => typeof value === "number" && Number.isFinite(value))) {
    return NextResponse.json({ error: "A route bounding box is required." }, { status: 400 })
  }
  const [south, west, north, east] = body.bbox as number[]
  if (!validBounds(south, west, north, east, 0.55)) {
    return NextResponse.json(
      { error: "Route node bounds must be within Bangkok." },
      { status: 400 }
    )
  }

  const bbox = [south, west, north, east].map((value) => value.toFixed(5)).join(",")
  const query = `[out:json][timeout:25];node(id:${nodes.join(",")})->.route_nodes;.route_nodes out body;way(bn.route_nodes)["highway"]["highway"!~"^(steps|corridor|platform|proposed|construction|elevator|raceway|bus_guideway|bridleway)$"](${bbox});out body;`
  try {
    const payload = await fetchOverpass(query)
    const elements = payload.elements
      .filter(
        (element): element is OverpassElement & { nodes: number[] } =>
          element.type === "way" && Array.isArray(element.nodes)
      )
      .slice(0, 12000)
      .map((element) => ({ type: "way", id: element.id, nodes: element.nodes, tags: selectRoadTags(element.tags) }))
    const intersections = payload.elements
      .filter((element) => element.type === "node" && typeof element.id === "number")
      .map((element) => ({ id: element.id, tags: selectRoadTags(element.tags) }))
    return NextResponse.json(
      { elements, intersections },
      { headers: { "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" } }
    )
  } catch {
    return NextResponse.json(
      { error: "OpenStreetMap route-node data is unavailable." },
      { status: 503 }
    )
  }
}

export const runtime = "nodejs"