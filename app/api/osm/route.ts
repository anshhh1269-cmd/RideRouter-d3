import { NextResponse } from "next/server"

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
  "https://z.overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
]
const ROAD_TAGS = [
  "highway", "name", "name:en", "ref", "maxspeed", "maxspeed:forward", "lanes",
  "bicycle", "bicycle:conditional", "access", "access:conditional", "cycleway",
  "cycleway:left", "cycleway:right", "cycleway:both", "oneway", "oneway:bicycle",
  "bridge", "motorroad", "expressway", "junction", "segregated", "surface",
  "smoothness", "tracktype", "lit",
]
const BANGKOK = { south: 13.4, west: 100.3, north: 14.0, east: 100.98 }
type OverpassElement = { type?: string; id?: number; nodes?: number[]; tags?: Record<string, unknown>; geometry?: Array<{ lat?: number; lon?: number }> }
type OverpassResponse = { elements: OverpassElement[] }

function coordinate(params: URLSearchParams, key: string) {
  const value = Number(params.get(key))
  return Number.isFinite(value) ? value : null
}

async function fetchOverpass(query: string): Promise<OverpassResponse> {
  let winnerChosen = false
  const controllers: AbortController[] = []
  const requests = OVERPASS_ENDPOINTS.map(async (endpoint, index) => {
    if (index) await new Promise((resolve) => setTimeout(resolve, index * 1200))
    if (winnerChosen) throw new Error("Another OSM mirror responded first")
    const controller = new AbortController()
    controllers.push(controller)
    const timeout = setTimeout(() => controller.abort(), 6500)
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
    Object.entries(tags).filter(([key, value]) => ROAD_TAGS.includes(key) && typeof value === "string" && value.length <= 160),
  )
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const south = coordinate(params, "south")
  const west = coordinate(params, "west")
  const north = coordinate(params, "north")
  const east = coordinate(params, "east")

  if (
    south === null || west === null || north === null || east === null ||
    south < BANGKOK.south || west < BANGKOK.west ||
    north > BANGKOK.north || east > BANGKOK.east ||
    south >= north || west >= east ||
    north - south > 0.012 || east - west > 0.012
  ) {
    return NextResponse.json({ error: "Invalid Bangkok road-data tile." }, { status: 400 })
  }

  const bbox = [south, west, north, east].map((value) => value.toFixed(5)).join(",")
  const query = `[out:json][timeout:5];way["highway"]["highway"!~"^(steps|corridor|platform|proposed|construction|elevator|raceway|bus_guideway|bridleway)$"](${bbox});out tags geom qt;`
  const body = `data=${encodeURIComponent(query)}`

  try {
    let winnerChosen = false
    const controllers: AbortController[] = []
    const requests = OVERPASS_ENDPOINTS.slice(0, 3).map(async (endpoint, index) => {
      if (index) await new Promise((resolve) => setTimeout(resolve, index * 1200))
      if (winnerChosen) throw new Error("Another OSM mirror responded first")
      const controller = new AbortController()
      controllers.push(controller)
      const timeout = setTimeout(() => controller.abort(), 6500)
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            accept: "application/json",
            "content-type": "application/x-www-form-urlencoded",
            "user-agent": "RideRouter/1.0 (Bangkok cycling road-tag lookup)",
          },
          body,
          cache: "no-store",
          signal: controller.signal,
        })
        if (!response.ok) throw new Error(`OSM provider returned ${response.status}`)
        const result = await response.json()
        if (!Array.isArray(result?.elements)) throw new Error("OSM provider returned invalid data")
        winnerChosen = true
        return result
      } finally {
        clearTimeout(timeout)
      }
    })
    let payload
    try {
      payload = await Promise.any(requests)
    } finally {
      controllers.forEach((controller) => controller.abort())
    }

    const elements = payload.elements
      .filter(
        (element: { type?: string; geometry?: unknown[]; tags?: Record<string, unknown> }) =>
          element.type === "way" && Array.isArray(element.geometry) && element.geometry.length > 1,
      )
      .slice(0, 12000)
      .map((element: { id?: number; geometry: Array<{ lat?: number; lon?: number }>; tags?: Record<string, unknown> }) => ({
        id: element.id,
        tags: Object.fromEntries(
          Object.entries(element.tags ?? {}).filter(
            ([key, value]) => ROAD_TAGS.includes(key) && typeof value === "string" && value.length <= 160,
          ),
        ),
        geometry: element.geometry
          .filter(
            (point): point is { lat: number; lon: number } =>
              Number.isFinite(point.lat) && Number.isFinite(point.lon),
          )
          .map((point) => ({ lat: point.lat, lon: point.lon })),
      }))

    return NextResponse.json(
      { elements },
      { headers: { "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
    )
  } catch {
    return NextResponse.json({ error: "OpenStreetMap road-tag servers are unavailable." }, { status: 503 })
  }
}

export const runtime = "nodejs"
