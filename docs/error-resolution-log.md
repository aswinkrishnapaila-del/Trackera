# Trackera — Error & Resolution Log

This document records every error encountered during project setup, the foundational data layer, and the authentication/routing implementation, along with verified root causes and applied solutions.

---

## 1. `pnpm` Symlink Failure on `exFAT` (`os error 1: Incorrect function`)

- **What occurred:** Running `pnpm add` in `f:\trackera` failed during package linking with:
  `Failed to create symlink at "F:\trackera\node_modules\.pnpm\...": Incorrect function. (os error 1)`
- **Why:** Drive `F:` is formatted as `exFAT`, which does not support symlinks or NTFS junctions used by pnpm's default `isolated` node_modules layout. Additionally, `pnpm` v12 ignored `node-linker=hoisted` inside `.npmrc`.
- **Solution:** Configured `nodeLinker: hoisted` directly in [pnpm-workspace.yaml](../pnpm-workspace.yaml) (`pnpm config set --location project nodeLinker hoisted`), cleared the partial `node_modules` directory, and reinstalled packages cleanly.

---

## 2. Incomplete Step 0 Dependencies Placed in Parent Directory

- **What occurred:** `@supabase/supabase-js`, `react-router-dom`, and `workbox-*` packages existed under `F:\node_modules\.pnpm` instead of `F:\trackera\package.json`, while `src/App.tsx` imported `@/components/ui/button` before `components.json` or UI primitives existed.
- **Why:** Initial package installation was run from `F:\` rather than `F:\trackera`, and `shadcn init` had not completed.
- **Solution:** Installed all required runtime/dev packages inside `F:\trackera`, ran `shadcn@latest init -t vite -b radix -p nova` and `shadcn@latest add`, and used `sonner` in place of the deprecated `shadcn` `toast` component.

---

## 3. Git Dubious Ownership on `exFAT`

- **What occurred:** Running `git` inside `F:/trackera` failed with:
  `fatal: detected dubious ownership in repository at 'F:/trackera' ... 'F:/trackera' is on a file system that does not record ownership`
- **Why:** `exFAT` does not store Windows file-ownership metadata, causing Git's `safe.directory` guard to reject commands.
- **Solution:** Supplied `GIT_CONFIG_COUNT=1` with `safe.directory=F:/trackera` in command invocations (or persistently via `git config --global --add safe.directory F:/trackera`) and set repo-local `user.name`.

---

## 4. `tsc -b` Union Narrowing Failure on `getSession` Mock (`TS2345`)

- **What occurred:** `src/lib/api.live.test.ts` passed `tsc --noEmit` initially (because root `tsconfig.json` uses `"files": []` project references) but failed `tsc -b && vite build` with `TS2345` on `vi.spyOn(supabase.auth, "getSession").mockResolvedValue(...)`.
- **Why:** `@supabase/supabase-js`'s `getSession()` returns a discriminated union (`{ data: { session: Session }; error: null } | { data: { session: null }; error: null | AuthError }`), so passing `{ session: Session | null }` violated strict union assignment.
- **Solution:** Branched `mockSession` in [src/lib/api.live.test.ts](../src/lib/api.live.test.ts) between the authenticated `Session` branch and the `session: null` branch, and standardized verification on `tsc -b`.

---

## 5. Eager Supabase Client Import & Live-Mode Error Leaks in `src/lib/api.ts`

- **What occurred:**
  1. Importing `src/lib/api.ts` in mock mode (`VITE_USE_MOCK=true`) crashed whenever `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` was blank.
  2. Public `GET /events` and `GET /events/:id` threw `401` if `supabase.auth.getSession()` returned a stale-session error.
  3. Non-void `requestApi<T>` calls could return `undefined as T` on empty `200`/`204` responses or leak raw `TypeError`/`SyntaxError` exceptions instead of `ApiError`.
- **Why:** Static top-level `import { supabase } from "@/lib/supabase"` triggered credential validation at module evaluation time before `isMockMode()` ran, and `requestApi` did not wrap `fetch`/`JSON.parse` or guard non-empty JSON responses.
- **Solution:** Replaced the static import in [src/lib/api.ts](../src/lib/api.ts) with a lazy `await import("@/lib/supabase")` inside `getAccessToken()`, returned `null` on session error when `requireAuth` is `false`, added `allowEmpty?: boolean`, and wrapped transport/JSON failures in `ApiError`.

---

## 6. Mobbin MCP Refusal (`Mobbin MCP requires a paid plan`)

- **What occurred:** Querying Mobbin for tabbed authentication screen references returned `Mobbin MCP requires a paid plan`.
- **Why:** The connected Mobbin account tier does not include MCP search access.
- **Solution:** Switched UI pattern lookup to `search_web` for `shadcn/ui` tabbed Login/Sign Up accessibility and UX guidelines (`aria-label` on `TabsList`, no input auto-focus on tab switch, `aria-invalid` + `aria-live="polite"` error alerts, and `autoComplete` hints).

---

## 7. `AuthContext` Async Listener Timing & `TOKEN_REFRESHED` Flash

- **What occurred:** `AuthContext.test.tsx` timed out at `loading === true` when invoking the mocked `onAuthStateChange` callback immediately after `renderHook`, and `AuthProvider` risked flashing `loading = true` during background `TOKEN_REFRESHED` events.
- **Why:** Lazy `await import("@/lib/supabase")` registers `onAuthStateChange` asynchronously on a microtask, and `useEffect` depending on the full `session.user` object reference re-triggers loading whenever Supabase refreshes tokens and allocates a new user object.
- **Solution:** Stored profile resolution in `{ userId, profile, loaded }` (`profileState`) plus a `loadedUserIdRef` guard in [src/context/AuthContext.tsx](../src/context/AuthContext.tsx) so `TOKEN_REFRESHED` skips redundant profile fetches and never flashes `loading = true`, and waited for `onAuthStateChange` registration in [src/context/AuthContext.test.tsx](../src/context/AuthContext.test.tsx).

---

## 8. `Toaster` Theme Hook Mismatch & Missing `window.matchMedia` in `jsdom`

- **What occurred:** `shadcn` generated `src/components/ui/sonner.tsx` with `useTheme` from `next-themes` instead of local `@/components/theme-provider`, while local `useTheme()` throws outside `<ThemeProvider>` in isolated component tests. Additionally, `jsdom` omits `window.matchMedia` needed by `ThemeProvider`/`sonner`.
- **Why:** `shadcn` assumes `next-themes` by default (`src/main.tsx` mounts `ThemeProvider` instead), and `jsdom` does not implement media queries.
- **Solution:** Added `useOptionalTheme` in [src/components/theme-provider.tsx](../src/components/theme-provider.tsx), wired [src/components/ui/sonner.tsx](../src/components/ui/sonner.tsx) to it with a `"system"` fallback, and polyfilled `window.matchMedia` in [src/test/setup.ts](../src/test/setup.ts).

---

## 9. `exFAT` Volume Corruption (`Full Repair Needed`) on `F:\trackera\src\context\AuthContext.tsx`

- **What occurred:** Editing `src/context/AuthContext.tsx` failed with `The volume for a file has been externally altered so that the opened file is no longer valid` and `The file or directory is corrupted and unreadable`, leaving an unreadable `0`-byte entry. `Get-Volume -DriveLetter F` reported `HealthStatus: Warning` and `OperationalStatus: Full Repair Needed`.
- **Why:** Corrupted `exFAT` directory/allocation metadata on drive `F:` prevented safe file creation and handle resolution.
- **Solution:** Halted writes immediately, confirmed Git object integrity with `git fsck --full`, repaired drive `F:` via elevated `chkdsk F: /f` until `Get-Volume -DriveLetter F` reported `HealthStatus: Healthy` / `OperationalStatus: OK`, and recreated `src/context/AuthContext.tsx`.

---

## 10. Compound Navigation Test Failures in `AuthPage.test.tsx`

- **What occurred:** Tests in `AuthPage.test.tsx` that performed Student Sign Up or `"Demo as Student"` and then queried Institution controls on the same render failed because `AuthPage` had already navigated to `/student`.
- **Why:** Two mutually exclusive navigation flows were tested sequentially inside one `MemoryRouter` render.
- **Solution:** Split Student and Institution sign-up/demo assertions into isolated tests in [src/pages/AuthPage.test.tsx](../src/pages/AuthPage.test.tsx).

---

## 12. Review Findings: Metadata Role Guard, Async Alert Focus, and Redirect Preservation

- **What occurred:** Whole-branch code review (`Auth & Routing Code Reviewer` + `CodeRabbit`) flagged that `AuthContext` fell back to client-writable `user_metadata.role` (potentially `"institution"`) on `profiles` query errors or invalid rows, `AuthPage` called `errorBannerRef.current?.focus()` before async alert mounting and lacked a recovery card when `user && !profile`, and `safeDestination` dropped query strings and fragments.
- **Why:** Metadata fallback did not distinguish missing rows (`data === null`) from error/invalid rows, `focus()` ran before React committed the alert banner, and `safeDestination` checked `from.pathname` alone.
- **Solution:** Restricted metadata fallback in [src/context/AuthContext.tsx](../src/context/AuthContext.tsx) to `"student"` when `!error && data === null`, added `useEffect` post-render alert focus, field-edit error clearing, radio-group arrow-key navigation, full `pathname + search + hash` redirect preservation, and a `user && !profile` Sign Out card in [src/pages/AuthPage.tsx](../src/pages/AuthPage.tsx).

---

## 11. `eslint-plugin-react-hooks` v7 `react-hooks/set-state-in-effect` in `AuthContext.tsx`

- **What occurred:** `pnpm run lint` failed on [src/context/AuthContext.tsx](../src/context/AuthContext.tsx) with:
  `error Error: Calling setState synchronously within an effect can trigger cascading renders (react-hooks/set-state-in-effect)`
- **Why:** Resetting `setLiveProfile(null)` / `setProfileLoading(false)` synchronously inside the `useEffect` body when `liveUser` was `null` triggers React Compiler / React Hooks v7 cascading-render lint rules.
- **Solution:** Moved empty-session state reset into the external `onAuthStateChange` subscription callback and `signOut`, stored `{ userId, profile, loaded }` after `await` in the async profile loader, and derived `loading` and `liveProfile` directly during render without synchronous `setState` in `useEffect`.

---

## 13. Duplicate Navbar Text & React Compiler `preserve-manual-memoization` in `StudentLayout.tsx`

- **What occurred:** `StudentLayout.test.tsx` failed with `Found multiple elements with the text: Aarav Menon`, and after fixing that, `eslint .` failed with:
  `Compilation Skipped: Existing memoization could not be preserved` (`inferred dependency was profile, but source dependencies were [profile?.id]`) on `handleEnablePush` (`react-hooks/preserve-manual-memoization`).
- **Why:** Rendering `profile.full_name` in both the desktop navbar and Profile & Alerts dialog matched twice in `jsdom`, and React Compiler's lint rule checks that manually specified `useCallback` dependencies match the inferred object reference.
- **Solution:** Kept student profile text exclusively in the Profile & Alerts dialog (matching desktop navbar spec) and extracted `const profileId = profile?.id` outside `useCallback` in [src/components/student/StudentLayout.tsx](../src/components/student/StudentLayout.tsx).

---

## 14. Recurring `exFAT` Volume Drop on `StudentLayout.tsx`

- **What occurred:** During an `edit_file` write to [src/components/student/StudentLayout.tsx](../src/components/student/StudentLayout.tsx), Windows raised `The volume for a file has been externally altered so that the opened file is no longer valid`, zeroing `StudentLayout.tsx` and setting `Get-Volume -DriveLetter F` back to `HealthStatus: Warning` / `OperationalStatus: Full Repair Needed`.
- **Why:** Unjournaled `exFAT` directory metadata became inconsistent during rapid atomic writes.
- **Solution:** Stopped writes immediately, verified earlier commits (`2165c7c`, `9824442`) via `git log`, waited for elevated `chkdsk F: /f` repair until `HealthStatus: Healthy`, and recreated `StudentLayout.tsx`.

---

## 15. `tsc -b` `Element` vs `HTMLElement` in `StudentFeed.test.tsx`

- **What occurred:** `tsc --noEmit` succeeded while `tsc -b && vite build` failed on `src/pages/student/StudentFeed.test.tsx(155,31)` with `TS2345: Argument of type 'Element' is not assignable to parameter of type 'HTMLElement'`.
- **Why:** `Element.closest(selector)` returns `Element | null` unless narrowed generically, whereas `@testing-library/react`'s `within()` requires `HTMLElement`.
- **Solution:** Parameterized `closest<HTMLElement>("[data-slot='card']")` in [src/pages/student/StudentFeed.test.tsx](../src/pages/student/StudentFeed.test.tsx).

---

## 16. Review & CodeRabbit Fixes (Push Readiness, Poster Contrast, Deferred `.ics` Revoke, Search Clear Button)

- **What occurred:** Dual whole-branch review (`Student UI Code Reviewer` + CodeRabbit CLI) surfaced six Important/Major issues:
  1. `StudentLayout` showed `"Enabled"` and hid the push setup button as soon as `Notification.permission === "granted"`, even in live mode without an active SW/VAPID subscription or when `savePushSubscription()` rejected.
  2. `twMerge` inside `cn()` stripped `bg-background/90` from translucent `bg-*-500/15` category badges on poster images.
  3. `EventDetailModal`'s default transparent close icon sat over full-bleed posters.
  4. Synchronous `URL.revokeObjectURL()` in `downloadEventIcs()` risked breaking `.ics` downloads on iOS Safari, and `parseEventDateTime()` rejected `HH:MM:SS` times.
  5. `<Input type="search">` rendered native WebKit clear glyphs beside the custom `size-6` clear button in `StudentFeed`.
- **Why:** Permission state was conflated with persisted subscription readiness, overlay classes passed to `cn()` collided on background tokens, and Safari timing/WebKit search CSS details were unhandled.
- **Solution:** Tracked `notificationPermission` separately from `pushSubscribed` with a `"Setup Needed"` state and `"Retry Push Setup"` button in [src/components/student/StudentLayout.tsx](../src/components/student/StudentLayout.tsx); wrapped poster badges in opaque `bg-background/90` pills in [EventCard.tsx](../src/components/student/EventCard.tsx) and [EventDetailModal.tsx](../src/components/student/EventDetailModal.tsx); added a high-contrast `DialogClose` button over the poster; added `:SS` parsing and deferred `URL.revokeObjectURL` (`1000ms`) in [src/lib/ics.ts](../src/lib/ics.ts); and hid WebKit search cancel icons with a `size-9` clear button in [StudentFeed.tsx](../src/pages/student/StudentFeed.tsx).

---

## 17. Institution Portal Review Fixes (`EventForm` Clear/Retry, `BroadcastPushModal` URL/Close Guard, Race Safety)

- **What occurred:** Dual review (`Admin Portal Code Reviewer` + CodeRabbit CLI) caught one Critical and three Important issues:
  1. **Critical:** Editing an existing event and clearing `Max Capacity` or clicking `"Remove poster"` omitted those keys in `updateEvent()`, silently retaining old `max_capacity` and `poster_url` values in mock/partial-update APIs while showing `"Updated ..."`.
  2. **Important:** `EventForm` released or revoked `blob:` preview URLs before `createEvent`/`updateEvent` completed, causing duplicate Supabase uploads on save retry and broken previews.
  3. **Important:** `BroadcastPushModal` passed unvalidated `targetUrl` values (`javascript:`, `//evil.example`) to `sendPushBroadcast()` and allowed Escape/backdrop dismissal mid-request to call stale `onClose()`.
  4. **Race / Stale State:** An initial `getEvents()` response in `AdminLayout` resolving after a mutation could overwrite the mutated event array, and `AdminDashboard`'s `Upcoming Events` reference clock remained frozen at mount time.
- **Why:** `UpdateEventPayload` lacked explicit `null` clearing semantics, preview lifecycle cleanup ran optimistically prior to API resolution, `targetUrl` skipped scheme validation, and `addOrReplaceEvent`/`removeEvent` did not advance `requestCounterRef`.
- **Solution:**
  - Extended [UpdateEventPayload](file:///f:/trackera/src/types/index.ts) (`poster_url?: string | null`, `max_capacity?: number | null`), updated `updateEvent()` in [api.ts](file:///f:/trackera/src/lib/api.ts) to delete cleared fields when `null` is passed, and sent explicit `null` values on cleared fields in [EventForm.tsx](file:///f:/trackera/src/pages/admin/EventForm.tsx).
  - Updated [EventForm.tsx](file:///f:/trackera/src/pages/admin/EventForm.tsx) with a keyed `EventFormLoader`, `noValidate` inline alerts, deferred mock `blob:` ownership transfer until save resolves, and immediate `existingPosterUrl` transition on live Supabase upload so failed save retries reuse the uploaded public URL.
  - Added relative/http(s) `isSafeTargetUrl()` validation and `submitting` close-guarding in [BroadcastPushModal.tsx](file:///f:/trackera/src/components/admin/BroadcastPushModal.tsx).
  - Incremented `requestCounterRef` in [AdminLayout.tsx](file:///f:/trackera/src/components/admin/AdminLayout.tsx) mutations and added a 60s clock interval in [AdminDashboard.tsx](file:///f:/trackera/src/pages/admin/AdminDashboard.tsx).

---

## 18. PWA & Web Push Review Fixes (`sw.ts` Open-Redirect/NavigationRoute, `usePushNotifications.ts` Server Sync & Bounded Ready)

- **What occurred:** Dual whole-branch review (`PWA & Web Push Code Reviewer` + CodeRabbit CLI) flagged one Critical security bypass, five Important issues, and a CodeRabbit Minor timeout issue:
  1. **Critical / Major:** `sanitizeTargetUrl()` and `sanitizeIconUrl()` in `src/sw.ts` (and `isSafeTargetUrl()` in `BroadcastPushModal.tsx`) used `/^\/(?!\/)/`, letting `"/\\evil.com"` normalize to `https://evil.com/` under WHATWG URL parsing.
  2. **Important:** `src/sw.ts` (`injectManifest`) lacked an offline SPA `NavigationRoute` fallback (`index.html`), causing offline reloads of `/student` and `/student/my-events` to fail.
  3. **Major / Important:** `usePushNotifications.ts` inferred `isSubscribed = true` solely from `pushManager.getSubscription()` even if `savePushSubscription()` had never succeeded, lost mock-mode `isSubscribed` across route remounts, mismatched mock endpoints between `StudentLayout` and `NotificationBanner`, omitted `emitPushStateChange` in `sendTestLocalNotification()` / `syncState()`, and could hang forever awaiting `navigator.serviceWorker.ready`.
- **Why:** Relative slash fast-paths bypassed `new URL(..., origin)` authority normalization, Workbox `injectManifest` leaves navigation fallback to the SW author, and browser subscription presence was conflated with confirmed server registration.
- **Solution:**
  - Removed the regex fast-path in [sw.ts](file:///f:/trackera/src/sw.ts) and [BroadcastPushModal.tsx](file:///f:/trackera/src/components/admin/BroadcastPushModal.tsx) so all inputs parse via `new URL(..., origin)` and enforce strict origin/scheme boundaries.
  - Added `workbox-routing` (`^7.4.1`), `cleanupOutdatedCaches()`, and `NavigationRoute(createHandlerBoundToURL("index.html"))` in [sw.ts](file:///f:/trackera/src/sw.ts) paired with `devOptions.navigateFallback: "index.html"` in [vite.config.ts](file:///f:/trackera/vite.config.ts).
  - Tracked confirmed endpoint registration in `sessionStorage`, shared consistent default subject IDs, added bounded `awaitServiceWorkerReady()` timeout protection, and emitted cross-component sync events across `subscribeToPush()`, `sendTestLocalNotification()`, and `syncState()` in [usePushNotifications.ts](file:///f:/trackera/src/hooks/usePushNotifications.ts).
