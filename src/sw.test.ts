import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mockClientsClaim = vi.fn()
const mockPrecacheAndRoute = vi.fn()
const mockCleanupOutdatedCaches = vi.fn()
const mockCreateHandlerBoundToURL = vi.fn(() => "mock-nav-handler")
const mockRegisterRoute = vi.fn()
const mockNavigationRoute = vi.fn(function NavigationRouteMock(
  handler: unknown,
  options?: unknown
) {
  return { handler, options }
})

vi.mock("workbox-core", () => ({
  clientsClaim: mockClientsClaim,
}))

vi.mock("workbox-precaching", () => ({
  precacheAndRoute: mockPrecacheAndRoute,
  cleanupOutdatedCaches: mockCleanupOutdatedCaches,
  createHandlerBoundToURL: mockCreateHandlerBoundToURL,
}))

vi.mock("workbox-routing", () => ({
  NavigationRoute: mockNavigationRoute,
  registerRoute: mockRegisterRoute,
}))

type Listener = (event: unknown) => void

function createSwEnvironment() {
  const listeners = new Map<string, Listener>()
  const skipWaiting = vi.fn().mockResolvedValue(undefined)
  const showNotification = vi.fn().mockResolvedValue(undefined)
  const matchAll = vi.fn().mockResolvedValue([])
  const openWindow = vi.fn().mockResolvedValue(null)

  const swGlobal = {
    __WB_MANIFEST: [{ url: "/index.html", revision: "rev-1" }],
    location: { origin: "https://trackera.app" },
    skipWaiting,
    addEventListener: vi.fn((type: string, cb: Listener) => {
      listeners.set(type, cb)
    }),
    registration: {
      showNotification,
    },
    clients: {
      matchAll,
      openWindow,
    },
  }

  vi.stubGlobal("self", swGlobal)

  return {
    listeners,
    skipWaiting,
    showNotification,
    matchAll,
    openWindow,
  }
}

describe("custom service worker (sw.ts)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("initializes skipWaiting, clientsClaim, cleanupOutdatedCaches, Workbox precacheAndRoute, and offline NavigationRoute", async () => {
    const env = createSwEnvironment()
    await import("@/sw")

    expect(env.skipWaiting).toHaveBeenCalledTimes(1)
    expect(mockClientsClaim).toHaveBeenCalledTimes(1)
    expect(mockCleanupOutdatedCaches).toHaveBeenCalledTimes(1)
    expect(mockPrecacheAndRoute).toHaveBeenCalledWith([
      { url: "/index.html", revision: "rev-1" },
    ])
    expect(mockCreateHandlerBoundToURL).toHaveBeenCalledWith("index.html")
    expect(mockNavigationRoute).toHaveBeenCalledWith("mock-nav-handler", {
      denylist: [/^\/api\//],
      ...(import.meta.env.DEV ? { allowlist: [/^\/$/] } : {}),
    })
    expect(mockRegisterRoute).toHaveBeenCalledTimes(1)
    expect(env.listeners.has("push")).toBe(true)
    expect(env.listeners.has("notificationclick")).toBe(true)
  })

  it("parses JSON push payloads, supports plain-text fallback, and sanitizes unsafe URLs", async () => {
    const env = createSwEnvironment()
    await import("@/sw")

    const pushHandler = env.listeners.get("push")!
    const waitPromises: Promise<unknown>[] = []

    pushHandler({
      data: {
        json: () => ({
          title: "Venue Update",
          body: "HackCampus moved to Hall B.",
          url: "/student/my-events",
          icon: "/custom-icon.png",
        }),
        text: () => "",
      },
      waitUntil: (p: Promise<unknown>) => waitPromises.push(p),
    })

    await Promise.all(waitPromises)
    expect(env.showNotification).toHaveBeenCalledWith("Venue Update", {
      body: "HackCampus moved to Hall B.",
      icon: "/custom-icon.png",
      badge: "/pwa-192x192.png",
      data: { url: "/student/my-events" },
    })

    waitPromises.length = 0
    pushHandler({
      data: {
        json: () => {
          throw new SyntaxError("Unexpected token")
        },
        text: () => "Plain text campus alert",
      },
      waitUntil: (p: Promise<unknown>) => waitPromises.push(p),
    })
    await Promise.all(waitPromises)
    expect(env.showNotification).toHaveBeenLastCalledWith("Campus Events", {
      body: "Plain text campus alert",
      icon: "/pwa-192x192.png",
      badge: "/pwa-192x192.png",
      data: { url: "/student" },
    })

    waitPromises.length = 0
    pushHandler({
      data: {
        json: () => ({
          title: "Phish Test",
          body: "Unsafe link",
          url: "javascript:alert(1)",
        }),
        text: () => "",
      },
      waitUntil: (p: Promise<unknown>) => waitPromises.push(p),
    })
    await Promise.all(waitPromises)
    expect(env.showNotification).toHaveBeenLastCalledWith("Phish Test", {
      body: "Unsafe link",
      icon: "/pwa-192x192.png",
      badge: "/pwa-192x192.png",
      data: { url: "/student" },
    })

    for (const unsafeUrl of [
      "/\\evil.com",
      "//evil.com",
      "///evil.com",
      "https://trackera.app.evil.com/phish",
      "data:text/html,xss",
    ]) {
      waitPromises.length = 0
      pushHandler({
        data: {
          json: () => ({
            title: "Bypass Test",
            body: "Checking sanitizer",
            url: unsafeUrl,
            icon: "/\\evil.com/icon.png",
          }),
          text: () => "",
        },
        waitUntil: (p: Promise<unknown>) => waitPromises.push(p),
      })
      await Promise.all(waitPromises)
      expect(env.showNotification).toHaveBeenLastCalledWith("Bypass Test", {
        body: "Checking sanitizer",
        icon: "/pwa-192x192.png",
        badge: "/pwa-192x192.png",
        data: { url: "/student" },
      })
    }

    waitPromises.length = 0
    pushHandler({
      data: null,
      waitUntil: (p: Promise<unknown>) => waitPromises.push(p),
    })
    await Promise.all(waitPromises)
    expect(env.showNotification).toHaveBeenLastCalledWith("Campus Events", {
      body: "You have a new campus event update.",
      icon: "/pwa-192x192.png",
      badge: "/pwa-192x192.png",
      data: { url: "/student" },
    })
  })

  it("closes notification and focuses/navigates existing window or opens new window on click", async () => {
    const env = createSwEnvironment()
    await import("@/sw")

    const clickHandler = env.listeners.get("notificationclick")!
    const close = vi.fn()
    const focus = vi.fn().mockResolvedValue(undefined)
    const client = {
      url: "https://trackera.app/student",
      focus,
      navigate: vi.fn(),
    }
    client.navigate.mockResolvedValue(client)

    env.matchAll.mockResolvedValueOnce([client])

    const waitPromises: Promise<unknown>[] = []
    clickHandler({
      notification: {
        close,
        data: { url: "/student/my-events" },
      },
      waitUntil: (p: Promise<unknown>) => waitPromises.push(p),
    })
    await Promise.all(waitPromises)

    expect(close).toHaveBeenCalledTimes(1)
    expect(client.navigate).toHaveBeenCalledWith(
      "https://trackera.app/student/my-events"
    )
    expect(focus).toHaveBeenCalledTimes(1)
    expect(env.openWindow).not.toHaveBeenCalled()

    waitPromises.length = 0
    env.matchAll.mockResolvedValueOnce([])
    clickHandler({
      notification: {
        close,
        data: { url: "/student/my-events" },
      },
      waitUntil: (p: Promise<unknown>) => waitPromises.push(p),
    })
    await Promise.all(waitPromises)

    expect(env.openWindow).toHaveBeenCalledWith(
      "https://trackera.app/student/my-events"
    )
  })
})
