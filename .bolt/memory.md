# Project memory

## Product intent & audience

- Mobile-first bike navigation/riding companion app for Bangkok (Next.js), deployed on Vercel.
- "Joe" is the in-app assistant: now AI-powered via the existing backend route, able to answer any bike-related questions while preserving the original Vercel deployment link.
- Core features: turn-by-turn navigation, ride status readouts, verified bike shop/café pins, road issue reporting with severity-based expiry, safety scanning of routes.

## Brand personality & voice

- Casual, friendly "bro"-tone user; Joe's spoken/visible feedback should be explicit and complete sentences (e.g., "Distance left: 6 kilometres. Time left: 20 minutes"), never bare numbers ("6.2 km", "16, 30 degrees").

## Visual design & UX direction

- Map-centric UI; ride screen should announce distance/time in explicit labeled phrasing.
- Zoom behavior should match Google Maps–style follow-zoom on the rider's screen (user shared a reference screenshot).
- Map pins: many verified bike shops and bike cafés spread across all of Bangkok (similar density to the "Second Bike" implementation); include any relevant existing pin categories.

## Decisions, constraints & rationale

- Joe's AI integration hooked into the existing route so the original Vercel URL keeps working.
- Road issue reports: on submit failure, save locally and show "Could not sync right now — your report is saved on this device and will be retried when the connection is available"; reports should sync for all users with a severity-based time limit (e.g., blocked roads estimate average clear-time for that specific location), handled smoothly in the backend.
- Safety scanning should be faster; route engine must reject unnecessary turn-onto-road-then-turn-back patterns (user flagged this in a screenshot).
- Google Maps Platform is not free (billing required; traffic-aware routing paid after monthly free tier). Chose to keep OSRM/OpenStreetMap as the free baseline; TomTom or Mapbox are optional paid traffic add-ons later. User may buy Google Maps API later for traffic/safety.

## Open questions & assumptions

- Whether bike cafés ("café + bike shop" hybrids) exist as a distinct category or should be tagged as shops — needs verification of available pin datasets.
- Exact severity-to-duration mapping source for road-clearance estimates (historical data per location) is backend-defined, not yet validated.
- User undecided on eventually purchasing Google Maps API; free alternative remains in place for now.