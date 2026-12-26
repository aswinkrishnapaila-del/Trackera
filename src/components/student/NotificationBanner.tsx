import { useState } from "react"
import { BellRing, Loader2, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { usePushNotifications } from "@/hooks/usePushNotifications"

const BANNER_DISMISSED_KEY = "trackera_push_banner_dismissed"

function readInitialDismissed(): boolean {
  try {
    return sessionStorage.getItem(BANNER_DISMISSED_KEY) === "1"
  } catch {
    return false
  }
}

/** Dismissible opt-in banner prompting students to enable Web Push event alerts. */
export function NotificationBanner() {
  const { isSupported, permission, isSubscribed, isLoading, subscribeToPush } =
    usePushNotifications()
  const [dismissed, setDismissed] = useState(readInitialDismissed)

  if (!isSupported || isSubscribed || permission === "denied" || dismissed) {
    return null
  }

  function handleDismiss() {
    setDismissed(true)
    try {
      sessionStorage.setItem(BANNER_DISMISSED_KEY, "1")
    } catch {
      // Ignore storage failures in restricted browsing contexts.
    }
  }

  return (
    <div
      role="region"
      aria-label="Event alert notifications"
      className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card px-4 py-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <BellRing className="size-4" aria-hidden="true" />
        </span>
        <div className="space-y-0.5">
          <p className="text-sm font-semibold text-foreground">
            Never miss schedule or venue changes
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Enable browser notifications for instant event updates and RSVP
            reminders.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-1.5 sm:shrink-0">
        <Button
          type="button"
          size="sm"
          disabled={isLoading}
          onClick={() => void subscribeToPush()}
          className="h-9 gap-1.5 px-3.5"
        >
          {isLoading ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <BellRing className="size-3.5" aria-hidden="true" />
          )}
          <span>Enable Event Alerts</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Dismiss alert banner"
          onClick={handleDismiss}
          className="size-9 text-muted-foreground hover:text-foreground"
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
