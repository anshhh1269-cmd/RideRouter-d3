# Project memory

## Product intent & audience

- Mobile-first bike navigation/riding companion app for Bangkok (Next.js), deployed on Vercel; original Vercel link must keep working across all changes.
- "Joe" is the in-app AI assistant (existing backend route) that must answer every cyclist question — not just canned ones. AI answers stream first; honest fallback message ("My AI brain is unreachable right now…") if the service is down.
- Core features: turn-by-turn navigation, ride status readouts, verified bike shop/café pins across Bangkok, road issue reporting with severity-based expiry shared across users, fast safety scanning.
- User wants the app to feel like a native iPhone app via the Vercel link (PWA Add to Home Screen flow).

## Brand personality & voice

- Casual, friendly "bro"-tone user; Joe's feedback must be explicit, labeled complete sentences ("Distance left: 6 kilometres") — never bare numbers.
- Honesty over fakery: no fabricated/placeholder content (no stock photos posing as real shops).

## Visual design & UX direction

- Map-centric UI; ride screen announces distance/time in labeled phrasing; Google Maps–style follow-zoom behavior on rider screen.
- Phone ride mode: on Start, hide all leftover buttons/panels — only the map, zoomed hard into user's GPS location with rider arrow centered; keep minimal riding bar (next turn, distance, time) and small end-ride control.
- Joe discoverability: small popup bubble sliding in at a screen corner after map load, catchy intro ("Sawasdee! I'm Joe — ask me anything about riding in Bangkok") with quick-question box; tapping opens full chat; X dismisses for session. This is the primary way to reach Joe on phones (Joe button currently hidden on phone layout).
- Pin images: real front-view photos of each shop/café when verifiable; literal "No image" label otherwise. Fake Unsplash stock photos removed; broken image markup fixed.

## Decisions, constraints & rationale

- Joe's AI to be switched to Google Gemini API via Google AI Studio free key (free tier ~hundreds of chats/day; Groq and OpenRouter free tiers as backups); no truly unlimited free API exists — honest rate-limit messaging if exceeded. User must create the key and paste it into Vercel env vars (sandbox cannot).
- Pin list rebuilt with verified, currently-open (2026) Bangkok shops/cafés: Bico Cafe, Aran Bicicletta, Granny Bike & Cafe, Touring Boy Bike Cafe, Rebuild Bike & Cafe, Candbike Bangkok Tours, Sealee Fixed, The Wheels Bike & Bistro, The 2nd Bike. Moon Rider Cafe (BKOOL) confirmed closed by user — to be removed. Live OpenStreetMap listings layer on top across all Bangkok.
- Every pin registered under its own ID so route planner destination lookup (`endpoint()`) resolves it.
- Route safety scoring includes a crossing parameter: OSM crossing/traffic-signal data penalizes big signalized multi-lane junctions, so safest routes detour through sois and small streets; additive to existing scoring. Engine also rejects unnecessary turn-onto-road-then-turn-back patterns.
- Road issue reports: offline saves with retry message; shared alert feed; severity-based expiry backend-handled.
- Google Maps Platform is paid (billing required); OSRM/OSM is the free baseline; TomTom/Mapbox optional paid add-ons. Real Google storefront photos for every pin require the paid Places API; free alternative is pulling verifiable photos from shops' own websites/Facebook/OSM links.
- PWA: app already has icon, name, standalone display — user installs via Safari Share → Add to Home Screen; plan to add offline shell for instant opens.

## Open questions & assumptions

- Whether user will create the free Google AI Studio key (required for Joe's free-form answers).
- Joe popup frequency: every visit until dismissed once, or every page load? (asked, unanswered)
- Whether "No image" stays on pins lacking verifiable photos, or user will opt into paid Google Places API for guaranteed storefront photos. (asked, unanswered)
- OSM-based pin accuracy needs verification; café/bike-hybrid pins treated as shops.
- Severity-to-duration mapping source not yet validated.