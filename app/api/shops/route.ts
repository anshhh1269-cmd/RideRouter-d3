import { NextResponse } from "next/server"

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
]

export async function GET() {
  const query = '[out:json][timeout:12];(nwr["shop"="bicycle"](13.45,100.30,14.00,100.98);nwr["amenity"="bicycle_rental"](13.45,100.30,14.00,100.98);nwr["amenity"="cafe"]["name"~"bike|bicycle|velo|cycle",i](13.45,100.30,14.00,100.98););out center tags;'

  for (const endpoint of ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(14000),
        next: { revalidate: 3600 },
      })
      if (!response.ok) continue
      const data = await response.json()
      const shops = (data.elements || []).flatMap((element: {
        id?: number
        type?: string
        lat?: number
        lon?: number
        center?: { lat?: number; lon?: number }
        tags?: Record<string, string>
      }) => {
        const tags = element.tags || {}
        const lat = Number(element.lat ?? element.center?.lat)
        const lng = Number(element.lon ?? element.center?.lon)
        const name = tags.name || tags["name:en"]
        const isBicycleShop = tags.shop === "bicycle"
        const isRental = tags.amenity === "bicycle_rental"
        const isBikeCafe = tags.amenity === "cafe" && /bike|bicycle|velo|cycle/i.test(name || "")
        const markedClosed = tags.disused === "yes" || tags.abandoned === "yes" || tags.closed === "yes" || tags.shop === "vacant" || Boolean(tags["disused:shop"] || tags["abandoned:shop"])
        if (!name || !Number.isFinite(lat) || !Number.isFinite(lng) || markedClosed || !(isBicycleShop || isRental || isBikeCafe)) return []
        return [{
          id: `${element.type || "osm"}_${element.id || `${lat}_${lng}`}`,
          name,
          lat,
          lng,
          address: [tags["addr:housenumber"], tags["addr:street"], tags["addr:suburb"] || tags["addr:district"]].filter(Boolean).join(" ") || "Bangkok",
          image: /^https:\/\//i.test(tags.image || "") ? tags.image : null,
          source: "OpenStreetMap",
          statusVerified: false,
        }]
      })
      return NextResponse.json({ shops }, { headers: { "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" } })
    } catch {
      continue
    }
  }

  return NextResponse.json({ error: "OpenStreetMap shop listings are temporarily unavailable." }, { status: 503 })
}
