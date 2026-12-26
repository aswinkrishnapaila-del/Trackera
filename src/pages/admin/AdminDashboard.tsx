import { useEffect, useMemo, useState } from "react"
import {
  CalendarDays,
  Clock,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react"
import { Link } from "react-router-dom"
import { toast } from "sonner"

import { useAdminEvents } from "@/components/admin/AdminLayout"
import { AttendeeRosterModal } from "@/components/admin/AttendeeRosterModal"
import { BroadcastPushModal } from "@/components/admin/BroadcastPushModal"
import { getCategoryBadgeClass } from "@/components/student/EventPoster"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { deleteEvent } from "@/lib/api"
import { parseEventDateTime } from "@/lib/ics"
import { cn } from "@/lib/utils"
import type { CampusEvent } from "@/types"

/** Minimalist Institution Admin dashboard displaying KPI cards and events CRUD table. */
export function AdminDashboard() {
  const { events, loading, error, reloadEvents, removeEvent } = useAdminEvents()

  const [referenceNowMs, setReferenceNowMs] = useState(() => Date.now())

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setReferenceNowMs(Date.now())
    }, 60_000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [])
  const [searchQuery, setSearchQuery] = useState("")
  const [attendeeTarget, setAttendeeTarget] = useState<CampusEvent | null>(null)
  const [broadcastTarget, setBroadcastTarget] = useState<CampusEvent | null>(
    null
  )
  const [deleteTarget, setDeleteTarget] = useState<CampusEvent | null>(null)
  const [deleting, setDeleting] = useState(false)

  const kpis = useMemo(() => {
    const totalEvents = events.length
    const totalRsvps = events.reduce((sum, event) => sum + event.rsvp_count, 0)
    const upcomingEvents = events.filter((event) => {
      return (
        parseEventDateTime(event.date, event.time).start.getTime() >=
        referenceNowMs
      )
    }).length

    return { totalEvents, totalRsvps, upcomingEvents }
  }, [events, referenceNowMs])

  const filteredEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) {
      return events
    }
    return events.filter(
      (event) =>
        event.title.toLowerCase().includes(query) ||
        event.category.toLowerCase().includes(query) ||
        event.location.toLowerCase().includes(query)
    )
  }, [events, searchQuery])

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) {
      return
    }

    setDeleting(true)
    try {
      await deleteEvent(deleteTarget.id)
      removeEvent(deleteTarget.id)
      toast.success(`Deleted "${deleteTarget.title}".`)
      setDeleteTarget(null)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete event."
      )
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Track campus engagement, inspect attendee rosters, and publish
            events.
          </p>
        </div>

        <Button asChild size="sm" className="w-fit gap-1.5">
          <Link to="/admin/create">
            <Plus className="size-4" aria-hidden="true" />
            <span>Create Event</span>
          </Link>
        </Button>
      </div>

      {/* KPI Summary Cards */}
      <section
        aria-label="Event summary metrics"
        className="grid gap-4 sm:grid-cols-3"
      >
        <Card
          data-testid="kpi-total-events"
          className="rounded-2xl border-border/70 py-4 shadow-xs"
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Events
            </CardTitle>
            <CalendarDays
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tracking-tight">
              {kpis.totalEvents}
            </p>
          </CardContent>
        </Card>

        <Card
          data-testid="kpi-total-rsvps"
          className="rounded-2xl border-border/70 py-4 shadow-xs"
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total RSVPs Across Events
            </CardTitle>
            <Users
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tracking-tight">
              {kpis.totalRsvps}
            </p>
          </CardContent>
        </Card>

        <Card
          data-testid="kpi-upcoming-events"
          className="rounded-2xl border-border/70 py-4 shadow-xs"
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Upcoming Events
            </CardTitle>
            <Clock
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tracking-tight">
              {kpis.upcomingEvents}
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Events Management Table */}
      <Card className="gap-0 overflow-hidden rounded-2xl border-border/70 p-0 shadow-xs">
        <div className="flex flex-col gap-3 border-b border-border/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Campus Events
            </h2>
            <p className="text-xs text-muted-foreground">
              Manage schedules, export attendee lists, and notify students.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter events..."
              aria-label="Filter managed events"
              className="h-9 pr-8 pl-8 text-xs [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear filter"
                className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        {loading && events.length === 0 ? (
          <div className="space-y-3 p-5" aria-label="Loading events table">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-12 animate-pulse rounded-lg bg-muted/60"
              />
            ))}
          </div>
        ) : error && events.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <p className="text-sm font-medium text-destructive">{error}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void reloadEvents()}
              className="mt-3 gap-1.5"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Try again</span>
            </Button>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <p className="text-sm font-medium text-foreground">
              {searchQuery.trim()
                ? "No events match your filter"
                : "No campus events created yet"}
            </p>
            {!searchQuery.trim() ? (
              <Button asChild size="sm" variant="outline" className="mt-3">
                <Link to="/admin/create">Create your first event</Link>
              </Button>
            ) : null}
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-muted/35">
              <TableRow>
                <TableHead className="pl-5">Event</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>RSVPs</TableHead>
                <TableHead className="pr-5 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEvents.map((event) => (
                <TableRow key={event.id}>
                  <TableCell className="max-w-xs pl-5">
                    <div className="truncate font-medium text-foreground">
                      {event.title}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {event.location}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    <div>{event.date}</div>
                    <div>{event.time}</div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={cn(
                        "border font-medium",
                        getCategoryBadgeClass(event.category)
                      )}
                    >
                      {event.category}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium tabular-nums">
                    {event.max_capacity !== undefined
                      ? `${event.rsvp_count} / ${event.max_capacity}`
                      : event.rsvp_count}
                  </TableCell>
                  <TableCell className="pr-5 text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`View attendees for ${event.title}`}
                        title="View Attendees"
                        onClick={() => setAttendeeTarget(event)}
                        className="h-8 gap-1 px-2 text-xs"
                      >
                        <Users className="size-3.5" aria-hidden="true" />
                        <span className="hidden lg:inline">Attendees</span>
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Broadcast push for ${event.title}`}
                        title="Broadcast Push"
                        onClick={() => setBroadcastTarget(event)}
                        className="h-8 gap-1 px-2 text-xs"
                      >
                        <Megaphone className="size-3.5" aria-hidden="true" />
                        <span className="hidden lg:inline">Push</span>
                      </Button>

                      <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-1 px-2 text-xs"
                      >
                        <Link
                          to={`/admin/edit/${event.id}`}
                          aria-label={`Edit ${event.title}`}
                          title="Edit"
                        >
                          <Pencil className="size-3.5" aria-hidden="true" />
                          <span className="hidden lg:inline">Edit</span>
                        </Link>
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete ${event.title}`}
                        title="Delete"
                        onClick={() => setDeleteTarget(event)}
                        className="h-8 gap-1 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        <span className="hidden lg:inline">Delete</span>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <AttendeeRosterModal
        event={attendeeTarget}
        open={attendeeTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAttendeeTarget(null)
          }
        }}
      />

      <BroadcastPushModal
        event={broadcastTarget}
        open={broadcastTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setBroadcastTarget(null)
          }
        }}
      />

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteTarget(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Event?</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-medium text-foreground">
                {deleteTarget?.title}
              </span>
              ? Existing attendee registrations for this event will be removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
              className="gap-1.5"
            >
              {deleting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="size-4" aria-hidden="true" />
              )}
              <span>Delete Event</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
