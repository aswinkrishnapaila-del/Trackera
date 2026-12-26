import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  LayoutDashboard,
  Loader2,
  LogOut,
  Megaphone,
  Menu,
  PlusCircle,
  Sparkles,
  Users,
  X,
} from "lucide-react"
import {
  NavLink,
  Outlet,
  useNavigate,
  useOutletContext,
} from "react-router-dom"
import { toast } from "sonner"

import { BroadcastPushModal } from "@/components/admin/BroadcastPushModal"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/context/AuthContext"
import { getEvents } from "@/lib/api"
import { cn } from "@/lib/utils"
import type { CampusEvent } from "@/types"

/** Shared campus event catalog and mutation helpers exposed to admin routes. */
export interface AdminOutletContext {
  events: CampusEvent[]
  loading: boolean
  error: string | null
  reloadEvents: () => Promise<void>
  addOrReplaceEvent: (saved: CampusEvent) => void
  removeEvent: (id: string) => void
}

/** Hook for institution child routes to consume synchronized campus events. */
export function useAdminEvents(): AdminOutletContext {
  return useOutletContext<AdminOutletContext>()
}

function AdminNavItems({
  onOpenBroadcast,
  onNavigate,
}: {
  onOpenBroadcast: () => void
  onNavigate?: () => void
}) {
  return (
    <div className="space-y-1">
      <NavLink
        to="/admin"
        end
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            "flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            isActive
              ? "bg-primary/10 text-primary"
              : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
          )
        }
      >
        <LayoutDashboard className="size-4 shrink-0" aria-hidden="true" />
        <span>Dashboard</span>
      </NavLink>

      <NavLink
        to="/admin/create"
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            "flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            isActive
              ? "bg-primary/10 text-primary"
              : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
          )
        }
      >
        <PlusCircle className="size-4 shrink-0" aria-hidden="true" />
        <span>Create Event</span>
      </NavLink>

      <button
        type="button"
        onClick={() => {
          onNavigate?.()
          onOpenBroadcast()
        }}
        className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
      >
        <Megaphone className="size-4 shrink-0" aria-hidden="true" />
        <span>Broadcast Alert</span>
      </button>
    </div>
  )
}

/** Responsive desktop sidebar and mobile collapsible drawer layout for Institution Admins. */
export function AdminLayout() {
  const { profile, signOut, switchMockRole } = useAuth()
  const navigate = useNavigate()

  const [events, setEvents] = useState<CampusEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [broadcastOpen, setBroadcastOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const requestCounterRef = useRef(0)

  useEffect(() => {
    let cancelled = false
    const requestId = ++requestCounterRef.current

    void (async () => {
      try {
        const loaded = await getEvents()
        if (!cancelled && requestCounterRef.current === requestId) {
          setEvents(loaded)
          setError(null)
        }
      } catch (err) {
        if (!cancelled && requestCounterRef.current === requestId) {
          setError(
            err instanceof Error ? err.message : "Failed to load campus events."
          )
        }
      } finally {
        if (!cancelled && requestCounterRef.current === requestId) {
          setLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  const reloadEvents = useCallback(async () => {
    const requestId = ++requestCounterRef.current
    setLoading(true)
    setError(null)
    try {
      const loaded = await getEvents()
      if (requestCounterRef.current === requestId) {
        setEvents(loaded)
      }
    } catch (err) {
      if (requestCounterRef.current === requestId) {
        setError(
          err instanceof Error ? err.message : "Failed to load campus events."
        )
      }
    } finally {
      if (requestCounterRef.current === requestId) {
        setLoading(false)
      }
    }
  }, [])

  const addOrReplaceEvent = useCallback((saved: CampusEvent) => {
    // Invalidate any earlier pending catalog fetch so it cannot overwrite this mutation.
    requestCounterRef.current += 1
    setLoading(false)
    setEvents((prev) => {
      const exists = prev.some((item) => item.id === saved.id)
      if (!exists) {
        return [saved, ...prev]
      }
      return prev.map((item) => (item.id === saved.id ? saved : item))
    })
  }, [])

  const removeEvent = useCallback((id: string) => {
    requestCounterRef.current += 1
    setLoading(false)
    setEvents((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const handleSignOut = useCallback(async () => {
    setSigningOut(true)
    try {
      await signOut()
      setMobileMenuOpen(false)
      navigate("/login", { replace: true })
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to sign out. Try again."
      )
    } finally {
      setSigningOut(false)
    }
  }, [navigate, signOut])

  const handleSwitchToStudent = useCallback(() => {
    switchMockRole("student")
    setMobileMenuOpen(false)
    navigate("/student", { replace: true })
  }, [navigate, switchMockRole])

  const outletContext = useMemo<AdminOutletContext>(
    () => ({
      events,
      loading,
      error,
      reloadEvents,
      addOrReplaceEvent,
      removeEvent,
    }),
    [events, loading, error, reloadEvents, addOrReplaceEvent, removeEvent]
  )

  const orgName =
    profile?.institution_name || profile?.full_name || "Campus Administration"

  return (
    <div className="min-h-screen bg-muted/20 text-foreground md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border/80 bg-background md:sticky md:top-0 md:flex md:h-screen">
        <div className="flex h-16 items-center justify-between border-b border-border/60 px-5">
          <NavLink
            to="/admin"
            end
            className="flex items-center gap-2.5 text-base font-bold tracking-tight"
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <Sparkles className="size-4" aria-hidden="true" />
            </span>
            <span>Trackera</span>
          </NavLink>
          <Badge variant="outline" className="text-[11px] font-medium">
            Admin
          </Badge>
        </div>

        <div className="border-b border-border/60 px-5 py-3.5">
          <p className="truncate text-xs font-medium text-foreground">
            {orgName}
          </p>
          {profile?.email ? (
            <p className="truncate text-[11px] text-muted-foreground">
              {profile.email}
            </p>
          ) : null}
        </div>

        <nav
          aria-label="Institution admin navigation"
          className="flex-1 overflow-y-auto px-3 py-4"
        >
          <AdminNavItems onOpenBroadcast={() => setBroadcastOpen(true)} />
        </nav>

        <div className="mt-auto space-y-1.5 border-t border-border/60 p-3">
          {import.meta.env.VITE_USE_MOCK === "true" ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleSwitchToStudent}
              className="w-full justify-start gap-2.5 text-xs text-muted-foreground"
            >
              <Users className="size-4 shrink-0" aria-hidden="true" />
              <span>Student Demo View</span>
            </Button>
          ) : null}

          <Button
            type="button"
            variant="ghost"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="w-full justify-start gap-2.5 text-muted-foreground hover:text-destructive"
          >
            {signingOut ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="size-4 shrink-0" aria-hidden="true" />
            )}
            <span>Sign Out</span>
          </Button>
        </div>
      </aside>

      {/* Mobile Header & Collapsible Drawer */}
      <div className="sticky top-0 z-40 md:hidden">
        <header className="flex items-center justify-between border-b border-border/80 bg-background/95 px-4 py-3 backdrop-blur-md">
          <NavLink
            to="/admin"
            end
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2 text-base font-bold tracking-tight"
          >
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Sparkles className="size-3.5" aria-hidden="true" />
            </span>
            <span>Trackera</span>
            <Badge variant="outline" className="text-[11px] font-medium">
              Admin
            </Badge>
          </NavLink>

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Toggle admin navigation"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <X className="size-4" aria-hidden="true" />
            ) : (
              <Menu className="size-4" aria-hidden="true" />
            )}
          </Button>
        </header>

        {mobileMenuOpen ? (
          <nav
            data-testid="admin-mobile-drawer"
            aria-label="Mobile admin navigation"
            className="border-b border-border/80 bg-background px-4 py-3 shadow-sm"
          >
            <div className="mb-3 border-b border-border/60 pb-2.5">
              <p className="truncate text-xs font-medium text-foreground">
                {orgName}
              </p>
            </div>

            <AdminNavItems
              onOpenBroadcast={() => setBroadcastOpen(true)}
              onNavigate={() => setMobileMenuOpen(false)}
            />

            <div className="mt-3 space-y-1 border-t border-border/60 pt-2.5">
              {import.meta.env.VITE_USE_MOCK === "true" ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleSwitchToStudent}
                  className="w-full justify-start gap-2.5 text-xs text-muted-foreground"
                >
                  <Users className="size-4 shrink-0" aria-hidden="true" />
                  <span>Student Demo View</span>
                </Button>
              ) : null}

              <Button
                type="button"
                variant="ghost"
                disabled={signingOut}
                onClick={() => void handleSignOut()}
                className="w-full justify-start gap-2.5 text-muted-foreground hover:text-destructive"
              >
                {signingOut ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut className="size-4 shrink-0" aria-hidden="true" />
                )}
                <span>Sign Out</span>
              </Button>
            </div>
          </nav>
        ) : null}
      </div>

      {/* Main Content */}
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-5xl">
          <Outlet context={outletContext} />
        </div>
      </main>

      <BroadcastPushModal
        event={null}
        open={broadcastOpen}
        onOpenChange={setBroadcastOpen}
      />
    </div>
  )
}
