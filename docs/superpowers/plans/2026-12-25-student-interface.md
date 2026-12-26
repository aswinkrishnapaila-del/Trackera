# Campus Events PWA — Student Interface Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the mobile-first Student PWA interface (`StudentLayout`, `EventCard`, `EventDetailModal`, `StudentFeed`, `MyEvents`, `.ics` export) wired into `/student` and `/student/my-events` in `src/App.tsx`.

**Architecture:** `StudentLayout` loads campus events via `@/lib/api`, holds shared optimistic RSVP state exposed through `useStudentEvents()` (`Outlet` context), and provides responsive desktop/mobile navigation plus a Profile & Push Alerts modal. `StudentFeed` and `MyEvents` consume this shared state, and `src/lib/ics.ts` generates RFC 5545 `.ics` calendar downloads.

**Tech Stack:** React 19, TypeScript 6, React Router 7, shadcn/ui, Tailwind CSS v4, Lucide React, Sonner, Vitest + React Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-25-student-interface-design.md`

## Global Constraints
- `tsconfig.app.json` enforces `strict`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUnusedLocals`, `noUnusedParameters`.
- Run Prettier (`pnpm run format` or targeted `prettier --write`) and verify `pnpm test`, `tsc --noEmit`, `tsc -b && vite build`, `eslint .`.

## Review Focus
- Clicking the RSVP button on `EventCard` must stop propagation and must NOT open `EventDetailModal`, and cards must not nest `<button>` inside `<button>`.
- Optimistic RSVP failure (e.g., `409` capacity error from API) must revert `is_rsvped` and `rsvp_count` cleanly and show an error toast.
- Double-clicking an RSVP button while a request is in flight must be ignored until the pending promise settles.
- `.ics` calendar export must parse both `09:00 AM` and `18:30` time formats, escape RFC 5545 delimiters, and revoke the created object URL.
- `StudentLayout` must render cleanly when `window.Notification` is undefined (such as headless browsers/jsdom or unsupported mobile Safari contexts).

---

### Task 1: `.ics` Calendar Utility (`src/lib/ics.ts`)
- [ ] Write failing tests in `src/lib/ics.test.ts` (AM/PM & 24h time parsing, RFC 5545 escaping, UTC formatting, `downloadEventIcs` blob creation & URL revocation).
- [ ] Run `pnpm test src/lib/ics.test.ts` -> RED.
- [ ] Implement `src/lib/ics.ts`.
- [ ] Run `pnpm test src/lib/ics.test.ts && pnpm run typecheck` -> GREEN.
- [ ] Commit.

### Task 2: `EventCard` and `EventDetailModal` (`src/components/student/`)
- [ ] Write failing tests in `src/components/student/EventCard.test.tsx` and `EventDetailModal.test.tsx` (poster & gradient fallback on `onError`, badge/meta, RSVP button stopPropagation + optimistic/pending/full states, capacity bar `42 / 100 spots filled`, modal RSVP toggle).
- [ ] Run Vitest -> RED.
- [ ] Implement `src/components/student/EventCard.tsx` and `src/components/student/EventDetailModal.tsx`.
- [ ] Run Vitest + typecheck -> GREEN.
- [ ] Commit.

### Task 3: `StudentLayout` (`src/components/student/StudentLayout.tsx`)
- [ ] Write failing tests in `src/components/student/StudentLayout.test.tsx` (desktop/mobile nav links `"Discover"` & `"My Events"`, notification bell & `"Profile/Alerts"` dialog, `Notification` undefined safety, optimistic RSVP rollback on `toggleRsvp` error, double-tap guard, logout).
- [ ] Run Vitest -> RED.
- [ ] Implement `src/components/student/StudentLayout.tsx`.
- [ ] Run Vitest + typecheck -> GREEN.
- [ ] Commit.

### Task 4: `StudentFeed`, `MyEvents`, and `App.tsx` Route Wiring
- [ ] Write failing tests in `src/pages/student/StudentFeed.test.tsx`, `src/pages/student/MyEvents.test.tsx`, and update `src/App.test.tsx` (search filter by title/organizer/location, category chips, loading skeletons, empty state, modal open/RSVP, chronological `MyEvents` sort, `"Cancel RSVP"`, `"Add to Calendar (.ics)"`, `/student` and `/student/my-events` routing).
- [ ] Run Vitest -> RED.
- [ ] Implement `src/pages/student/StudentFeed.tsx`, `src/pages/student/MyEvents.tsx`, and wire `src/App.tsx`.
- [ ] Run full verification (`prettier`, `vitest`, `tsc --noEmit`, `tsc -b && vite build`, `eslint .`) -> GREEN.
- [ ] Commit and run Senior Code Reviewer + CodeRabbit review (`--base feat/auth-routing`).
