import { clientsClaim } from "workbox-core"
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from "workbox-precaching"
import { NavigationRoute, registerRoute } from "workbox-routing"

declare let self: ServiceWorkerGlobalScope

const DEFAULT_TITLE = "Campus Events"
const DEFAULT_BODY = "You have a new campus event update."
const DEFAULT_URL = "/student"
const DEFAULT_ICON = "/pwa-192x192.png"

interface ParsedPushPayload {
  title: string
  body: string
  url: string
  icon: string
}

function sanitizeTargetUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== "string") {
    return DEFAULT_URL
  }

  const trimmed = rawUrl.trim()
  if (!trimmed) {
    return DEFAULT_URL
  }

  try {
    const parsed = new URL(trimmed, self.location.origin)
    if (parsed.origin === self.location.origin) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`
    }
  } catch {
    return DEFAULT_URL
  }

  return DEFAULT_URL
}

function sanitizeIconUrl(rawIcon: unknown): string {
  if (typeof rawIcon !== "string") {
    return DEFAULT_ICON
  }

  const trimmed = rawIcon.trim()
  if (!trimmed) {
    return DEFAULT_ICON
  }

  try {
    const parsed = new URL(trimmed, self.location.origin)
    if (parsed.origin === self.location.origin) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`
    }
    if (/^https:\/\//i.test(trimmed) && parsed.protocol === "https:") {
      return parsed.href
    }
  } catch {
    return DEFAULT_ICON
  }

  return DEFAULT_ICON
}

function isSameOriginUrl(url: string): boolean {
  try {
    return new URL(url).origin === self.location.origin
  } catch {
    return false
  }
}

function parsePushPayload(data: PushMessageData | null): ParsedPushPayload {
  if (!data) {
    return {
      title: DEFAULT_TITLE,
      body: DEFAULT_BODY,
      url: DEFAULT_URL,
      icon: DEFAULT_ICON,
    }
  }

  try {
    const parsed: unknown = data.json()
    if (parsed && typeof parsed === "object") {
      const record = parsed as Record<string, unknown>
      const title =
        typeof record.title === "string" && record.title.trim()
          ? record.title.trim()
          : DEFAULT_TITLE
      const body =
        typeof record.body === "string" && record.body.trim()
          ? record.body.trim()
          : DEFAULT_BODY
      return {
        title,
        body,
        url: sanitizeTargetUrl(record.url),
        icon: sanitizeIconUrl(record.icon),
      }
    }
  } catch {
    // Fall back to plain-text body when payload is not valid JSON.
  }

  try {
    const text = data.text().trim()
    return {
      title: DEFAULT_TITLE,
      body: text || DEFAULT_BODY,
      url: DEFAULT_URL,
      icon: DEFAULT_ICON,
    }
  } catch {
    return {
      title: DEFAULT_TITLE,
      body: DEFAULT_BODY,
      url: DEFAULT_URL,
      icon: DEFAULT_ICON,
    }
  }
}

void self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

registerRoute(
  new NavigationRoute(createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//],
    ...(import.meta.env.DEV ? { allowlist: [/^\/$/] } : {}),
  })
)

self.addEventListener("push", (event: PushEvent) => {
  const payload = parsePushPayload(event.data)

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon,
      badge: DEFAULT_ICON,
      data: { url: payload.url },
    })
  )
})

self.addEventListener("notificationclick", (event: NotificationEvent) => {
  event.notification.close()

  const rawData = event.notification.data as
    { url?: unknown } | null | undefined
  const safePath = sanitizeTargetUrl(rawData?.url)
  const targetHref = new URL(safePath, self.location.origin).href

  event.waitUntil(
    (async () => {
      const clientsList = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      })

      const exactMatch = clientsList.find((client) => client.url === targetHref)
      const sameOriginClient =
        exactMatch ?? clientsList.find((client) => isSameOriginUrl(client.url))

      if (sameOriginClient) {
        try {
          const targetClient =
            sameOriginClient.url !== targetHref &&
            "navigate" in sameOriginClient &&
            typeof sameOriginClient.navigate === "function"
              ? await sameOriginClient.navigate(targetHref)
              : sameOriginClient
          if (targetClient) {
            await targetClient.focus()
            return
          }
        } catch {
          // Fall through to openWindow if the existing client closed before focusing.
        }
      }

      if (typeof self.clients.openWindow === "function") {
        await self.clients.openWindow(targetHref)
      }
    })()
  )
})
