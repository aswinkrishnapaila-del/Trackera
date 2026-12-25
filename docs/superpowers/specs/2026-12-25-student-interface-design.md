# Campus Events PWA — Student Interface Design

**Date:** 2026-12-25
**Project:** Trackera (`f:\trackera`)
**Branch:** `feat/student-ui` (branched from `feat/auth-routing`)

## Intent & Why
Deliver the complete mobile-first Student experience under `/student` and `/student/my-events` so students can discover campus events, filter by search and category, RSVP/cancel optimistically, inspect full event details and capacity, manage notification alerts/profile, and export RSVPed events to `.ics` calendars.

## Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Create `src/lib/ics.ts`, `src/components/student/StudentLayout.tsx`, `src/components/student/EventCard.tsx`, `src/components/student/EventDetailModal.tsx`, `src/pages/student/StudentFeed.tsx`, `src/pages/student/MyEvents.tsx`, and wire `/student` + `/student/my-events` in `src/App.tsx`.
  - Provide a native-feeling mobile-first PWA shell (compact top bar + fixed bottom bar with safe-area padding) and clean sticky desktop navbar.
  - Keep `StudentFeed`, `MyEvents`, and `EventDetailModal` synchronized via shared optimistic event state in `StudentLayout`.
- **Non-Goals:** Admin portal screens (`/admin/*`), Web Push VAPID service worker registration file edits (`vite.config.ts`).
- **Anti-Goals:** Do not nest interactive `<button>` elements inside `EventCard`; do not allow double-submit on in-flight RSVP requests; do not crash when browser `Notification` API is unavailable.

## UX Pattern Notes (Web Research)
*(Checked Agent Marketplace for `lazyweb` — no `lazyweb` MCP exists, so patterns were sourced via `search_web` for mobile-first PWA event discovery.)*
- 16:10 poster aspect ratio with fallback gradient prevents layout shifts.
- Horizontal scrollable category chips (`overflow-x-auto`) and bottom padding (`pb-24 md:pb-10`) prevent bottom-bar occlusion.
- `min-h-11` / `44px` comfortable mobile touch targets and `safe-area-inset-bottom` padding.

## Architecture
- **Shared State (`StudentLayout.tsx`):** Loads `getEvents()` on mount, manages `pendingEventIds` and optimistic `toggleEventRsvp` with capacity pre-check, `sonner` toasts, and error rollback, exposed via React Router `<Outlet context={...} />` (`useStudentEvents()`). Hosts the Profile & Push Alerts `Dialog` triggered by the desktop bell button or mobile `Profile/Alerts` bottom tab.
- **Event Presentation (`EventCard.tsx`, `EventDetailModal.tsx`):** Poster image with automatic gradient fallback on missing URL or `onError`; accessible card trigger button separate from the RSVP footer button; `Dialog` modal displaying full description, venue, organizer, capacity ratio (`X / Y spots filled`) + progress bar, and RSVP toggle.
- **Pages (`StudentFeed.tsx`, `MyEvents.tsx`):** Real-time search (`title`, `organizer_name`, `location`) + category filter chips + loading skeletons + empty state in `StudentFeed`; chronological `is_rsvped === true` list with `"Cancel RSVP"` and RFC 5545 `"Add to Calendar (.ics)"` download in `MyEvents`.
