# Project memory

## Product intent & audience

- Mobile-first bike navigation/riding companion app for Bangkok (Next.js), deployed on Vercel; original Vercel link must keep working across all changes.
- "Joe" is the in-app AI-powered assistant (via existing backend route) answering any bike-related questions.
- Core features: turn-by-turn navigation, ride status readouts, verified bike shop/café pins across Bangkok, road issue reporting with severity-based expiry shared across all users, faster safety scanning.

## Brand personality & voice

- Casual, friendly "bro"-tone user; Joe's spoken/visible feedback must be explicit, labeled complete sentences ("Distance left: 6 kilometres. Time left: 20 minutes") — never bare numbers ("6.2 km", "16, 30 degrees").

## Visual design & UX direction

- Map-centric UI; ride screen announces distance/time in explicitly labeled phrasing.
- Zoom should follow Google Maps–style follow-zoom behavior on the rider's screen (user supplied a reference screenshot).
- Dense verified bike shop and café pins across all Bangkok (comparable to "Second Bike" pin density); Route here must work from every pin — resolved by registering each pin under its own ID so the route planner's destination lookup (`endpoint()`) can resolve it, not only built-in places/`EXTRA`.

## Decisions, constraints & rationale

- Joe's AI is wired into the existing backend route to preserve the Vercel deployment link.
- Road issue reports: on submit failure, save locally and show "Could not sync right now — your report is saved on this device and will be retried when the connection is available"; reports sync to all riders, browser writes limited to new reports; shared alert feed deployed; severity-based expiry (e.g., blocked roads estimate average clear-time for that location) handled in the backend.
- Safety scanning made faster; route engine rejects unnecessary turn-onto-road-then-turn-back patterns (user flagged via screenshot with the wasted route shown in black).
- Google Maps Platform is not free (billing required; traffic-aware routing paid after monthly free tier). OSRM/OpenStreetMap kept as the free baseline; TomTom or Mapbox are optional paid traffic add-ons; user may later buy Google Maps API.
- A previously stale Vercel deployment served a broken page — fresh deployment/hard refresh needed after changes.

## Open questions & assumptions

- Whether bike cafés (café + bike shop hybrids) exist as a distinct category or should be tagged as shops — needs verification of available pin datasets.
- Severity-to-duration mapping source (historical per-location clear times) is backend-defined, not yet validated.
- User undecided on purchasing Google Maps API; free alternative stays in place for now.