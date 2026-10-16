# RideRouter-d3

## Background

Bangkok is a city where cycling can feel unsafe, especially when routes put riders beside fast traffic, crowded streets, confusing junctions, or roads that are difficult to cross. The idea for RideRouter came from a real frustration: my friends and I loved cycling, but we often relied on Google Maps. Its walking and cycling directions could send us into the wrong lane, toward crowded roads, or along routes that did not feel designed for bikes.

RideRouter is an attempt to make cycling navigation feel more intentional: safer route choices, clearer ride context, practical weather information, and a riding experience designed around a phone rather than a laptop.

## What RideRouter is

RideRouter is a phone-friendly cycling navigation prototype for Bangkok. It combines route planning, live ride guidance, safety information, weather context, rewards, and a voice copilot called Joe in one interface.

The main experience is available from the HTML app at `public/riderouter_v11.html`, which is rendered by the Next.js application.

## Features

### Route planning

- Start and destination inputs with Bangkok-focused route planning.
- Route choices for fastest, safest, balanced, and scenic riding.
- Route cards with distance, estimated time, route character, and safety context.
- Fastest route is intended to be the default route choice.
- Balanced is designed as a compromise between speed and safer-road preferences.
- Route previews and route comparison before starting a ride.
- Map controls for zooming, fitting routes, and dropping a destination pin.

### Live ride mode

- Live ride HUD with distance, ETA, speed, progress, and next-turn context.
- Live map follow mode that keeps the rider visible and looks ahead in the direction of travel.
- Forward-facing rider marker so the map is easier to understand while moving.
- Demo ride controls for testing the experience without a live GPS trip.
- Phone-direct ride flow so riders do not need to use a laptop or QR code as the primary device.

### Safety and weather

- Cycling-focused route context instead of treating walking directions as cycling directions.
- Safety and route insights for the current ride.
- Weather and flood information panel.
- Location-aware weather display when location access and weather data are available.
- Weather details can include current conditions, temperature, rain probability, and wind.
- Joe can answer simple weather questions from the current weather data instead of inventing a forecast.

### Joe voice copilot

- Joe is the in-app cycling copilot.
- Joe can answer built-in ride questions such as distance remaining, ETA, speed, and next turn.
- Joe can answer weather questions such as “What is the weather?”, “Will it rain?”, and “What is the forecast?” when current location weather data is available.
- Eyes-free mode is designed for short voice interactions while riding.
- Voice can use ElevenLabs through the server-side `/api/voice` proxy.
- Browser speech synthesis remains available as a fallback when ElevenLabs audio is unavailable.
- The voice panel includes a voice test control and engine status.

### Phone experience

- Responsive phone mode with a map-first layout.
- Bottom action controls designed to keep the map visible.
- Safe-area spacing for modern phones with home indicators.
- Large touch targets for one-handed use.
- Phone live mode can be opened directly without depending on the laptop workflow.

### Rewards and ride history

- Ride rewards are calculated at 2 coins per kilometre.
- Coins and ride summaries are shown in the rider experience.
- Ride statistics can include distance, time, smoothness, and earned coins.

## Voice and ElevenLabs status

ElevenLabs is integrated in the codebase through `app/api/voice/route.ts`. The route reads `ELEVENLABS_API_KEY` or `ELEVENLABS` on the server and sends text-to-speech requests to ElevenLabs. The API key is never sent to the browser.

The project environment includes the ElevenLabs variables, so the integration is configured for this project. Actual audio generation still depends on the key being valid, the selected voice being available, network access, and the browser allowing audio playback after a user gesture. If ElevenLabs cannot respond, the app can fall back to browser speech synthesis.

## Planned future work

- Connect Joe to a full conversational AI bot so he can answer broader rider questions beyond the built-in ride and weather intents.
- Add richer multi-turn conversation context while keeping answers short and safe for riders.
- Improve live GPS heading, route snapping, and automatic map recentering on real devices.
- Add more reliable weather forecasts, severe-weather alerts, and rain-aware rerouting.
- Add offline-friendly map and voice behavior for areas with weak connectivity.
- Add user accounts, saved rides, and persistent reward history.
- Add stronger accessibility testing for screen readers, voice controls, contrast, and touch targets.

## Running locally

This project uses Next.js 16, React 19, and pnpm.

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

The available scripts are:

```bash
pnpm dev       # Start the development server
pnpm build     # Create a production build
pnpm start     # Start the production server
```

## Environment variables

The voice route expects one of these ElevenLabs credentials on the server:

```bash
ELEVENLABS_API_KEY=...
# or
ELEVENLABS=...
```

An optional voice can be selected with:

```bash
ELEVENLABS_VOICE_ID=...
```

Do not expose these values in client-side code or commit them to the repository.

## Project structure

```text
app/
  api/voice/route.ts       # Server-side ElevenLabs text-to-speech proxy
  page.tsx                 # Next.js entry page
public/
  riderouter_v11.html      # RideRouter interface and client-side ride experience
  riderouter-logo.png      # RideRouter logo asset
README.md                  # Project documentation
```

## Important note

RideRouter is a prototype. Route guidance, weather information, safety scoring, and live positioning should be treated as assistance rather than a guarantee of safety. Riders should follow local traffic rules, remain aware of their surroundings, and never operate the phone while moving in a way that distracts them from the road.

## Development link

This repository is connected to the RideRouter v0 project:

https://v0.app/chat/projects/prj_pO07OkqAHCsahtr1R728YRgxWYC2

## License

No license has been specified yet.

---

Safe Rides, Special Moments.
