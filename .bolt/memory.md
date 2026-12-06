# Project memory

## Product intent & audience

- Mobile-first bike navigation/riding companion app for Bangkok (Next.js), deployed on Vercel; original Vercel link must keep working across all changes.
- "Joe" is the in-app AI assistant (existing backend route) that must answer any bike-related question — not just canned listed questions. Previously the app silently fell back to a canned question menu on AI failure; now AI answers stream first, with an honest fallback message ("My AI brain is unreachable right now…") if the service is down.
- Core features: turn-by-turn navigation, ride status readouts, verified bike shop/café pins across Bangkok, road issue reporting with severity-based expiry shared across users, fast safety scanning.
- Joe's AI requires an AI/OpenAI gateway key set in Vercel env vars — without it the AI route can't work (sandbox cannot set/verify it).

## Brand personality & voice

- Casual, friendly "bro"-tone user; Joe's spoken/visible feedback must be explicit, labeled complete sentences ("Distance left: 6 kilometres") — never bare numbers.
- Honesty over fakery: no fabricated/placeholder content (no stock photos posing as real shops).

## Visual design & UX direction

- Map-centric UI; ride screen announces distance/time in labeled phrasing; Google Maps–style follow-zoom behavior on rider screen.
- Pin images: real front-view photos of each shop/café when available; literal "No image" label otherwise. Fixed broken image markup that leaked stray `' loading="lazy"/>` text below images. Fake Unsplash stock photos removed entirely.
- Real Google storefront photos for every pin need Google's paid Places API; pins use verified real photos where they exist, never fakes.

## Decisions, constraints & rationale

- Pin list rebuilt with verified, currently-open (2026) Bangkok shops/cafés: Moon Rider Cafe (BKOOL), Bico Cafe, Aran Bicicletta, Granny Bike & Cafe, Touring Boy Bike Cafe, Rebuild Bike & Cafe, Candbike Bangkok Tours, Sealee Fixed, The Wheels Bike & Bistro, The 2nd Bike; fabricated/unverifiable entries dropped. Live OpenStreetMap listings layer on top across all Bangkok.
- Every pin registered under its own ID so route planner destination lookup (`endpoint()`) resolves it.
- Route safety scoring now includes a crossing parameter: OSM crossing/traffic-signal data penalizes big signalized multi-lane junctions (long red-light waits), so safest routes detour through sois and small streets. This is additive — rest of scoring unchanged.
- Fixed a broken bracket that corrupted the route engine code; build passes.
- Road issue reports: offline saves with retry message; shared alert feed; browser writes limited to new reports; severity-based expiry (avg clear-time estimation) backend-handled.
- Route engine rejects unnecessary turn-onto-road-then-turn-back patterns.
- Google Maps Platform is paid (billing required); OSRM/OSM is the free baseline; TomTom/Mapbox optional paid add-ons.
- Stale Vercel deployments can serve broken pages — deploy and hard-refresh after changes.

## Open questions & assumptions

- Whether user will set the Vercel AI/OpenAI gateway key (required for Joe's free-form answers).
- Café/bike-hybrid pins treated as shops in rebuilt list; OSM-based pin accuracy needs verification.
- Severity-to-duration mapping source not yet validated.
- Google Maps API purchase undecided; free baseline stays in place.
- Full real-photo coverage of pins blocked on Google Places API (paid); "No image" used as honest fallback.