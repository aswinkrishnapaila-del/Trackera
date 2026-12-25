# Campus Events PWA — Auth & Role-Based Routing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `src/context/AuthContext.tsx`, `src/components/ProtectedRoute.tsx`, `src/pages/AuthPage.tsx`, and `src/App.tsx` with role-based routing, mock/live Supabase auth, accessibility compliance, full TDD tests, and an error-resolution log (`docs/error-resolution-log.md`).

**Architecture:** `AuthProvider` abstracts mock-mode in-memory/sessionStorage auth and live Supabase Auth + `profiles` fetching behind a single context API. `ProtectedRoute` enforces authentication and role isolation, `AuthPage` renders a tabbed shadcn/ui Login/Sign Up card, and `App` wires `BrowserRouter`, `AuthProvider`, `Toaster`, and role-protected routes.

**Tech Stack:** React 19, React Router 7 (`react-router-dom`), Supabase JS v2 (`@supabase/supabase-js`), shadcn/ui + Tailwind CSS v4, Sonner, Lucide React, Vitest + React Testing Library + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-25-auth-routing-design.md`

## Global Constraints
- `tsconfig.app.json` enforces `strict: true`, `verbatimModuleSyntax: true`, `erasableSyntaxOnly: true`, `noUnusedLocals: true`, `noUnusedParameters: true`.
- Never statically import `@/lib/supabase` in modules executed during mock mode (`VITE_USE_MOCK=true`).
- Never expose `switchMockRole` or demo quick-login buttons when `VITE_USE_MOCK !== "true"`.
- Maintain `docs/error-resolution-log.md` for all errors encountered and resolved.

## Review Focus
- `switchMockRole` called when `VITE_USE_MOCK !== "true"` must throw/reject role switching and never mutate live session or profile state.
- `AuthProvider` in mock mode with blank `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` must initialize cleanly without crashing.
- Live `onAuthStateChange` must not run async Supabase database queries inside the listener callback and must ignore stale profile fetch responses after rapid sign-out/user switch.
- `ProtectedRoute` while `loading === true` must render the loading spinner instead of flashing a redirect to `/login`.
- Institution Sign Up in mock mode with an invite code other than `CAMPUS2026` must reject without signing in or mutating session state.

---

### Task 1: Branch Setup & React Component Test Tooling

**Files:**
- Modify: `f:\trackera\package.json`
- Modify: `f:\trackera\tsconfig.app.json` (add `@testing-library/jest-dom` types if needed)
- Modify: `f:\trackera\vitest.config.ts`
- Create: `f:\trackera\src\test\setup.ts`
- Modify: `f:\trackera\src\components\ui\sonner.tsx` (connect `useTheme` to `@/components/theme-provider`)

**Interfaces:**
- Produces: `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` installed; DOM test environment ready in Vitest (`environmentMatchGlobs` or `jsdom` default compatible with existing `lib/*.test.ts`); `Toaster` synchronized with `ThemeProvider`.

- [ ] **Step 1: Create `feat/auth-routing` branch from `feat/data-layer` and install `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`**
- [ ] **Step 2: Configure `src/test/setup.ts` (calling `cleanup()` in `afterEach` + importing `@testing-library/jest-dom/vitest`) and update `vitest.config.ts` (`environment: "jsdom"`, `react()` plugin, `setupFiles`)**
- [ ] **Step 3: Wire `src/components/ui/sonner.tsx` to `useTheme` from `@/components/theme-provider`**
- [ ] **Step 4: Run `pnpm test && pnpm run typecheck && pnpm run build && pnpm run lint` to confirm all 25 existing tests still pass**
- [ ] **Step 5: Commit Task 1**

---

### Task 2: `SignUpPayload` Types & `AuthContext` (`src/context/AuthContext.tsx`)

**Files:**
- Modify: `f:\trackera\src\types\index.ts`
- Create: `f:\trackera\src\context\AuthContext.tsx`
- Test: `f:\trackera\src\context\AuthContext.test.tsx`

**Interfaces:**
- Produces in `src/types/index.ts`: `SignUpPayload` (discriminated union for `"student"` and `"institution"`).
- Produces in `src/context/AuthContext.tsx`:
  - `MOCK_INSTITUTION_INVITE_CODE = "CAMPUS2026"`
  - `AuthContextValue`: `{ user, profile, loading, signIn, signUp, signOut, switchMockRole }`
  - `AuthProvider`, `useAuth()`

- [ ] **Step 1: Write failing tests in `src/context/AuthContext.test.tsx`** covering:
  - Mock mode starts signed out even with blank `VITE_SUPABASE_*`, `switchMockRole("student")` / `switchMockRole("institution")` updates `user` and `profile`.
  - Mock `signUp` validates `CAMPUS2026` invite code for institution, creates account for student/institution, and `signIn` / `signOut` update state.
  - Live mode (`VITE_USE_MOCK="false"`): rejects `switchMockRole`, fetches `role` and profile from `supabase.from("profiles")`, passes `signUp` metadata to `supabase.auth.signUp`, handles `SIGNED_OUT` and local fallback on `signOut`, and handles `email confirmation pending` (`session === null`).
- [ ] **Step 2: Run `pnpm test src/context/AuthContext.test.tsx` and confirm RED**
- [ ] **Step 3: Add `SignUpPayload` to `src/types/index.ts` and implement `src/context/AuthContext.tsx`**
- [ ] **Step 4: Run `pnpm test src/context/AuthContext.test.tsx` and `pnpm run typecheck` to confirm GREEN**
- [ ] **Step 5: Commit Task 2**

---

### Task 3: Role-Based Route Guard (`src/components/ProtectedRoute.tsx`)

**Files:**
- Create: `f:\trackera\src\components\ProtectedRoute.tsx`
- Test: `f:\trackera\src\components\ProtectedRoute.test.tsx`

**Interfaces:**
- Consumes: `useAuth` from `@/context/AuthContext`, `UserRole` from `@/types`
- Produces: `ProtectedRoute({ allowedRole, children }: { allowedRole: UserRole; children?: ReactNode })`

- [ ] **Step 1: Write failing tests in `src/components/ProtectedRoute.test.tsx`** covering:
  - Renders accessible loading spinner (`role="status"`) when `loading` is `true` without redirecting.
  - Redirects unauthenticated user (`user: null`) to `/login`.
  - Redirects `student` hitting `allowedRole="institution"` to `/student`, and `institution` hitting `allowedRole="student"` to `/admin`.
  - Renders matching route children / `<Outlet />` when role matches `allowedRole`.
- [ ] **Step 2: Run `pnpm test src/components/ProtectedRoute.test.tsx` and confirm RED**
- [ ] **Step 3: Implement `src/components/ProtectedRoute.tsx`**
- [ ] **Step 4: Run `pnpm test src/components/ProtectedRoute.test.tsx` and `pnpm run typecheck` to confirm GREEN**
- [ ] **Step 5: Commit Task 3**

---

### Task 4: Authentication Page (`src/pages/AuthPage.tsx`) & App Routing (`src/App.tsx`)

**Files:**
- Create: `f:\trackera\src\pages\AuthPage.tsx`
- Modify: `f:\trackera\src\App.tsx`
- Test: `f:\trackera\src\pages\AuthPage.test.tsx`
- Test: `f:\trackera\src\App.test.tsx`

**Interfaces:**
- Consumes: `AuthProvider`, `useAuth` from `@/context/AuthContext`; `ProtectedRoute` from `@/components/ProtectedRoute`; shadcn `Card`, `Tabs`, `Input`, `Button`, `Label`; `Toaster` from `@/components/ui/sonner`
- Produces: `AuthPage`, `App`, `AppRoutes`

- [ ] **Step 1: Write failing tests in `src/pages/AuthPage.test.tsx` and `src/App.test.tsx`** covering:
  - `AuthPage`: Login/Sign Up tabs, role switcher toggling Student (`Full Name`, `Department`, `Email`, `Password`) vs Institution (`Club / Institution Name`, `Official Email`, `Institution Invite Code`, `Password`) fields, validation alert (`role="alert"`), form submissions calling `signIn` / `signUp`, and demo quick-login buttons visible ONLY when `VITE_USE_MOCK === "true"`.
  - `AppRoutes`: `/` redirects unauthenticated to `/login`, student to `/student`, institution to `/admin`; `/student/*` and `/admin/*` enforce `ProtectedRoute` role redirects and render placeholder screens with Sign Out.
- [ ] **Step 2: Run `pnpm test src/pages/AuthPage.test.tsx src/App.test.tsx` and confirm RED**
- [ ] **Step 3: Implement `src/pages/AuthPage.tsx` and `src/App.tsx`**
- [ ] **Step 4: Run `pnpm test && pnpm run typecheck && pnpm run build && pnpm run lint` to confirm GREEN**
- [ ] **Step 5: Commit Task 4**

---

### Task 5: Error Resolution Log & Whole-Branch Review

**Files:**
- Create: `f:\trackera\docs\error-resolution-log.md`

- [ ] **Step 1: Document every observed error, root cause, and solution in `docs/error-resolution-log.md`**
- [ ] **Step 2: Commit `docs/error-resolution-log.md`**
- [ ] **Step 3: Run Senior Code Reviewer subagent + CodeRabbit CLI (`coderabbit review --agent --base feat/data-layer --dir F:/trackera`), fix any Critical/Important/Major findings with TDD, re-verify full suite, and report results.**
