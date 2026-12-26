import { useMemo, useState } from "react"
import { CalendarSearch, RotateCcw, Search, Sparkles, X } from "lucide-react"

import { EventCard } from "@/components/student/EventCard"
import { EventDetailModal } from "@/components/student/EventDetailModal"
import { NotificationBanner } from "@/components/student/NotificationBanner"
import { useStudentEvents } from "@/components/student/StudentLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { CampusEvent, EventCategory } from "@/types"

type CategoryFilter = "All" | EventCategory

const CATEGORY_FILTERS: readonly CategoryFilter[] = [
  "All",
  "Tech",
  "Cultural",
  "Sports",
  "Workshop",
  "Seminar",
]

function EventCardSkeleton() {
  return (
    <div
      data-testid="event-card-skeleton"
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm"
    >
      <div className="aspect-[16/10] w-full animate-pulse bg-muted" />
      <div className="space-y-3 p-4">
        <div className="h-3.5 w-32 animate-pulse rounded bg-muted" />
        <div className="h-5 w-4/5 animate-pulse rounded bg-muted" />
        <div className="space-y-1.5 pt-1">
          <div className="h-3 w-3/5 animate-pulse rounded bg-muted" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
          <div className="h-3.5 w-20 animate-pulse rounded bg-muted" />
          <div className="h-9 w-24 animate-pulse rounded-lg bg-muted" />
        </div>
      </div>
    </div>
  )
}

/** Student event discovery feed with real-time search, category filters, skeletons, and detail modal. */
export function StudentFeed() {
  const {
    events,
    loading,
    error,
    pendingEventIds,
    reloadEvents,
    toggleEventRsvp,
  } = useStudentEvents()

  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>("All")
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)

  const filteredEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return events.filter((event) => {
      const matchesCategory =
        selectedCategory === "All" || event.category === selectedCategory
      if (!matchesCategory) {
        return false
      }
      if (!query) {
        return true
      }
      return (
        event.title.toLowerCase().includes(query) ||
        event.organizer_name.toLowerCase().includes(query) ||
        event.location.toLowerCase().includes(query)
      )
    })
  }, [events, searchQuery, selectedCategory])

  const selectedEvent = useMemo(
    () => events.find((event) => event.id === selectedEventId) ?? null,
    [events, selectedEventId]
  )

  const hasActiveFilters =
    searchQuery.trim().length > 0 || selectedCategory !== "All"

  function handleClearFilters() {
    setSearchQuery("")
    setSelectedCategory("All")
  }

  function handleSelectEvent(event: CampusEvent) {
    setSelectedEventId(event.id)
  }

  return (
    <div className="space-y-6">
      <NotificationBanner />

      <section className="space-y-4">
        <div className="flex flex-col gap-1">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-2.5 py-0.5 text-xs font-medium text-primary">
            <Sparkles className="size-3" aria-hidden="true" />
            <span>Campus Feed</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Discover Campus Events
          </h1>
          <p className="text-sm text-muted-foreground">
            Explore upcoming workshops, hackathons, cultural nights, and
            seminars across campus.
          </p>
        </div>

        <div className="space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search events, organizers, or locations..."
              aria-label="Search campus events"
              className="h-11 rounded-xl bg-background pr-11 pl-10 text-sm shadow-xs [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
            />
            {searchQuery.length > 0 ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-1.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div
            role="group"
            aria-label="Filter events by category"
            className="-mx-1 flex [scrollbar-width:none] items-center gap-2 overflow-x-auto px-1 pb-1 [&::-webkit-scrollbar]:hidden"
          >
            {CATEGORY_FILTERS.map((category) => {
              const isSelected = selectedCategory === category
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedCategory(category)}
                  className={cn(
                    "min-h-9 shrink-0 rounded-full border px-4 py-1.5 text-xs font-medium transition-all sm:text-sm",
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-border/80 bg-background text-muted-foreground hover:border-foreground/20 hover:bg-muted/60 hover:text-foreground"
                  )}
                >
                  {category}
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {loading && events.length === 0 ? (
        <section
          aria-label="Loading campus events"
          className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {Array.from({ length: 6 }).map((_, index) => (
            <EventCardSkeleton key={index} />
          ))}
        </section>
      ) : error && events.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <p className="text-base font-semibold text-foreground">
            Unable to load campus events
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
      ) : filteredEvents.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <CalendarSearch className="size-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-semibold text-foreground">
            {hasActiveFilters ? "No matching events" : "No campus events yet"}
          </h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {hasActiveFilters
              ? "Try a different keyword, organizer, or category filter to discover more activities."
              : "Check back soon — student clubs and organizers will publish upcoming sessions here."}
          </p>
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleClearFilters}
              className="mt-4"
            >
              Clear filters
            </Button>
          ) : null}
        </section>
      ) : (
        <section aria-label="Campus events list" className="space-y-3">
          <p className="text-xs font-medium text-muted-foreground">
            Showing {filteredEvents.length}{" "}
            {filteredEvents.length === 1 ? "event" : "events"}
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onSelect={handleSelectEvent}
                onToggleRsvp={(target) => {
                  void toggleEventRsvp(target)
                }}
                isPending={Boolean(pendingEventIds[event.id])}
              />
            ))}
          </div>
        </section>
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
