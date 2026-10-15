# RideRouter

## Bangkok’s safer cycling cockpit — ride bright, ride aware

RideRouter is a safety-first cycling companion designed for real streets, real weather, and eyes-free riding. It combines route guidance, live ride awareness, spoken directions, weather intelligence, safety feedback, and a conversational riding assistant in one focused experience.

## Why it matters

Cyclists should not have to choose between navigation and staying aware of the road. RideRouter keeps the most important information available through clear visual cues and hands-free voice guidance, helping riders make safer decisions without constantly looking down at a phone.

## Core experience

### Eyes-free ride mode

- Dims the phone for lower distraction.
- Keeps spoken guidance active for the next turn, direction, ETA, and ride status.
- Supports hands-free listening while the rider keeps attention on the road.
- Automatically announces important ride conditions instead of requiring constant screen interaction.

### Joe, the riding assistant

Joe is the built-in conversational assistant for quick, natural questions during a ride. Joe can explain:

- The next turn and current direction.
- Estimated arrival time and route progress.
- Ride safety information and detected hazards.
- Weather prediction for the rider’s current position.
- Whether rain is likely, heavy rain is approaching, or conditions are mostly clear.

Joe supports English and Thai voice interaction. The language toggle changes both the assistant response language and spoken guidance. ElevenLabs is used through a secure server-side voice route, while browser speech remains an automatic fallback when audio generation is unavailable.

### Live, truthful weather intelligence

RideRouter uses the device’s current GPS position to request live forecast data. It does not silently substitute a fixed Bangkok location or guess conditions.

During an active ride, RideRouter:

- Checks current temperature, rain probability, wind, and conditions.
- Refreshes weather information periodically.
- Speaks an automatic warning when heavy rain is likely.
- Shows weather information in the ride HUD.
- Answers direct questions such as “What’s the weather prediction?” with the latest available data.
- Clearly explains when location permission is unavailable instead of presenting unverified information.

### Route and ride awareness

- Route selection for common Bangkok cycling journeys.
- Live ride mode with progress and ETA.
- Direction and turn guidance.
- Speed, movement, and ride-state awareness.
- Pothole and rough-road alerts.
- Post-ride feedback and ride summaries.
- Safety-focused guidance designed for practical urban cycling.

### Safety and motivation

- Safety information is surfaced before and during a ride.
- Riders receive feedback about rough conditions and ride quality.
- Coins and progress mechanics encourage repeated safer riding without distracting from the road.
- The interface is designed around quick recognition, large touch targets, and clear status language.

## What makes RideRouter different

RideRouter is not only a route screen. It is a cycling cockpit that connects navigation, voice, weather, and safety context around the rider’s immediate situation.

The key design principle is simple:

> Give the rider the right information at the right moment, without asking them to stare at the phone.

## Technical highlights

- Next.js App Router application.
- Responsive mobile-first interface for phone use.
- Secure server-side ElevenLabs voice proxy.
- English and Thai voice guidance.
- Device geolocation for current-position weather.
- Open-Meteo forecast data for live weather conditions.
- Browser speech fallback for resilience.
- Eyes-free ride state with spoken alerts.
- Accessible status messaging with live regions and semantic controls.
- No API secret is exposed in the browser.

## Privacy and trust

- Voice API credentials remain server-side.
- Weather is tied to the device’s current position only when location permission is granted.
- The app avoids presenting a made-up location as current weather.
- When live data is unavailable, RideRouter communicates that limitation clearly.

## Example ride flow

1. The rider chooses a route.
2. RideRouter requests location access for accurate ride and weather context.
3. The rider starts Eyes-free mode.
4. Joe announces the route, ETA, and next guidance.
5. Weather information appears in the HUD and is refreshed during the ride.
6. If heavy rain becomes likely, Joe announces a safety warning.
7. The rider can ask about weather, directions, ETA, or the next turn without leaving the ride.
8. The rider receives a post-ride summary and safety feedback.

## Vision

RideRouter aims to make everyday cycling feel more confident, informed, and calm. By combining situational awareness with voice-first interaction, it gives riders a practical companion that helps them keep moving while keeping their attention where it belongs: on the road.

## Run locally

Install dependencies and start the development server with the project’s configured package manager. Configure the server-side ElevenLabs environment variable before testing generated voice audio:

- `ELEVENLABS_API_KEY` or `ELEVENLABS`
- Optional: `ELEVENLABS_VOICE_ID`

Weather requires browser location permission and an active network connection.

## Project status

RideRouter is a polished working prototype focused on safe urban cycling, eyes-free navigation, multilingual voice assistance, and context-aware weather alerts.
