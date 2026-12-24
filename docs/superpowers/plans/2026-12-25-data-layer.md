# Campus Events PWA — Foundational Data Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete Step 0 setup inside `f:\trackera` and build the strictly typed Campus Events PWA data layer (`src/types/index.ts`, `src/lib/supabase.ts`, `src/lib/mockData.ts`, `src/lib/api.ts`) with full TDD test coverage.

**Architecture:** `src/types/index.ts` defines the domain contracts and DTOs. `src/lib/supabase.ts` initializes the singleton Supabase client from Vite env vars (`src/vite-env.d.ts`). `src/lib/mockData.ts` provides 6 realistic campus events and per-event attendees, and `src/lib/api.ts` switches cleanly between a 300ms-delayed stateful in-memory store (`VITE_USE_MOCK === "true"`) and authenticated `fetch` calls to `VITE_API_BASE_URL`.

**Tech Stack:** Vite 8, React 19, TypeScript 6 (`strict`, `verbatimModuleSyntax`, `erasableSyntaxOnly`), `@supabase/supabase-js`, `shadcn/ui`, `vitest`.

**Spec:** `docs/superpowers/specs/2026-12-25-data-layer-design.md`

## Global Constraints
- `tsconfig.app.json` enforces `strict: true`, `verbatimModuleSyntax: true`, `erasableSyntaxOnly: true`, `noUnusedLocals: true`, `noUnusedParameters: true`.
- Do NOT build UI pages yet (only add Step 0 shadcn components so existing `App.tsx` compiles).
- Use `import type` for all type-only imports; do not use `enum` or constructor parameter properties.
- Never commit `.env`.

## Review Focus
- RSVP at capacity (`max_capacity` reached) in mock mode must reject with `409` without incrementing `rsvp_count` or adding a duplicate attendee.
- `getEventById`, `updateEvent`, `deleteEvent`, `toggleRsvp`, and `getEventAttendees` with a non-existent `id` must throw a `404` `ApiError` in mock mode rather than returning `undefined` or crashing.
- Live mode with `VITE_API_BASE_URL` ending in `/` (e.g. `http://localhost:8000/`) and IDs containing reserved characters must produce clean URLs without double slashes and properly encoded segments.
- Live mode `204 No Content` responses (such as `DELETE /events/:id` or `DELETE /rsvps/:eventId`) must resolve cleanly without throwing a `SyntaxError` on `response.json()`.
- Missing Supabase session on protected live endpoints (`createEvent`, `updateEvent`, `deleteEvent`, `toggleRsvp`, `getEventAttendees`, `savePushSubscription`, `sendPushBroadcast`) must fail fast with `401` `ApiError` instead of issuing an unauthenticated call.

---

### Task 1: Complete Step 0 Dependencies & Test Tooling in `f:\trackera`

**Files:**
- Create: `f:\trackera\.npmrc`
- Create: `f:\trackera\vitest.config.ts`
- Create: `f:\trackera\src\vite-env.d.ts`
- Modify: `f:\trackera\package.json`
- Modify: `f:\trackera\tsconfig.app.json` (only if needed for test exclusion/vitest)

**Interfaces:**
- Produces: Installed `@supabase/supabase-js`, `react-router-dom`, `lucide-react`, `vite-plugin-pwa`, `workbox-precaching`, `workbox-core`, `vitest`, shadcn UI components (`button`, `card`, `input`, `label`, `badge`, `dialog`, `tabs`, `select`, `textarea`, `table`, `sonner`, and `toast` if available), plus `ImportMetaEnv` types in `src/vite-env.d.ts`.

- [ ] **Step 1: Configure `.npmrc` for exFAT hoisted installs and install Step 0 dependencies**

Run inside `f:\trackera`:
- Write `.npmrc` with `node-linker=hoisted`
- `pnpm add react-router-dom @supabase/supabase-js lucide-react`
- `pnpm add -D vite-plugin-pwa workbox-precaching workbox-core vitest`
- Initialize/add shadcn UI components (`button card input label badge dialog tabs select textarea table sonner` and check `toast` compatibility) so `src/App.tsx`'s `@/components/ui/button` import resolves.

- [ ] **Step 2: Add `test` script in `package.json` and create `vitest.config.ts` and `src/vite-env.d.ts`**

Add `"test": "vitest run"` to `package.json` scripts. Create `vitest.config.ts` with `@` alias resolving to `./src` and `test: { environment: "node", unstubEnvs: true }`. Create `src/vite-env.d.ts` with `/// <reference types="vite/client" />` and `ImportMetaEnv` declaring all 5 `VITE_*` variables (no `import` statements).

- [ ] **Step 3: Verify baseline build, typecheck, and lint pass**

Run: `pnpm run typecheck && pnpm run build && pnpm run lint` in `f:\trackera`
Expected: Exit code 0 with zero errors.

- [ ] **Step 4: Commit**

```bash
git add .npmrc package.json pnpm-lock.yaml components.json vitest.config.ts src/vite-env.d.ts src/components src/lib/utils.ts src/index.css
git commit -m "chore: complete step 0 dependencies and test tooling"
```

---

### Task 2: Domain Types (`src/types/index.ts`) and Supabase Client (`src/lib/supabase.ts`)

**Files:**
- Create: `f:\trackera\src\types\index.ts`
- Create: `f:\trackera\src\lib\supabase.ts`
- Test: `f:\trackera\src\lib\supabase.test.ts`

**Interfaces:**
- Produces in `src/types/index.ts`:
  - `UserRole = "student" | "institution"`
  - `EventCategory = "Tech" | "Cultural" | "Sports" | "Workshop" | "Seminar"`
  - `Profile`, `CampusEvent`, `Attendee`, `PushBroadcastPayload`
  - `CreateEventPayload`, `UpdateEventPayload`, `ToggleRsvpResponse`, `PushBroadcastResult`
- Produces in `src/lib/supabase.ts`:
  - `createSupabaseClient(url?: string, anonKey?: string): SupabaseClient`
  - `supabase: SupabaseClient`

- [ ] **Step 1: Write the failing test in `src/lib/supabase.test.ts`**

Test that:
1. Importing `@/lib/supabase` exports a configured `supabase` client instance when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set.
2. Calling `createSupabaseClient("", "key")` or `createSupabaseClient("https://x.supabase.co", "")` throws an explicit error mentioning `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test src/lib/supabase.test.ts`
Expected: FAIL because `@/lib/supabase` does not exist.

- [ ] **Step 3: Implement `src/types/index.ts` and `src/lib/supabase.ts`**

Write the exact TypeScript interfaces in `src/types/index.ts` and initialize `supabase` via `createClient` from `@supabase/supabase-js` in `src/lib/supabase.ts` reading `import.meta.env.VITE_SUPABASE_URL` and `import.meta.env.VITE_SUPABASE_ANON_KEY`.

- [ ] **Step 4: Run test and typecheck to verify pass**

Run: `pnpm test src/lib/supabase.test.ts && pnpm run typecheck`
Expected: PASS (0 failures, 0 TS errors).

- [ ] **Step 5: Commit**

```bash
git add src/types/index.ts src/lib/supabase.ts src/lib/supabase.test.ts
git commit -m "feat: add core domain types and Supabase client"
```

---

### Task 3: Campus Event Mock Data (`src/lib/mockData.ts`)

**Files:**
- Create: `f:\trackera\src\lib\mockData.ts`
- Test: `f:\trackera\src\lib\mockData.test.ts`

**Interfaces:**
- Consumes: `CampusEvent`, `Attendee`, `Profile`, `EventCategory` from `@/types`
- Produces:
  - `MOCK_CURRENT_STUDENT: Profile`
  - `MOCK_CURRENT_INSTITUTION: Profile`
  - `MOCK_EVENTS: readonly CampusEvent[]` (6 diverse campus events)
  - `MOCK_ATTENDEES: Readonly<Record<string, readonly Attendee[]>>`
  - `createInitialMockState(): { events: CampusEvent[]; attendeesByEvent: Record<string, Attendee[]> }`

- [ ] **Step 1: Write the failing test in `src/lib/mockData.test.ts`**

Test that:
1. `MOCK_EVENTS` has exactly 6 events with unique `id`s and spans all 5 categories (`Tech`, `Cultural`, `Sports`, `Workshop`, `Seminar`).
2. Every event has a valid `https://images.unsplash.com/` `poster_url`, non-empty metadata, and `rsvp_count >= 0` (and `<= max_capacity` when defined).
3. `MOCK_ATTENDEES` contains a non-empty `Attendee[]` entry for every event ID in `MOCK_EVENTS`, and events with `is_rsvped: true` include `MOCK_CURRENT_STUDENT.id`.
4. `createInitialMockState()` returns deep-cloned objects so mutating the returned state does not mutate `MOCK_EVENTS` or `MOCK_ATTENDEES`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test src/lib/mockData.test.ts`
Expected: FAIL because `@/lib/mockData` does not exist.

- [ ] **Step 3: Implement `src/lib/mockData.ts`**

Author 6 realistic campus events across all 5 categories with verified Unsplash URLs, realistic attendees for every event, mock current student/institution profiles, and `createInitialMockState()`.

- [ ] **Step 4: Run test and typecheck to verify pass**

Run: `pnpm test src/lib/mockData.test.ts && pnpm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/mockData.ts src/lib/mockData.test.ts
git commit -m "feat: add realistic campus events and attendees mock data"
```

---

### Task 4: API Service Layer — Mock Mode (`src/lib/api.ts`)

**Files:**
- Create: `f:\trackera\src\lib\api.ts`
- Test: `f:\trackera\src\lib\api.mock.test.ts`

**Interfaces:**
- Consumes: `CampusEvent`, `Attendee`, `PushBroadcastPayload`, `CreateEventPayload`, `UpdateEventPayload`, `ToggleRsvpResponse`, `PushBroadcastResult` from `@/types`; `createInitialMockState`, `MOCK_CURRENT_STUDENT`, `MOCK_CURRENT_INSTITUTION` from `@/lib/mockData`
- Produces:
  - `ApiError`
  - `getEvents(): Promise<CampusEvent[]>`
  - `getEventById(id: string): Promise<CampusEvent>`
  - `createEvent(payload: CreateEventPayload): Promise<CampusEvent>`
  - `updateEvent(id: string, payload: UpdateEventPayload): Promise<CampusEvent>`
  - `deleteEvent(id: string): Promise<void>`
  - `toggleRsvp(eventId: string, currentlyRsvped: boolean): Promise<ToggleRsvpResponse>`
  - `getEventAttendees(eventId: string): Promise<Attendee[]>`
  - `savePushSubscription(sub: PushSubscriptionJSON): Promise<void>`
  - `sendPushBroadcast(payload: PushBroadcastPayload): Promise<PushBroadcastResult>`

- [ ] **Step 1: Write the failing test in `src/lib/api.mock.test.ts`**

Using `vi.useFakeTimers()` / `vi.stubEnv("VITE_USE_MOCK", "true")` and `vi.resetModules()` per test:
1. Verify mock calls resolve after the 300ms simulated latency (`vi.advanceTimersByTimeAsync(300)`).
2. `getEvents()` returns 6 events and clones results so caller mutation doesn't corrupt internal store.
3. `getEventById(id)` returns matching event and throws `ApiError` (status 404) for unknown ID.
4. `createEvent(payload)` persists a new event with generated `id`, `rsvp_count: 0`, `is_rsvped: false`, and initializes its attendee array; subsequent `getEvents()` includes it.
5. `updateEvent(id, payload)` updates matching fields in memory and throws `404` for unknown ID.
6. `deleteEvent(id)` removes the event and its attendees, and throws `404` for unknown ID.
7. `toggleRsvp(eventId, false)` increments `rsvp_count`, flips `is_rsvped` to `true`, and appends `MOCK_CURRENT_STUDENT` to `getEventAttendees(eventId)`; `toggleRsvp(eventId, true)` decrements `rsvp_count`, flips `is_rsvped` to `false`, and removes `MOCK_CURRENT_STUDENT`.
8. `toggleRsvp` when `rsvp_count >= max_capacity` and `currentlyRsvped === false` rejects with `409` `ApiError` without mutating count or attendees.
9. `getEventAttendees(unknownId)` rejects with `404`.
10. `savePushSubscription` accepts a `PushSubscriptionJSON` object cleanly; `sendPushBroadcast` returns `{ success: true, sent_count, payload }` and rejects empty `title` or `body` with `400` `ApiError`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test src/lib/api.mock.test.ts`
Expected: FAIL because `@/lib/api` does not exist.

- [ ] **Step 3: Implement mock mode in `src/lib/api.ts`**

Implement `ApiError`, internal lazy-initialized mock store from `createInitialMockState()`, 300ms delay helper, defensive cloning, capacity/404/400 validation, and all 9 exported API functions.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test src/lib/api.mock.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/api.ts src/lib/api.mock.test.ts
git commit -m "feat: implement API layer mock mode with stateful store"
```

---

### Task 5: API Service Layer — Live Mode & Verification (`src/lib/api.ts`)

**Files:**
- Modify: `f:\trackera\src\lib\api.ts`
- Test: `f:\trackera\src\lib\api.live.test.ts`

**Interfaces:**
- Consumes: `supabase` from `@/lib/supabase`, `VITE_API_BASE_URL` and `VITE_USE_MOCK` from `import.meta.env`
- Produces: Live HTTP branch in all 9 functions of `src/lib/api.ts`

- [ ] **Step 1: Write the failing test in `src/lib/api.live.test.ts`**

Stub `VITE_USE_MOCK = "false"` and `VITE_API_BASE_URL = "http://localhost:8000/"` (trailing slash intentional), mock `supabase.auth.getSession` and `globalThis.fetch`, and verify:
1. All 9 functions hit the exact method and normalized URL:
   - `getEvents()` -> `GET http://localhost:8000/events`
   - `getEventById("evt/1")` -> `GET http://localhost:8000/events/evt%2F1`
   - `createEvent(payload)` -> `POST http://localhost:8000/events`
   - `updateEvent("evt-1", payload)` -> `PUT http://localhost:8000/events/evt-1`
   - `deleteEvent("evt-1")` -> `DELETE http://localhost:8000/events/evt-1` (handles `204 No Content`)
   - `toggleRsvp("evt-1", false)` -> `POST http://localhost:8000/rsvps` with `{ event_id: "evt-1" }`
   - `toggleRsvp("evt-1", true)` -> `DELETE http://localhost:8000/rsvps/evt-1` (handles `204 No Content`)
   - `getEventAttendees("evt-1")` -> `GET http://localhost:8000/events/evt-1/attendees`
   - `savePushSubscription(sub)` -> `POST http://localhost:8000/push/subscribe`
   - `sendPushBroadcast(payload)` -> `POST http://localhost:8000/push/broadcast`
2. Attaches `Authorization: Bearer <token>` and `Content-Type: application/json` (when body exists).
3. Allows public `getEvents` / `getEventById` without `Authorization` if no session exists, and rejects protected endpoints with `401` `ApiError` when no session exists.
4. Parses non-2xx JSON error bodies (`{ detail: "..." }` or `{ message: "..." }`) into `ApiError` with status code.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test src/lib/api.live.test.ts`
Expected: FAIL because live mode is not implemented yet.

- [ ] **Step 3: Implement live mode in `src/lib/api.ts`**

Add `getApiBaseUrl`, `getAccessToken`, and `requestJson` helper in `src/lib/api.ts`, and wire all 9 functions to their REST endpoints when `import.meta.env.VITE_USE_MOCK !== "true"`.

- [ ] **Step 4: Run full test suite, typecheck, build, and lint**

Run: `pnpm test && pnpm run typecheck && pnpm run build && pnpm run lint`
Expected: All tests pass, zero TS errors, clean Vite build, zero ESLint errors.

- [ ] **Step 5: Commit and run CodeRabbit quality gate**

```bash
git add src/lib/api.ts src/lib/api.live.test.ts
git commit -m "feat: implement live REST API mode with Supabase JWT auth"
```
Run `coderabbit review --agent --base main` in `f:\trackera`, fix any critical/major findings with TDD, re-verify all checks, and report results.
