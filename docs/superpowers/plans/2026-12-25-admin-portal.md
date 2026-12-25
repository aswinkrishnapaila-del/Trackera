# Campus Events PWA — Institution Admin Portal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task cleanly via TDD.

**Goal:** Build the minimalist Institution Admin Portal (`AdminLayout`, `AdminDashboard`, `EventForm`, `AttendeeRosterModal`, `BroadcastPushModal`, CSV & poster upload helpers) and wire `/admin`, `/admin/create`, and `/admin/edit/:id` into `src/App.tsx`.

**Architecture:** `AdminLayout` loads `getEvents()`, exposes synchronized CRUD helpers via `useAdminEvents()` (`Outlet` context), renders a crisp desktop sidebar + mobile collapsible drawer (`Dashboard`, `Create Event`, `Broadcast Alert`, `Sign Out`), and hosts campus-wide `BroadcastPushModal`. `AdminDashboard` computes 3 KPIs and renders a single responsive `<Table>` with `View Attendees`, `Broadcast Push`, `Edit`, and confirmed `Delete`. `EventForm` handles both Create and Edit (including deep-link `getEventById`) with local object-URL previews in mock mode and Supabase `event-posters` bucket uploads in live mode.

**Tech Stack:** React 19, TypeScript 6 (`strict`), React Router 7, `@supabase/supabase-js` 2.121.0, shadcn/ui (`Table`, `Select`, `Textarea`, `Dialog`), Tailwind CSS v4, Lucide React, Sonner, Vitest + React Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-25-admin-portal-design.md`

## Global Constraints
- `tsconfig.app.json` enforces `strict`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUnusedLocals`, `noUnusedParameters`.
- ESLint runs React 19 `eslint-plugin-react-hooks` v7 (`react-hooks/set-state-in-effect`, `react-hooks/preserve-manual-memoization`): no synchronous `setState` inside `useEffect`; key dialog/form inner content instead.
- Never statically import `@/lib/supabase` in modules executed during mock-mode tests; lazy-import dynamically inside live upload branch only.
- Run Prettier (`prettier --write`), `pnpm test`, `pnpm run typecheck`, `pnpm run build` (`tsc -b`), and `pnpm run lint` cleanly before finishing.

## Review Focus
- **Spreadsheet formula injection & CSV safety:** `buildAttendeesCsv` must escape RFC 4180 delimiters (`"`, `,`, newlines) and prefix formula-triggering values (`=`, `+`, `-`, `@`, `\t`, `\r`) with `'`; `downloadAttendeesCsv` must defer `URL.revokeObjectURL` cleanly for Safari compatibility.
- **Poster upload safety & mock-vs-live split:** `EventForm` / `uploadEventPoster` must validate image MIME type and size (`<= 5 MB`), must NOT crash or import `@/lib/supabase` at top level in mock mode, must upload to Supabase Storage bucket `event-posters` (`upload` -> `getPublicUrl().data.publicUrl`) ONLY on submit in live mode, and must clear stale object URLs safely without breaking saved in-session previews.
- **Race-safe modal fetches:** Switching events cleanly between two `AttendeeRosterModal` openings or cancelling before `getEventAttendees` resolves must never flash previous attendees or commit stale responses.
- **Edit deep-link & clearing capacity:** `/admin/edit/:id` must resolve from context or fallback `getEventById(id)`, pre-populate all fields, handle invalid numeric or missing IDs gracefully, and submit cleared optional `max_capacity` properly without sending `NaN`.
- **Delete dialog safety & routing protection:** Deleting an event requires explicit confirmation in a `Dialog` with pending disabled state, prevents accidental dismissal clicks from triggering deletion, and institution routes stay strictly guarded by `<ProtectedRoute allowedRole="institution" />`.

---

### Task 1: Attendee CSV Export & Poster Storage Helpers (`src/lib/csv.ts`, `src/lib/storage.ts`)
- [ ] Write failing tests in `src/lib/csv.test.ts` (header + rows, RFC 4180 comma/quote/newline escaping, formula-injection `=`, `+`, `-`, `@` escaping, deferred `URL.revokeObjectURL` with fake timers).
- [ ] Write failing tests in `src/lib/storage.test.ts` (reject non-image MIME & >5MB files, mock mode `URL.createObjectURL(file)`, live mode Supabase `event-posters` `upload` + `getPublicUrl`, live upload `StorageError` propagation).
- [ ] Run Vitest -> RED.
- [ ] Implement `src/lib/csv.ts` and `src/lib/storage.ts`.
- [ ] Format, run Vitest + `typecheck` -> GREEN. Commit.

### Task 2: `AttendeeRosterModal` and `BroadcastPushModal` (`src/components/admin/`)
- [ ] Write failing tests in `src/components/admin/AttendeeRosterModal.test.tsx` (loads attendees for `event.id`, renders `Table` rows, real-time search across name/email/department, empty/error retry state, `"Export CSV"` triggers CSV download, ignores stale response when switching events).
- [ ] Write failing tests in `src/components/admin/BroadcastPushModal.test.tsx` (campus-wide default `/student` URL vs pre-filled event mode, live mobile phone preview updates on typing Title/Body/Target URL, inline validation on blank fields, calls `sendPushBroadcast` with exact payload and shows success toast + error alert).
- [ ] Run Vitest -> RED.
- [ ] Implement `src/components/admin/AttendeeRosterModal.tsx` and `src/components/admin/BroadcastPushModal.tsx`.
- [ ] Format, run Vitest + `typecheck` -> GREEN. Commit.

### Task 3: `AdminLayout` and `AdminDashboard` (`src/components/admin/AdminLayout.tsx`, `src/pages/admin/AdminDashboard.tsx`)
- [ ] Write failing tests in `src/components/admin/AdminLayout.test.tsx` (desktop sidebar & collapsible mobile menu with `"Dashboard"`, `"Create Event"`, `"Broadcast Alert"`, `"Sign Out"`, sidebar `"Broadcast Alert"` opens `BroadcastPushModal` campus-wide, `"Sign Out"` calls `signOut` -> `/login`, shared `useAdminEvents()` context).
- [ ] Write failing tests in `src/pages/admin/AdminDashboard.test.tsx` (3 KPI cards: Total Events, Total RSVPs Across Events, Upcoming Events Count; management table columns title/date/category/RSVP count; opening `AttendeeRosterModal`, opening row `BroadcastPushModal`, Edit link to `/admin/edit/:id`, confirmed `Delete` dialog calling `deleteEvent` and updating KPIs/list).
- [ ] Run Vitest -> RED.
- [ ] Implement `src/components/admin/AdminLayout.tsx` and `src/pages/admin/AdminDashboard.tsx`.
- [ ] Format, run Vitest + `typecheck` + `eslint` -> GREEN. Commit.

### Task 4: `EventForm`, `App.tsx` Wiring & Final Verification (`src/pages/admin/EventForm.tsx`, `src/App.tsx`)
- [ ] Write failing tests in `src/pages/admin/EventForm.test.tsx` (Create mode submits `createEvent` + navigates to `/admin` + toast; mock-mode poster upload uses `URL.createObjectURL`; live-mode poster upload calls Supabase `event-posters` storage upload + public URL and sends `poster_url`; Edit mode loads existing event / `getEventById` fallback, calls `updateEvent`, handles validation errors cleanly).
- [ ] Update `src/App.test.tsx` (`Demo as Institution` -> `/admin` KPIs/dashboard, navigates to `/admin/create`, blocks `/student` for institutions, signs out cleanly).
- [ ] Run Vitest -> RED.
- [ ] Implement `src/pages/admin/EventForm.tsx`, wire `/admin`, `/admin/create`, `/admin/edit/:id` in `src/App.tsx` (removing `RolePortalPlaceholder`), and verify `pnpm test`, `tsc --noEmit`, `tsc -b && vite build`, and `eslint .` -> GREEN. Commit.
