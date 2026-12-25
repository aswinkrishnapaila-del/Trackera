import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Bell,
  BellOff,
  BellRing,
  Building2,
  CalendarCheck,
  Compass,
  GraduationCap,
  Loader2,
  LogOut,
  Mail,
  Sparkles,
  UserRound,
} from "lucide-react"
import {
  NavLink,
  Outlet,
  useNavigate,
  useOutletContext,
} from "react-router-dom"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useAuth } from "@/context/AuthContext"
import { getEvents, savePushSubscription, toggleRsvp } from "@/lib/api"
import { cn } from "@/lib/utils"
import type { CampusEvent } from "@/types"

type NotificationPermissionState =
  "unsupported" | "default" | "granted" | "denied"

type PushAlertState =
  "unsupported" | "default" | "setup_needed" | "enabled" | "denied"

/** Shared campus events and optimistic RSVP actions provided by StudentLayout. */
export interface StudentOutletContext {
  events: CampusEvent[]
  loading: boolean
  error: string | null
  pendingEventIds: Record<string, boolean>
  reloadEvents: () => Promise<void>
  toggleEventRsvp: (event: CampusEvent) => Promise<void>
}

/** Hook for student child routes to access synchronized campus events and RSVP actions. */
export function useStudentEvents(): StudentOutletContext {
  return useOutletContext<StudentOutletContext>()
}

function getInitialPushPermission(): NotificationPermissionState {
  if (typeof Notification === "undefined") {
    return "unsupported"
  }
  return Notification.permission
}

function getPushStatusCopy(state: PushAlertState): {
  label: string
  description: string
  badgeClass: string
} {
  switch (state) {
    case "enabled":
      return {
        label: "Enabled",
        description:
          "You will receive reminders and venue updates for campus events.",
        badgeClass:
          "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      }
    case "setup_needed":
      return {
        label: "Setup Needed",
        description:
          "Permission was granted, but your device push subscription is incomplete. Retry setup to save your alert subscription.",
        badgeClass:
          "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
      }
    case "denied":
      return {
        label: "Blocked",
        description:
          "Notifications are blocked in browser settings. Allow alerts there to receive updates.",
        badgeClass:
          "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
      }
    case "unsupported":
      return {
        label: "Unavailable",
        description:
          "Push notifications are not supported in this browser session.",
        badgeClass: "border-border bg-muted text-muted-foreground",
      }
    default:
      return {
        label: "Off",
        description:
          "Enable push alerts to get schedule changes and RSVP reminders.",
        badgeClass:
          "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
      }
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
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

/** Responsive mobile-first PWA shell for the Student Portal (`/student/*`). */
export function StudentLayout() {
  const { profile, signOut, switchMockRole } = useAuth()
  const navigate = useNavigate()

  const [events, setEvents] = useState<CampusEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pendingEventIds, setPendingEventIds] = useState<
    Record<string, boolean>
  >({})
  const [profileDialogOpen, setProfileDialogOpen] = useState(false)
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionState>(getInitialPushPermission)
  const [pushSubscribed, setPushSubscribed] = useState(false)
  const [subscribingPush, setSubscribingPush] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  const pendingEventIdsRef = useRef<Set<string>>(new Set())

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
        const registration = await navigator.serviceWorker.getRegistration()
        const existing = await registration?.pushManager?.getSubscription()
        if (!cancelled && existing) {
          setPushSubscribed(true)
        }
      } catch {
        // Ignore service worker lookup errors; user can re-attempt setup cleanly.
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    void (async () => {
      try {
        const loaded = await getEvents()
        if (!cancelled) {
          setEvents(loaded)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load campus events."
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  const reloadEvents = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const loaded = await getEvents()
      setEvents(loaded)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load campus events."
      )
    } finally {
      setLoading(false)
    }
  }, [])

  const toggleEventRsvp = useCallback(async (event: CampusEvent) => {
    if (pendingEventIdsRef.current.has(event.id)) {
      return
    }

    const currentlyRsvped = Boolean(event.is_rsvped)
    if (
      !currentlyRsvped &&
      event.max_capacity !== undefined &&
      event.rsvp_count >= event.max_capacity
    ) {
      toast.error("This event is already at full capacity.")
      return
    }

    const nextRsvped = !currentlyRsvped
    const optimisticCount = nextRsvped
      ? event.rsvp_count + 1
      : Math.max(0, event.rsvp_count - 1)

    pendingEventIdsRef.current.add(event.id)
    setPendingEventIds((prev) => ({ ...prev, [event.id]: true }))
    setEvents((prev) =>
      prev.map((item) =>
        item.id === event.id
          ? { ...item, is_rsvped: nextRsvped, rsvp_count: optimisticCount }
          : item
      )
    )

    try {
      const response = await toggleRsvp(event.id, currentlyRsvped)
      const confirmedRsvped = response?.is_rsvped ?? nextRsvped
      const confirmedCount = response?.rsvp_count ?? optimisticCount

      setEvents((prev) =>
        prev.map((item) =>
          item.id === event.id
            ? {
                ...item,
                is_rsvped: confirmedRsvped,
                rsvp_count: confirmedCount,
              }
            : item
        )
      )

      toast.success(
        confirmedRsvped
          ? `You're going to ${event.title}`
          : `Cancelled RSVP for ${event.title}`
      )
    } catch (err) {
      setEvents((prev) =>
        prev.map((item) =>
          item.id === event.id
            ? {
                ...item,
                is_rsvped: currentlyRsvped,
                rsvp_count: event.rsvp_count,
              }
            : item
        )
      )
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not update your RSVP. Please try again."
      )
    } finally {
      pendingEventIdsRef.current.delete(event.id)
      setPendingEventIds((prev) => {
        const next = { ...prev }
        delete next[event.id]
        return next
      })
    }
  }, [])

  const profileId = profile?.id

  const handleEnablePush = useCallback(async () => {
    if (typeof Notification === "undefined") {
      setNotificationPermission("unsupported")
      setPushSubscribed(false)
      toast.info("Push alerts are not available in this browser.")
      return
    }

    setSubscribingPush(true)
    try {
      const permission = await Notification.requestPermission()
      setNotificationPermission(permission)

      if (permission !== "granted") {
        setPushSubscribed(false)
        toast.info(
          permission === "denied"
            ? "Notifications were blocked. Update browser site settings to enable them."
            : "Notification permission was dismissed."
        )
        return
      }

      let subscriptionPayload: PushSubscriptionJSON | null = null
      if ("serviceWorker" in navigator) {
        const registration = await navigator.serviceWorker.getRegistration()
        if (registration?.pushManager) {
          const existing = await registration.pushManager.getSubscription()
          if (existing) {
            subscriptionPayload = existing.toJSON()
          } else {
            const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY
            if (vapidKey && !vapidKey.startsWith("placeholder")) {
              const created = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(vapidKey),
              })
              subscriptionPayload = created.toJSON()
            }
          }
        }
      }

      if (!subscriptionPayload && import.meta.env.VITE_USE_MOCK === "true") {
        subscriptionPayload = {
          endpoint: `https://mock.push.trackera.local/${profileId ?? "student"}`,
        }
      }

      if (!subscriptionPayload) {
        setPushSubscribed(false)
        toast.info(
          "Notification permission was granted, but a push subscription is unavailable in this environment."
        )
        return
      }

      await savePushSubscription(subscriptionPayload)
      setPushSubscribed(true)
      toast.success("Campus push alerts enabled.")
    } catch (err) {
      setPushSubscribed(false)
      toast.error(
        err instanceof Error
          ? err.message
          : "Unable to enable push notifications."
      )
    } finally {
      setSubscribingPush(false)
    }
  }, [profileId])

  const handleLogout = useCallback(async () => {
    setLoggingOut(true)
    try {
      await signOut()
      setProfileDialogOpen(false)
      navigate("/login", { replace: true })
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to sign out. Try again."
      )
    } finally {
      setLoggingOut(false)
    }
  }, [navigate, signOut])

  const handleSwitchToInstitution = useCallback(() => {
    switchMockRole("institution")
    setProfileDialogOpen(false)
    navigate("/admin", { replace: true })
  }, [navigate, switchMockRole])

  const rsvpedCount = useMemo(
    () => events.filter((event) => event.is_rsvped).length,
    [events]
  )

  const pushState: PushAlertState =
    notificationPermission === "unsupported"
      ? "unsupported"
      : notificationPermission === "denied"
        ? "denied"
        : notificationPermission === "granted"
          ? pushSubscribed
            ? "enabled"
            : "setup_needed"
          : "default"

  const pushCopy = getPushStatusCopy(pushState)

  const handleProfileDialogOpenChange = useCallback((open: boolean) => {
    if (open) {
      setNotificationPermission(getInitialPushPermission())
    }
    setProfileDialogOpen(open)
  }, [])

  const outletContext = useMemo<StudentOutletContext>(
    () => ({
      events,
      loading,
      error,
      pendingEventIds,
      reloadEvents,
      toggleEventRsvp,
    }),
    [events, loading, error, pendingEventIds, reloadEvents, toggleEventRsvp]
  )

  return (
    <div className="min-h-screen bg-muted/25 text-foreground">
      {/* Desktop Sticky Top Navbar */}
      <header className="sticky top-0 z-40 hidden border-b border-border/80 bg-background/90 backdrop-blur-md md:block">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
          <div className="flex items-center gap-6">
            <NavLink
              to="/student"
              end
              className="flex items-center gap-2.5 text-base font-bold tracking-tight"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
                <Sparkles className="size-4" aria-hidden="true" />
              </span>
              <span>Trackera</span>
            </NavLink>

            <nav
              aria-label="Primary student navigation"
              className="flex items-center gap-1"
            >
              <NavLink
                to="/student"
                end
                className={({ isActive }) =>
                  cn(
                    "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )
                }
              >
                <Compass className="size-4" aria-hidden="true" />
                <span>Discover</span>
              </NavLink>

              <NavLink
                to="/student/my-events"
                className={({ isActive }) =>
                  cn(
                    "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )
                }
              >
                <CalendarCheck className="size-4" aria-hidden="true" />
                <span>My Events</span>
                {rsvpedCount > 0 ? (
                  <Badge
                    variant="secondary"
                    className="ml-0.5 h-5 px-1.5 text-xs"
                  >
                    {rsvpedCount}
                  </Badge>
                ) : null}
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Notifications and profile"
              title={`Notifications: ${pushCopy.label}`}
              onClick={() => handleProfileDialogOpenChange(true)}
              className="relative"
            >
              {pushState === "enabled" ? (
                <BellRing
                  className="size-4 text-emerald-600"
                  aria-hidden="true"
                />
              ) : pushState === "denied" || pushState === "unsupported" ? (
                <BellOff
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              ) : (
                <Bell className="size-4" aria-hidden="true" />
              )}
              <span
                className={cn(
                  "absolute top-1.5 right-1.5 size-2 rounded-full",
                  pushState === "enabled"
                    ? "bg-emerald-500"
                    : pushState === "denied"
                      ? "bg-rose-500"
                      : pushState === "default" || pushState === "setup_needed"
                        ? "bg-amber-500"
                        : "bg-muted-foreground/40"
                )}
              />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void handleLogout()}
              disabled={loggingOut}
              className="gap-1.5"
            >
              {loggingOut ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="size-4" aria-hidden="true" />
              )}
              <span>Logout</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Top Bar */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-border/80 bg-background/95 px-4 py-3 backdrop-blur-md md:hidden">
        <NavLink
          to="/student"
          end
          className="flex items-center gap-2 text-base font-bold tracking-tight"
        >
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="size-3.5" aria-hidden="true" />
          </span>
          <span>Trackera</span>
        </NavLink>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs font-medium">
            {rsvpedCount} going
          </Badge>
          <Badge
            variant="outline"
            className={cn("text-xs", pushCopy.badgeClass)}
          >
            Alerts: {pushCopy.label}
          </Badge>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-24 sm:px-6 md:pt-8 md:pb-12">
        <Outlet context={outletContext} />
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile student navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-background/95 px-2 pt-1.5 pb-[calc(env(safe-area-inset-bottom)+0.375rem)] backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-1">
          <NavLink
            to="/student"
            end
            className={({ isActive }) =>
              cn(
                "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-medium transition-colors",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )
            }
          >
            <Compass className="size-4" aria-hidden="true" />
            <span>Discover</span>
          </NavLink>

          <NavLink
            to="/student/my-events"
            className={({ isActive }) =>
              cn(
                "relative flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-medium transition-colors",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )
            }
          >
            <CalendarCheck className="size-4" aria-hidden="true" />
            <span>My Events</span>
          </NavLink>

          <button
            type="button"
            onClick={() => handleProfileDialogOpenChange(true)}
            className="flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <UserRound className="size-4" aria-hidden="true" />
            <span>Profile/Alerts</span>
          </button>
        </div>
      </nav>

      {/* Shared Profile & Push Alerts Dialog */}
      <Dialog
        open={profileDialogOpen}
        onOpenChange={handleProfileDialogOpenChange}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Student Profile & Alerts</DialogTitle>
            <DialogDescription>
              Manage your campus notification preferences and account session.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {profile?.full_name ?? "Student Account"}
                  </p>
                  {profile?.email ? (
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>{profile.email}</span>
                    </p>
                  ) : null}
                </div>
                <Badge variant="secondary" className="capitalize">
                  {profile?.role ?? "student"}
                </Badge>
              </div>

              {(profile?.department || profile?.institution_name) && (
                <div className="mt-3 space-y-1 border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
                  {profile.department ? (
                    <p className="flex items-center gap-1.5">
                      <GraduationCap
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{profile.department}</span>
                    </p>
                  ) : null}
                  {profile.institution_name ? (
                    <p className="flex items-center gap-1.5">
                      <Building2
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{profile.institution_name}</span>
                    </p>
                  ) : null}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-border/80 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">
                  Push Notifications
                </p>
                <Badge variant="outline" className={pushCopy.badgeClass}>
                  {pushCopy.label}
                </Badge>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {pushCopy.description}
              </p>
              {pushState === "default" || pushState === "setup_needed" ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleEnablePush()}
                  disabled={subscribingPush}
                  className="mt-3 w-full gap-1.5"
                >
                  {subscribingPush ? (
                    <Loader2
                      className="size-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <BellRing className="size-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {pushState === "setup_needed"
                      ? "Retry Push Setup"
                      : "Enable Push Alerts"}
                  </span>
                </Button>
              ) : null}
            </div>
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
            {import.meta.env.VITE_USE_MOCK === "true" ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleSwitchToInstitution}
              >
                Switch to Institution Demo
              </Button>
            ) : (
              <span />
            )}

            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleLogout()}
              disabled={loggingOut}
              className="gap-1.5"
            >
              {loggingOut ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="size-4" aria-hidden="true" />
              )}
              <span>Logout</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
