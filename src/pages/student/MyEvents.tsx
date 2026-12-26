import { useMemo, useState } from "react"
import {
  Calendar,
  CalendarPlus,
  CalendarX2,
  Loader2,
  MapPin,
  RotateCcw,
  UserRound,
  XCircle,
} from "lucide-react"
import { Link } from "react-router-dom"
import { toast } from "sonner"

import { EventDetailModal } from "@/components/student/EventDetailModal"
import {
  EventPoster,
  getCategoryBadgeClass,
} from "@/components/student/EventPoster"
import { useStudentEvents } from "@/components/student/StudentLayout"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { downloadEventIcs, parseEventDateTime } from "@/lib/ics"
import { cn } from "@/lib/utils"

/** Chronological list of the student's RSVPed events with Cancel RSVP and .ics export. */
export function MyEvents() {
  const {
    events,
    loading,
    error,
    pendingEventIds,
    reloadEvents,
    toggleEventRsvp,
  } = useStudentEvents()

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)

  const rsvpedEvents = useMemo(() => {
    return events
      .filter((event) => Boolean(event.is_rsvped))
      .sort((a, b) => {
        const aTime = parseEventDateTime(a.date, a.time).start.getTime()
        const bTime = parseEventDateTime(b.date, b.time).start.getTime()
        return aTime - bTime
      })
  }, [events])

  const selectedEvent = useMemo(
    () => events.find((event) => event.id === selectedEventId) ?? null,
    [events, selectedEventId]
  )

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            My Upcoming Events
          </h1>
          <p className="text-sm text-muted-foreground">
            Your confirmed campus RSVPs sorted chronologically with one-tap
            calendar export.
          </p>
        </div>

        <Badge variant="secondary" className="h-7 px-3 text-xs font-semibold">
          {rsvpedEvents.length} {rsvpedEvents.length === 1 ? "event" : "events"}{" "}
          saved
        </Badge>
      </section>

      {loading && events.length === 0 ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-32 animate-pulse rounded-2xl border border-border/70 bg-card"
            />
          ))}
        </div>
      ) : error && events.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <p className="text-base font-semibold text-foreground">
            Unable to load your schedule
          </p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">{error}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void reloadEvents()}
            className="mt-4 gap-1.5"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>Try again</span>
          </Button>
        </section>
      ) : rsvpedEvents.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <CalendarX2 className="size-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-semibold text-foreground">
            No RSVPed events yet
          </h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Tap RSVP on any campus event to reserve your spot and export it to
            your personal calendar.
          </p>
          <Button asChild className="mt-4">
            <Link to="/student">Discover events</Link>
          </Button>
        </section>
      ) : (
        <div className="space-y-4">
          {rsvpedEvents.map((event) => {
            const isPending = Boolean(pendingEventIds[event.id])
            return (
              <Card
                key={event.id}
                className="overflow-hidden rounded-2xl border-border/70 bg-card p-0 shadow-sm"
              >
                <div className="flex flex-col sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setSelectedEventId(event.id)}
                    aria-label={`View details for ${event.title}`}
                    className="group flex flex-1 flex-col text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset sm:flex-row"
                  >
                    <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden sm:aspect-auto sm:w-48">
                      <EventPoster
                        title={event.title}
                        category={event.category}
                        posterUrl={event.poster_url}
                        compact
                        className="h-full w-full"
                        imgClassName="transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>

                    <div className="flex flex-1 flex-col gap-2 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="outline"
                          className={cn(
                            "border font-semibold",
                            getCategoryBadgeClass(event.category)
                          )}
                        >
                          {event.category}
                        </Badge>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                          <Calendar
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            {event.date} · {event.time}
                          </span>
                        </span>
                      </div>

                      <h3 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
                        {event.title}
                      </h3>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{event.location}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <UserRound
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{event.organizer_name}</span>
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/60 bg-muted/20 px-4 py-3 sm:w-56 sm:flex-col sm:items-stretch sm:justify-center sm:border-t-0 sm:border-l">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        downloadEventIcs(event)
                        toast.success(
                          `Added ${event.title} (.ics) to downloads`
                        )
                      }}
                      className="min-h-10 gap-1.5"
                    >
                      <CalendarPlus className="size-4" aria-hidden="true" />
                      <span>Add to Calendar (.ics)</span>
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isPending}
                      onClick={() => {
                        void toggleEventRsvp(event)
                      }}
                      className="min-h-10 gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      {isPending ? (
                        <Loader2
                          className="size-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <XCircle className="size-4" aria-hidden="true" />
                      )}
                      <span>Cancel RSVP</span>
                    </Button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <EventDetailModal
        event={selectedEvent}
        open={selectedEvent !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedEventId(null)
          }
        }}
        onToggleRsvp={(target) => {
          void toggleEventRsvp(target)
        }}
        isPending={
          selectedEvent ? Boolean(pendingEventIds[selectedEvent.id]) : false
        }
      />
    </div>
  )
}
