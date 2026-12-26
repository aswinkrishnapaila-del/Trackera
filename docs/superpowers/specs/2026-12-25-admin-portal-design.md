# Campus Events PWA — Institution Admin Portal Design

**Date:** 2026-12-25  
**Project:** Trackera (`f:\trackera`)  
**Branch:** `feat/admin-portal` (branched from `feat/student-ui`)

## Intent & Why
Deliver a clean, modern, minimalist Institution Admin Portal under `/admin`, `/admin/create`, and `/admin/edit/:id` so campus organizers can inspect live event KPIs, create and edit events with poster uploads, inspect/export attendee rosters to CSV, send targeted or campus-wide push notifications with a live mobile preview, and delete cancelled events safely.

## Approaches Considered
1. **Shared `AdminLayout` context + global/contextual `BroadcastPushModal` (Selected):** `AdminLayout` fetches and caches the institution's event list via `Outlet` context (`useAdminEvents()`), keeping `/admin`, `/admin/create`, and `/admin/edit/:id` synchronized while allowing the sidebar **"Broadcast Alert"** button and table row **"Broadcast Push"** button to share `BroadcastPushModal`.
2. **Page-local fetches + separate `/admin/broadcast` route:** Would add an extra route not requested and require refetching the entire event catalog on every create/edit return.

## Architecture & Decisions
- **Minimalist Design Language:** Clean neutral cards (`border-border/70`, hairline dividers, generous padding, muted Slate badges, crisp Lucide icons, zero heavy gradients) with a persistent 256px desktop sidebar (`hidden md:flex`) and collapsible mobile top bar + drawer (`md:hidden`). Single responsive shadcn `<Table>` with horizontal overflow prevents duplicate accessible action buttons in DOM/test queries.
- **CSV & Storage Utilities (`src/lib/csv.ts`, `src/lib/storage.ts`):**
  - `csv.ts` escapes RFC 4180 delimiters (`"`, `,`, `\r`, `\n`), mitigates spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r` prefixing), and defers `URL.revokeObjectURL(url)` (`1000ms`) for iOS/Safari reliability.
  - `storage.ts` validates image MIME type (`image/jpeg|png|webp|gif`) and `<= 5 MB` size. Mock mode (`VITE_USE_MOCK === "true"`) returns `URL.createObjectURL(file)`; live mode lazy-imports `@/lib/supabase`, uploads to `supabase.storage.from("event-posters")`, and returns `getPublicUrl(path).data.publicUrl`.
- **Upcoming KPI & Required Organizer Field (`AdminDashboard`, `EventForm`):**
  - **Upcoming Events Count** reuses `parseEventDateTime(event.date, event.time).start.getTime() >= Date.now()` from `src/lib/ics.ts`.
  - **`organizer_name`:** Required by `CreateEventPayload`; `EventForm` pre-fills from `profile?.institution_name || profile?.full_name` and lets admins customize per event.
  - **Edit Deep-Link Fallback:** Navigating directly to `/admin/edit/:id` uses the cached event if loaded or calls `getEventById(id)` if absent, with a clear not-found fallback.

## Goals & Non-Goals
- **Goals:** Create `src/lib/csv.ts`, `src/lib/storage.ts`, `src/components/admin/AttendeeRosterModal.tsx`, `src/components/admin/BroadcastPushModal.tsx`, `src/components/admin/AdminLayout.tsx`, `src/pages/admin/AdminDashboard.tsx`, `src/pages/admin/EventForm.tsx`, and wire `/admin`, `/admin/create`, `/admin/edit/:id` in `src/App.tsx` (removing `RolePortalPlaceholder`).
- **Non-Goals:** Service worker push delivery backend endpoints, Supabase Storage bucket creation/RLS SQL migrations, server-side pagination.
