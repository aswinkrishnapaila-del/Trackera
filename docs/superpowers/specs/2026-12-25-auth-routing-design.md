# Campus Events PWA — Authentication & Role-Based Routing Design

**Date:** 2026-12-25
**Project:** Trackera (`f:\trackera`)
**Branch:** `feat/auth-routing` (branched from `feat/data-layer`)

## Intent & Why
Add authentication state management, role-based route protection, and the login/sign-up gateway (`/login`) before building the Student (`/student`) and Institution (`/admin`) feature screens. Supporting both live Supabase Auth (`profiles` lookup) and mock role switching (`VITE_USE_MOCK=true`) enables immediate browser verification of both interfaces with zero backend coupling.

## Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Create `src/context/AuthContext.tsx`, `src/components/ProtectedRoute.tsx`, `src/pages/AuthPage.tsx`, and update `src/App.tsx` (plus `SignUpPayload` in `src/types/index.ts` and `ThemeProvider` wiring in `src/components/ui/sonner.tsx`).
  - Maintain strict mock-mode isolation (no eager Supabase client import when `VITE_USE_MOCK=true`).
  - Deliver accessible, responsive UI on existing `shadcn/ui` primitives (`Card`, `Tabs`, `Input`, `Button`, `Label`).
  - Add React Testing Library + DOM test coverage and produce `docs/error-resolution-log.md` documenting observed errors, root causes, and solutions.
- **Non-Goals:** Full Student event feed UI, Admin dashboard/event CRUD forms, or Web Push service worker registration UI.
- **Anti-Goals:** Do not expose `switchMockRole` when `VITE_USE_MOCK !== "true"`; do not perform async Supabase DB queries directly inside `onAuthStateChange` callbacks; do not default unknown roles to `"institution"`.

## UX & Accessibility Reference Notes (Web Research)
*(Mobbin MCP unavailable without paid plan; UX patterns grounded via web research on shadcn/ui tabbed auth cards.)*
- Use `TabsList` with `aria-label` and avoid stealing focus into inputs on tab switches.
- Pair every `<Label htmlFor>` with its `<Input id>`, use `autoComplete` hints (`email`, `current-password`, `new-password`, `name`, `organization`), `aria-invalid`, and an `aria-live="polite"` / `role="alert"` inline error summary.
- Disable submit buttons and show loading feedback (`aria-busy="true"`) during async auth requests.

## Approved Architecture
- **`AuthContext.tsx`:** Exports `AuthProvider` and `useAuth()`. Exposes `user`, `profile`, `loading`, `signIn(email, password)`, `signUp(payload)`, `signOut()`, and `switchMockRole(role)`.
  - In mock mode (`VITE_USE_MOCK === "true"`): persists demo session/accounts in `sessionStorage` (guarded), starts signed out if empty, validates `CAMPUS2026` on institution sign-up, and switches instantly between `MOCK_CURRENT_STUDENT` and `MOCK_CURRENT_INSTITUTION`.
  - In live mode: lazily imports `@/lib/supabase`, tracks `session` synchronously via `onAuthStateChange`, loads `profiles` via `useEffect` (`maybeSingle()` with fallback to validated `user_metadata` only when safe), passes role/profile fields in `signUp` metadata + upserts when immediate session exists, and handles local sign-out fallback.
- **`ProtectedRoute.tsx`:** Accepts `allowedRole: UserRole` (plus optional `children`), renders centered spinner while `loading`, redirects unauthenticated users to `/login`, and redirects mismatched roles to `/student` or `/admin`.
- **`AuthPage.tsx`:** Tabbed Login / Sign Up card with Student vs Institution role selector on Sign Up, conditional fields, accessible validation, and subtle "Demo as Student" / "Demo as Institution" buttons rendered only when `VITE_USE_MOCK === "true"`.
- **`App.tsx`:** Wraps `<AppRoutes />` with `<BrowserRouter>`, `<AuthProvider>`, and `<Toaster />` from `@/components/ui/sonner`, routing `/`, `/login`, `/student/*`, `/admin/*`, and `*`.
