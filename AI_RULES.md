# AI Rules — RideRouter

## Tech Stack

- **Framework:** Next.js 16 (App Router) with TypeScript — all pages live in `app/`, API routes in `app/api/`.
- **UI Library:** shadcn/ui built on `@base-ui/react` primitives — import prebuilt components from `components/ui/`; never edit those files directly.
- **Styling:** Tailwind CSS v4 with `tw-animate-css` — use utility classes exclusively, no inline styles or CSS modules.
- **Icons:** `lucide-react` — use for all icon needs, import individual icons per component.
- **AI / LLM:** Vercel AI SDK (`ai` package) — used in `app/api/joe/route.ts` for the Joe copilot; model is `openai/o4-mini`.
- **Voice:** ElevenLabs API via server-side proxy in `app/api/voice/route.ts` — API key stays server-side only, never exposed to the browser.
- **Maps & Routing:** OpenStreetMap Overpass API via `app/api/osm/route.ts` — no paid map SDK; OSM data is fetched server-side with multi-mirror fallback.
- **Database & Auth:** Supabase (`@supabase/supabase-js` + `@supabase/ssr`) — migrations in `supabase/migrations/`, edge functions in `supabase/functions/`.
- **Analytics:** Vercel Analytics (`@vercel/analytics`) — included in production layout only.
- **Utilities:** `clsx` + `tailwind-merge` via `cn()` helper in `lib/utils.ts` for conditional class names.

## Library Usage Rules

- **UI components** → Always use shadcn/ui from `components/ui/`. If a needed component doesn't exist, create a new file there following the existing pattern (cva + base-ui primitive). Never modify existing shadcn files.
- **Icons** → `lucide-react` only. Import named icons (e.g. `import { Bike } from 'lucide-react'`). Do not use emoji or image-based icons.
- **Styling** → Tailwind utility classes only. Use the `cn()` helper for conditional classes. No styled-components, no CSS modules, no inline `style={{}}` except for dynamic values that Tailwind can't express.
- **AI features** → Use the `ai` package (`generateText`, `streamText`) inside Next.js API routes. Keep all LLM calls server-side. Never call AI APIs from client components.
- **Voice/audio** → All ElevenLabs calls go through `app/api/voice/route.ts`. The browser only receives audio; it never sees the API key. Use browser SpeechSynthesis as fallback.
- **Map/route data** → Fetch OSM data through `app/api/osm/route.ts`. Do not call Overpass directly from the client. Respect the Bangkok bounding box and caching headers already in place.
- **Database** → All Supabase interactions go through server-side code or Next.js API routes. Use `@supabase/ssr` for auth in server components. Never expose the service-role key to the client.
- **Path alias** → Use `@/` for imports (maps to project root). Example: `import { Button } from '@/components/ui/button'`.
- **Language** → All source files are TypeScript (`.ts` / `.tsx`). The main HTML app is served as a static file in `public/` and embedded via iframe — keep new interactive features inside that HTML unless explicitly migrating to React.
- **No new dependencies** without clear justification. Prefer what's already in `package.json`. If a new package is truly needed, document why in the PR description.