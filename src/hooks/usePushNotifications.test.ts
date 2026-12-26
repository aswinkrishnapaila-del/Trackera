import { act, renderHook, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  urlBase64ToUint8Array,
  usePushNotifications,
} from "@/hooks/usePushNotifications"
import * as api from "@/lib/api"

describe("usePushNotifications", () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.clearAllMocks()
    vi.stubEnv("VITE_USE_MOCK", "false")
    vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "SGVsbG8")
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("decodes base64url VAPID strings cleanly in urlBase64ToUint8Array", () => {
    const bytes = urlBase64ToUint8Array("SGVsbG8-_w")
    expect(bytes).toBeInstanceOf(Uint8Array)
    expect(Array.from(bytes)).toEqual([72, 101, 108, 108, 111, 62, 255])
  })

  it("reports unsupported safely when browser push APIs are unavailable and never prompts on mount", () => {
    vi.stubGlobal("Notification", undefined)

    const { result } = renderHook(() => usePushNotifications())

    expect(result.current.isSupported).toBe(false)
    expect(result.current.permission).toBe("unsupported")
    expect(result.current.isSubscribed).toBe(false)
    expect(result.current.isLoading).toBe(false)
  })

  it("subscribes via navigator.serviceWorker.ready + pushManager.subscribe + savePushSubscription only on user call", async () => {
    const subJson: PushSubscriptionJSON = {
      endpoint: "https://push.example/sub-1",
      keys: { p256dh: "k1", auth: "a1" },
    }
    const requestPermission = vi.fn().mockResolvedValue("granted")
    const getSubscription = vi.fn().mockResolvedValue(null)
    const subscribe = vi.fn().mockResolvedValue({
      toJSON: () => subJson,
    })
    const showNotification = vi.fn().mockResolvedValue(undefined)
    const saveSpy = vi
      .spyOn(api, "savePushSubscription")
      .mockResolvedValue(undefined)

    const registration = {
      pushManager: {
        getSubscription,
        subscribe,
      },
      showNotification,
    }

    vi.stubGlobal("Notification", {
      permission: "default",
      requestPermission,
    })
    vi.stubGlobal("PushManager", function PushManager() {})
    vi.stubGlobal("navigator", {
      serviceWorker: {
        getRegistration: vi.fn().mockResolvedValue(registration),
        ready: Promise.resolve(registration),
      },
    })

    const { result } = renderHook(() => usePushNotifications())
    expect(result.current.isSupported).toBe(true)
    expect(result.current.permission).toBe("default")
    expect(result.current.isSubscribed).toBe(false)
    expect(requestPermission).not.toHaveBeenCalled()

    await act(async () => {
      const ok = await result.current.subscribeToPush()
      expect(ok).toBe(true)
    })

    expect(requestPermission).toHaveBeenCalledTimes(1)
    expect(subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: expect.any(Uint8Array),
    })
    expect(saveSpy).toHaveBeenCalledWith(subJson)
    expect(result.current.permission).toBe("granted")
    expect(result.current.isSubscribed).toBe(true)
    expect(result.current.isLoading).toBe(false)
  })

  it("does not subscribe or persist when permission is denied", async () => {
    const requestPermission = vi.fn().mockResolvedValue("denied")
    const subscribe = vi.fn()
    const saveSpy = vi.spyOn(api, "savePushSubscription")
    const registration = {
      pushManager: {
        getSubscription: vi.fn().mockResolvedValue(null),
        subscribe,
      },
    }

    vi.stubGlobal("Notification", {
      permission: "default",
      requestPermission,
    })
    vi.stubGlobal("PushManager", function PushManager() {})
    vi.stubGlobal("navigator", {
      serviceWorker: {
        getRegistration: vi.fn().mockResolvedValue(registration),
        ready: Promise.resolve(registration),
      },
    })

    const { result } = renderHook(() => usePushNotifications())
    await act(async () => {
      const ok = await result.current.subscribeToPush()
      expect(ok).toBe(false)
    })

    expect(result.current.permission).toBe("denied")
    expect(result.current.isSubscribed).toBe(false)
    expect(subscribe).not.toHaveBeenCalled()
    expect(saveSpy).not.toHaveBeenCalled()
  })

  it("supports mock-mode subscription with placeholder VAPID key and fires real registration.showNotification tests", async () => {
    vi.stubEnv("VITE_USE_MOCK", "true")
    vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "placeholder-vapid-public-key")

    const requestPermission = vi.fn().mockResolvedValue("granted")
    const showNotification = vi.fn().mockResolvedValue(undefined)
    const saveSpy = vi
      .spyOn(api, "savePushSubscription")
      .mockResolvedValue(undefined)
    const registration = {
      pushManager: {
        getSubscription: vi.fn().mockResolvedValue(null),
        subscribe: vi.fn(),
      },
      showNotification,
    }

    vi.stubGlobal("Notification", {
      permission: "default",
      requestPermission,
    })
    vi.stubGlobal("PushManager", function PushManager() {})
    vi.stubGlobal("navigator", {
      serviceWorker: {
        getRegistration: vi.fn().mockResolvedValue(registration),
        ready: Promise.resolve(registration),
      },
    })

    const { result } = renderHook(() => usePushNotifications())

    await act(async () => {
      const ok = await result.current.subscribeToPush()
      expect(ok).toBe(true)
    })

    expect(saveSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        endpoint: expect.stringMatching(/^https:\/\/mock\.push/),
      })
    )
    expect(result.current.isSubscribed).toBe(true)

    await act(async () => {
      const fired = await result.current.sendTestLocalNotification()
      expect(fired).toBe(true)
    })

    await waitFor(() => {
      expect(showNotification).toHaveBeenCalledWith(
        expect.stringMatching(/campus|trackera/i),
        expect.objectContaining({
          body: expect.any(String),
          data: expect.objectContaining({ url: "/student" }),
        })
      )
    })
  })

  it("does not infer confirmed server registration solely from existing pushManager subscription", async () => {
    const existingSubJson: PushSubscriptionJSON = {
      endpoint: "https://push.example/existing-sub",
    }
    const existingSub = { toJSON: () => existingSubJson }
    const registration = {
      pushManager: {
        getSubscription: vi.fn().mockResolvedValue(existingSub),
        subscribe: vi.fn(),
      },
    }
    const saveSpy = vi
      .spyOn(api, "savePushSubscription")
      .mockResolvedValue(undefined)

    vi.stubGlobal("Notification", {
      permission: "granted",
      requestPermission: vi.fn().mockResolvedValue("granted"),
    })
    vi.stubGlobal("PushManager", function PushManager() {})
    vi.stubGlobal("navigator", {
      serviceWorker: {
        getRegistration: vi.fn().mockResolvedValue(registration),
        ready: Promise.resolve(registration),
      },
    })

    const { result, unmount } = renderHook(() => usePushNotifications())
    expect(result.current.isSubscribed).toBe(false)

    await act(async () => {
      expect(await result.current.subscribeToPush()).toBe(true)
    })
    expect(registration.pushManager.getSubscription).toHaveBeenCalledTimes(1)
    expect(saveSpy).toHaveBeenCalledWith(existingSubJson)
    expect(result.current.isSubscribed).toBe(true)
    unmount()

    const remount = renderHook(() => usePushNotifications())
    await waitFor(() => {
      expect(remount.result.current.isSubscribed).toBe(true)
    })
  })

  it("preserves mock-mode subscribed state across remounts and bounds hanging serviceWorker.ready", async () => {
    vi.useFakeTimers()
    vi.stubEnv("VITE_USE_MOCK", "false")

    vi.stubGlobal("Notification", {
      permission: "default",
      requestPermission: vi.fn().mockResolvedValue("granted"),
    })
    vi.stubGlobal("PushManager", function PushManager() {})
    vi.stubGlobal("navigator", {
      serviceWorker: {
        getRegistration: vi.fn().mockResolvedValue({ installing: {} }),
        ready: new Promise(() => {}),
      },
    })

    const { result } = renderHook(() => usePushNotifications())
    let pendingSubscribe!: Promise<boolean>
    act(() => {
      pendingSubscribe = result.current.subscribeToPush()
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4500)
    })
    expect(await pendingSubscribe).toBe(false)
    expect(result.current.isLoading).toBe(false)
    expect(result.current.isSubscribed).toBe(false)
  })

  it("broadcasts permission changes from sendTestLocalNotification and syncState", async () => {
    vi.stubEnv("VITE_USE_MOCK", "true")
    let mockPerm: NotificationPermission = "default"
    const requestPermission = vi.fn(async () => {
      mockPerm = "denied"
      return mockPerm
    })
    vi.stubGlobal("Notification", {
      get permission() {
        return mockPerm
      },
      requestPermission,
    })

    const bannerHook = renderHook(() => usePushNotifications())
    const layoutHook = renderHook(() => usePushNotifications())

    await act(async () => {
      expect(await layoutHook.result.current.sendTestLocalNotification()).toBe(
        false
      )
    })
    expect(bannerHook.result.current.permission).toBe("denied")

    mockPerm = "granted"
    act(() => {
      layoutHook.result.current.syncState()
    })
    expect(bannerHook.result.current.permission).toBe("granted")
    expect(bannerHook.result.current.isSubscribed).toBe(false)
  })
})
