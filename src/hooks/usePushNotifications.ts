import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { savePushSubscription } from "@/lib/api"

export type PushPermissionState = NotificationPermission | "unsupported"

export interface UsePushNotificationsResult {
  isSupported: boolean
  permission: PushPermissionState
  isSubscribed: boolean
  isLoading: boolean
  subscribeToPush: () => Promise<boolean>
  sendTestLocalNotification: () => Promise<boolean>
  syncState: () => void
}

const PUSH_SYNC_EVENT = "trackera:push-state-change"

interface PushSyncDetail {
  permission: PushPermissionState
  isSubscribed: boolean
}

function checkPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof Notification !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  )
}

function readPermission(): PushPermissionState {
  if (typeof Notification === "undefined") {
    return "unsupported"
  }
  return Notification.permission
}

function hasValidVapidKey(key: string | undefined): key is string {
  const trimmed = key?.trim()
  return Boolean(trimmed && !trimmed.startsWith("placeholder"))
}

/** Converts a base64url VAPID public key string into a Uint8Array backed by ArrayBuffer. */
export function urlBase64ToUint8Array(
  base64String: string
): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const rawData = window.atob(base64)
  const buffer = new ArrayBuffer(rawData.length)
  const outputArray = new Uint8Array(buffer)
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

function emitPushStateChange(detail: PushSyncDetail): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<PushSyncDetail>(PUSH_SYNC_EVENT, { detail })
    )
  }
}

/** Reusable hook managing Web Push permission, VAPID subscription, and mock test alerts. */
export function usePushNotifications(
  subjectId?: string
): UsePushNotificationsResult {
  const [permission, setPermission] =
    useState<PushPermissionState>(readPermission)
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const isSupported = checkPushSupported()

  const syncState = useCallback(() => {
    setPermission(readPermission())
  }, [])

  useEffect(() => {
    const handleSync = (event: Event) => {
      const custom = event as CustomEvent<PushSyncDetail>
      if (custom.detail) {
        setPermission(custom.detail.permission)
        setIsSubscribed(custom.detail.isSubscribed)
      }
    }

    window.addEventListener(PUSH_SYNC_EVENT, handleSync)
    return () => {
      window.removeEventListener(PUSH_SYNC_EVENT, handleSync)
    }
  }, [])

  useEffect(() => {
    if (
      typeof Notification === "undefined" ||
      Notification.permission !== "granted" ||
      !("serviceWorker" in navigator)
    ) {
      return
    }

    let cancelled = false
    void (async () => {
      try {
        const reg =
          typeof navigator.serviceWorker.getRegistration === "function"
            ? await navigator.serviceWorker.getRegistration()
            : await navigator.serviceWorker.ready
        const existing = await reg?.pushManager?.getSubscription?.()
        if (!cancelled && existing) {
          setIsSubscribed(true)
        }
      } catch {
        // Ignore transient service worker inspection failures.
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  const subscribeToPush = useCallback(async (): Promise<boolean> => {
    if (typeof Notification === "undefined") {
      const next: PushSyncDetail = {
        permission: "unsupported",
        isSubscribed: false,
      }
      setPermission(next.permission)
      setIsSubscribed(next.isSubscribed)
      emitPushStateChange(next)
      toast.info("Push alerts are not available in this browser.")
      return false
    }

    setIsLoading(true)
    let resolvedPermission: PushPermissionState = readPermission()
    try {
      const nextPermission = await Notification.requestPermission()
      resolvedPermission = nextPermission
      setPermission(nextPermission)

      if (nextPermission !== "granted") {
        const next: PushSyncDetail = {
          permission: nextPermission,
          isSubscribed: false,
        }
        setIsSubscribed(false)
        emitPushStateChange(next)
        toast.info(
          nextPermission === "denied"
            ? "Notifications were blocked. Update browser site settings to enable them."
            : "Notification permission was dismissed."
        )
        return false
      }

      const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY
      const isMock = import.meta.env.VITE_USE_MOCK === "true"
      const vapidConfigured = hasValidVapidKey(vapidKey)
      let subscriptionPayload: PushSubscriptionJSON | null = null

      if ("serviceWorker" in navigator) {
        const hasGetRegistration =
          typeof navigator.serviceWorker.getRegistration === "function"
        const shouldAwaitReady =
          !isMock || vapidConfigured || !hasGetRegistration
        const registration = shouldAwaitReady
          ? await navigator.serviceWorker.ready
          : await navigator.serviceWorker.getRegistration()

        if (registration?.pushManager) {
          const existing = await registration.pushManager.getSubscription()
          if (existing) {
            subscriptionPayload = existing.toJSON()
          } else if (vapidConfigured) {
            const created = await registration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(vapidKey),
            })
            subscriptionPayload = created.toJSON()
          }
        }
      }

      if (!subscriptionPayload && isMock) {
        subscriptionPayload = {
          endpoint: `https://mock.push.trackera.local/${subjectId ?? "student"}`,
        }
      }

      if (!subscriptionPayload) {
        const next: PushSyncDetail = {
          permission: nextPermission,
          isSubscribed: false,
        }
        setIsSubscribed(false)
        emitPushStateChange(next)
        toast.info(
          "Notification permission was granted, but a push subscription is unavailable in this environment."
        )
        return false
      }

      await savePushSubscription(subscriptionPayload)

      const next: PushSyncDetail = {
        permission: nextPermission,
        isSubscribed: true,
      }
      setIsSubscribed(true)
      emitPushStateChange(next)
      toast.success("Campus push alerts enabled.")
      return true
    } catch (err) {
      const next: PushSyncDetail = {
        permission: resolvedPermission,
        isSubscribed: false,
      }
      setPermission(next.permission)
      setIsSubscribed(false)
      emitPushStateChange(next)
      toast.error(
        err instanceof Error
          ? err.message
          : "Unable to enable push notifications."
      )
      return false
    } finally {
      setIsLoading(false)
    }
  }, [subjectId])

  const sendTestLocalNotification = useCallback(async (): Promise<boolean> => {
    if (import.meta.env.VITE_USE_MOCK !== "true") {
      return false
    }

    if (typeof Notification === "undefined") {
      toast.info("Push alerts are not available in this browser.")
      return false
    }

    let currentPermission = Notification.permission
    if (currentPermission === "default") {
      currentPermission = await Notification.requestPermission()
      setPermission(currentPermission)
    }

    if (currentPermission !== "granted") {
      toast.info("Allow notifications first to send a test alert.")
      return false
    }

    try {
      const title = "Campus Events Alert (Mock Test)"
      const options: NotificationOptions = {
        body: "Push notifications are active on this device. Venue updates will appear here.",
        icon: "/pwa-192x192.png",
        badge: "/pwa-192x192.png",
        data: { url: "/student" },
      }

      if ("serviceWorker" in navigator) {
        const hasGetRegistration =
          typeof navigator.serviceWorker.getRegistration === "function"
        const registration = hasGetRegistration
          ? ((await navigator.serviceWorker.getRegistration()) ??
            (navigator.serviceWorker.ready
              ? await navigator.serviceWorker.ready
              : undefined))
          : await navigator.serviceWorker.ready

        if (
          registration &&
          typeof registration.showNotification === "function"
        ) {
          await registration.showNotification(title, options)
          toast.success("Test notification dispatched.")
          return true
        }
      }

      new Notification(title, options)
      toast.success("Test notification dispatched.")
      return true
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not display test notification."
      )
      return false
    }
  }, [])

  return {
    isSupported,
    permission,
    isSubscribed,
    isLoading,
    subscribeToPush,
    sendTestLocalNotification,
    syncState,
  }
}
