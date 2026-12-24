# Campus Events PWA — Foundational Data Layer Design

**Date:** 2026-12-25
**Project:** Trackera (`f:\trackera`)

## Intent & Why
Establish the typed data foundation for Trackera before building Student (`/student`) and Institution (`/admin`) UI pages. Separating types, Supabase client setup, stateful mock data, and the REST/mock API service lets frontend screens develop against realistic latency and mutations immediately while supporting seamless cutover to the backend API (`VITE_API_BASE_URL`) when `VITE_USE_MOCK` is switched off.

## Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Complete missing Step 0 package installations inside `f:\trackera` (`@supabase/supabase-js`, `react-router-dom`, `lucide-react`, `vite-plugin-pwa`, `workbox-precaching`, `workbox-core`, shadcn UI components, and `vitest` for TDD).
  - Create `src/types/index.ts`, `src/lib/supabase.ts`, `src/lib/mockData.ts`, and `src/lib/api.ts` (plus `src/vite-env.d.ts` for typed Vite env vars).
  - Achieve zero TypeScript errors (`tsc -b`), clean lint, passing tests, and passing CodeRabbit review.
- **Non-Goals:** Building `/student` or `/admin` UI pages, router wiring, or Service Worker registration UI.
- **Anti-Goals:** Do not mutate exported seed arrays directly in mock mode; do not use non-erasable TypeScript syntax (`enum`, constructor parameter properties) prohibited by `tsconfig.app.json`; do not commit `.env`.

## Constraints
- `tsconfig.app.json` enforces `strict: true`, `verbatimModuleSyntax: true`, `erasableSyntaxOnly: true`, `noUnusedLocals: true`, `noUnusedParameters: true`.
- Drive `F:` is `exFAT` (no junctions/hardlinks), so `f:\trackera\.npmrc` uses `node-linker=hoisted` for reliable `pnpm` installs.
- `.env` and `.superpowers/` must stay listed in `.gitignore`.

## Approaches Considered
1. **Single `src/lib/api.ts` delegating between an in-memory mock store and native `fetch` (Recommended):** Zero extra HTTP dependencies, dynamic `import.meta.env.VITE_USE_MOCK === "true"` check, and easy unit testing with `vi.stubEnv` and `vi.resetModules`.
2. **Axios + MSW service worker mocking:** Rejected as unnecessary overhead for 9 endpoints and conflicts with running mock mode directly in browser/Node tests without SW bootstrap.
3. **Separate mock/live client classes via DI container:** Rejected as over-engineered for static module exports required by the spec.

## Approved Design
- **`src/types/index.ts`:** Exports `UserRole`, `Profile`, `EventCategory`, `CampusEvent`, `Attendee`, `PushBroadcastPayload`, plus typed DTOs (`CreateEventPayload`, `UpdateEventPayload`, `ToggleRsvpResponse`, `PushBroadcastResult`).
- **`src/lib/supabase.ts`:** Exports `supabase` initialized via `createClient(VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)` with an explicit missing-env guard.
- **`src/lib/mockData.ts`:** Seeds 6 diverse campus events covering all 5 categories (`Tech`, `Cultural`, `Sports`, `Workshop`, `Seminar`) with Unsplash poster URLs, per-event `Attendee[]` lists, and mock student/institution profiles.
- **`src/lib/api.ts`:** Exports `ApiError` and all 9 functions (`getEvents`, `getEventById`, `createEvent`, `updateEvent`, `deleteEvent`, `toggleRsvp`, `getEventAttendees`, `savePushSubscription`, `sendPushBroadcast`). Mock mode simulates 300ms delay on deep-cloned state, enforces `max_capacity`, and syncs attendees on RSVP toggle. Live mode reads `supabase.auth.getSession()` for `Authorization: Bearer <token>` (optional on public `GET /events` & `GET /events/:id`, required on mutations/attendees/push), normalizes trailing slashes, URL-encodes IDs, handles `204` responses, and parses FastAPI/REST error JSON into `ApiError`.
