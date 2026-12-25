# Campus Events PWA — Installable PWA & Web Push Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task cleanly via TDD.

**Goal:** Configure `vite-plugin-pwa` (`injectManifest`), typed Workbox service worker (`src/sw.ts`), `usePushNotifications` hook, real app icons, and dismissible `NotificationBanner` in `StudentFeed.tsx`.

**Architecture:** `vite.config.ts` builds `src/sw.ts` into the PWA service worker bundle; `src/sw.ts` precaches assets and handles `push`/`notificationclick`; `src/hooks/usePushNotifications.ts` coordinates browser permission, VAPID `pushManager.subscribe()`, `savePushSubscription()`, mock local test notifications, and cross-component state sync via a window event; `NotificationBanner.tsx` sits cleanly atop `StudentFeed.tsx`.

**Tech Stack:** Vite 8, `vite-plugin-pwa` 2.0.0, `workbox-precaching` 7.4.1, `workbox-core` 7.4.1, TypeScript 6 (`WebWorker`), React 19, Tailwind CSS v4, Vitest + React Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-25-pwa-web-push-design.md`

## Global Constraints
- `tsconfig.app.json` must include `"WebWorker"` in `compilerOptions.lib` and stay error-free under `tsc --noEmit` and `tsc -b`.
- `vite build` must output both `dist/sw.js` and `dist/manifest.webmanifest` cleanly with zero broken `/pwa-192x192.png` or `/pwa-512x512.png` references.
- `eslint .` must pass with 0 errors and 0 warnings across both app files and `src/sw.ts`.

## Review Focus
- **Open-redirect / unsafe URI in `push` & `notificationclick`:** `src/sw.ts` must reject `javascript:`, `data:`, `//host`, and untrusted off-origin URLs in notification data, falling back safely to `/student`.
- **Malformed push payload safety:** `src/sw.ts` must tolerate malformed JSON, plain-text push bodies, and `undefined` `event.data` without throwing inside `push` listeners.
- **Placeholder VAPID key vs real P-256 keys:** `urlBase64ToUint8Array` must decode standard/base64url VAPID strings cleanly; in `VITE_USE_MOCK === "true"`, placeholder `.env` VAPID values must not fail `pushManager.subscribe()` while still testing `savePushSubscription()` and `registration.showNotification()`.
- **No unprompted permission requests:** `Notification.requestPermission()` must NEVER run on mount in `usePushNotifications`; it must trigger only inside `subscribeToPush()` / explicit user click handlers.
- **Banner visibility & dismissal persistence:** `NotificationBanner` renders ONLY when `isSupported && !isSubscribed && permission !== "denied" && !dismissed`, hiding cleanly on dismiss or successful subscription across `StudentLayout` and `StudentFeed`.

---

### Task 1: Config, TypeScript WebWorker Lib, Icons, Metadata & `vite.config.ts`
- [ ] Update `tsconfig.app.json` (`"WebWorker"`), `src/vite-env.d.ts` (`vite-plugin-pwa/client`), and `eslint.config.js` (`src/sw.ts` override).
- [ ] Generate valid `192x192` and `512x512` minimalist PNG icons under `public/pwa-192x192.png` and `public/pwa-512x512.png`, and update `index.html`.
- [ ] Configure `VitePWA` (`injectManifest`, `src/sw.ts`, `autoUpdate`, `devOptions`, `manifest`) in `vite.config.ts`.
- [ ] Commit config & icons.

### Task 2: Custom Typed Service Worker (`src/sw.ts`)
- [ ] Write failing unit tests in `src/sw.test.ts` (registers `skipWaiting`, `clientsClaim`, `precacheAndRoute`; handles JSON and plain-text fallback `push` events cleanly; sanitizes unsafe push URLs; handles `notificationclick` focusing/navigating existing window clients vs `clients.openWindow`).
- [ ] Run Vitest -> RED.
- [ ] Implement `src/sw.ts`.
- [ ] Verify `tsc --noEmit`, `eslint .`, `vite build` (`dist/sw.js` & `dist/manifest.webmanifest` generated!), and `sw.test.ts` -> GREEN. Commit.

### Task 3: `usePushNotifications` Hook (`src/hooks/usePushNotifications.ts`)
- [ ] Write failing unit tests in `src/hooks/usePushNotifications.test.ts` (`urlBase64ToUint8Array` decoding, no automatic permission prompt on mount, live `subscribeToPush()` via `requestPermission` -> `serviceWorker.ready` -> `pushManager.subscribe` -> `savePushSubscription`, mock-mode placeholder fallback & `sendTestLocalNotification()` calling `registration.showNotification()`, unsupported browser & denied states).
- [ ] Run Vitest -> RED.
- [ ] Implement `src/hooks/usePushNotifications.ts` and sync `StudentLayout.tsx` cleanly (adding mock `"Send Test Notification"` action in Profile/Alerts dialog).
- [ ] Run Vitest + `typecheck` + `eslint` -> GREEN. Commit.

### Task 4: `NotificationBanner` & `StudentFeed` Integration + Full Verification
- [ ] Write failing tests in `src/components/student/NotificationBanner.test.tsx` (renders only when `isSupported && !isSubscribed && permission !== "denied"`, calls `subscribeToPush` on `"Enable Event Alerts"` click, dismisses cleanly and persists dismissal).
- [ ] Update `StudentFeed.test.tsx` to verify banner integration cleanly.
- [ ] Run Vitest -> RED.
- [ ] Implement `src/components/student/NotificationBanner.tsx`, wire into `src/pages/student/StudentFeed.tsx`.
- [ ] Run full suite (`vitest run`, `tsc --noEmit`, `tsc -b && vite build`, `eslint .`) -> GREEN, commit, and run dual review (`Research` subagent + `CodeRabbit`).
