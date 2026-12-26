import {
  Calendar,
  Check,
  Loader2,
  MapPin,
  UserRound,
  Users,
} from "lucide-react"

import {
  EventPoster,
  getCategoryBadgeClass,
} from "@/components/student/EventPoster"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import type { CampusEvent } from "@/types"

interface EventCardProps {
  event: CampusEvent
  onSelect: (event: CampusEvent) => void
  onToggleRsvp: (event: CampusEvent) => void
  isPending?: boolean
}

/** Mobile-first event discovery card with poster fallback, metadata, and one-tap RSVP. */
export function EventCard({
  event,
  onSelect,
  onToggleRsvp,
  isPending = false,
}: EventCardProps) {
  const isRsvped = Boolean(event.is_rsvped)
  const isFull =
    !isRsvped &&
    event.max_capacity !== undefined &&
    event.rsvp_count >= event.max_capacity

  return (
    <Card className="group flex h-full flex-col overflow-hidden rounded-2xl border-border/70 bg-card p-0 shadow-sm transition-all hover:border-primary/30 hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(event)}
        aria-label={`View details for ${event.title}`}
        className="flex flex-1 flex-col text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden">
          <EventPoster
            title={event.title}
            category={event.category}
            posterUrl={event.poster_url}
            className="h-full w-full"
            imgClassName="transition-transform duration-300 group-hover:scale-105"
          />

          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            <span className="inline-flex rounded-full bg-background/90 shadow-xs backdrop-blur-md">
              <Badge
                variant="outline"
                className={cn(
                  "border font-semibold",
                  getCategoryBadgeClass(event.category)
                )}
              >
                {event.category}
              </Badge>
            </span>
          </div>

          {isRsvped ? (
            <Badge className="absolute top-3 right-3 bg-emerald-600 text-white shadow-sm">
              Going ✓
            </Badge>
          ) : isFull ? (
            <Badge
              variant="secondary"
              className="absolute top-3 right-3 bg-background/90 text-foreground backdrop-blur-md"
            >
              Full
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col gap-2 p-4 pb-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
            <span>
              {event.date} · {event.time}
            </span>
          </div>

          <h3 className="line-clamp-2 text-base leading-snug font-semibold tracking-tight text-foreground">
            {event.title}
          </h3>

          <div className="mt-auto space-y-1 pt-1 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="line-clamp-1">{event.location}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <UserRound className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="line-clamp-1">{event.organizer_name}</span>
            </div>
          </div>
        </div>
      </button>

      <div className="flex items-center justify-between gap-2 border-t border-border/60 bg-muted/20 px-4 py-3">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Users className="size-3.5 shrink-0" aria-hidden="true" />
          <span>
            {event.max_capacity !== undefined
              ? `${event.rsvp_count} / ${event.max_capacity}`
              : `${event.rsvp_count} going`}
          </span>
        </div>

        <Button
          type="button"
          size="sm"
          variant={isRsvped ? "secondary" : "default"}
          disabled={isPending || isFull}
          aria-pressed={isRsvped}
          onClick={(e) => {
            e.stopPropagation()
            onToggleRsvp(event)
          }}
          className={cn(
            "min-h-9 min-w-24 rounded-xl font-medium",
            isRsvped &&
              "border border-emerald-500/30 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
          )}
        >
          {isPending ? (
            <>
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              Updating...
            </>
          ) : isRsvped ? (
            <>
              <Check className="size-3.5" aria-hidden="true" />
              Going ✓
            </>
          ) : isFull ? (
            "Full"
          ) : (
            "RSVP"
          )}
        </Button>
      </div>
    </Card>
  )
}
