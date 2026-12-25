# Campus Events PWA — Installable PWA & Web Push (VAPID) Design

**Date:** 2026-12-25  
**Project:** Trackera (`f:\trackera`)  
**Branch:** `feat/pwa-push` (branched from `feat/admin-portal`)

## Intent & Why
Turn Trackera into a full installable Progressive Web App backed by `vite-plugin-pwa` (`injectManifest`) and a typed Workbox Service Worker (`src/sw.ts`) capable of receiving live Web Push (VAPID) notifications, focusing or opening deep-link URLs on click, and allowing students to opt in cleanly via `usePushNotifications` and a dismissible `NotificationBanner`.

## Decisions & Architecture
- **TypeScript & ESLint Worker Typing:** Include `"WebWorker"` in `tsconfig.app.json`'s `compilerOptions.lib`, add `vite-plugin-pwa/client` reference types in `src/vite-env.d.ts`, and configure a scoped `src/sw.ts` override with `globals.serviceworker` in `eslint.config.js`.
- **VitePWA (`injectManifest`) & Real App Icons:** Configure `VitePWA` in `vite.config.ts` with `strategies: "injectManifest"`, `srcDir: "src"`, `filename: "sw.ts"`, `registerType: "autoUpdate"`, `devOptions: { enabled: true, type: "module" }`, manifest (`name: "Campus Events"`, `short_name: "CampusEvents"`, `display: "standalone"`, `start_url: "/"`), generate crisp `public/pwa-192x192.png` and `public/pwa-512x512.png`, and add PWA head tags + `viewport-fit=cover` to `index.html`.
- **Custom Service Worker (`src/sw.ts`):** `self.skipWaiting()`, `clientsClaim()`, `precacheAndRoute(self.__WB_MANIFEST)`, defensive `push` JSON-or-text parsing with safe relative/same-origin target URL resolution, and `notificationclick` handler prioritizing matching open window focus/navigation before `openWindow()`.
- **Reusable Hook & UI Integration:** `src/hooks/usePushNotifications.ts` exposes `{ isSupported, permission, isSubscribed, isLoading, subscribeToPush, sendTestLocalNotification }` plus `urlBase64ToUint8Array()`. Only prompts on explicit user click; handles real `pushManager.subscribe()` when non-placeholder VAPID keys exist and gracefully supports local mock subscriptions + `registration.showNotification()` tests when `VITE_USE_MOCK === "true"`. Broadcasts state sync via `window` custom events so `NotificationBanner` in `StudentFeed.tsx` and `StudentLayout.tsx`'s Profile/Alerts dialog stay synchronized automatically.
