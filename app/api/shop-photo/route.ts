import { NextResponse } from "next/server"

// /api/shop-photo?name=ShopName&lat=13.7159&lng=100.5686
// Returns a real storefront photo URL when available, otherwise a Google Maps link.
// Uses Google Places Photo API if GOOGLE_PLACES_API_KEY is set; otherwise
// returns a Maps search link so the user can view real photos.

const PLACES_ENDPOINT = "https://places.googleapis.com/v1/places"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const name = searchParams.get("name") || ""
  const lat = searchParams.get("lat") || ""
  const lng = searchParams.get("lng") || ""

  if (!lat || !lng) {
    return NextResponse.json(
      { error: "Missing lat/lng parameters." },
      { status: 400 },
    )
  }

  const placesKey = process.env.GOOGLE_PLACES_API_KEY

  if (placesKey) {
    try {
      const placeId = await resolvePlaceId(name, lat, lng, placesKey)
      if (placeId) {
        const photoRef = await getPhotoRef(placeId, placesKey)
        if (photoRef) {
          const url = new URL(
            `https://places.googleapis.com/v1/${photoRef.name}/photos`,
          )
          url.searchParams.set("maxWidthPx", "400")
          url.searchParams.set("key", placesKey)
          return NextResponse.json({ photoUrl: url.toString() })
        }
      }
    } catch (e) {
      console.error("[shop-photo] Places error:", e)
    }
  }

  // Fallback: return a Google Maps search link so the user can view real photos.
  const query = encodeURIComponent(`${name || "bike shop"} ${lat},${lng} Bangkok`)
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${query}`
  return NextResponse.json({ photoUrl: mapsUrl })
}

async function resolvePlaceId(name: string, lat: string, lng: string, key: string): Promise<string | null> {
  const url = new URL(`${PLACES_ENDPOINT}/search`)
  url.searchParams.set("key", key)
  url.searchParams.set("input", name || "")
  url.searchParams.set("inputtype", "text_query")
  url.searchParams.set("location", `${lat},${lng}`)
  url.searchParams.set("radius", "500")
  url.searchParams.set("fields", "place_id")

  const res = await fetch(url.toString())
  if (!res.ok) throw new Error(`Places search ${res.status}`)
  const data = await res.json()
  const results = data.results || []
  return results.length ? results[0].place_id || null : null
}

async function getPhotoRef(placeId: string, key: string): Promise<{ name: string } | null> {
  const url = new URL(`${PLACES_ENDPOINT}/${placeId}`)
  url.searchParams.set("key", key)
  url.searchParams.set("fields", "photos")

  const res = await fetch(url.toString())
  if (!res.ok) return null
  const data = await res.json()
  const photos = data.photos || []
  return photos.length ? { name: photos[0].name } : null
}
