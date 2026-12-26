import {
  Calendar,
  Check,
  Loader2,
  MapPin,
  UserRound,
  Users,
  X,
} from "lucide-react"

import {
  EventPoster,
  getCategoryBadgeClass,
} from "@/components/student/EventPoster"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import type { CampusEvent } from "@/types"

interface EventDetailModalProps {
  event: CampusEvent | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onToggleRsvp: (event: CampusEvent) => void
  isPending?: boolean
}

/** Modal dialog presenting full event description, venue, organizer, capacity, and RSVP control. */
export function EventDetailModal({
  event,
  open,
  onOpenChange,
  onToggleRsvp,
  isPending = false,
}: EventDetailModalProps) {
  if (!event) {
    return null
  }

  const isRsvped = Boolean(event.is_rsvped)
  const hasCapacity = event.max_capacity !== undefined && event.max_capacity > 0
  const isFull =
    !isRsvped &&
    event.max_capacity !== undefined &&
    event.rsvp_count >= event.max_capacity
  const fillPercent = hasCapacity
    ? Math.min(100, Math.round((event.rsvp_count / event.max_capacity!) * 100))
    : 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[90svh] overflow-y-auto p-0 sm:max-w-xl"
      >
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-t-xl">
          <EventPoster
            title={event.title}
            category={event.category}
            posterUrl={event.poster_url}
            className="h-full w-full"
          />
          <span className="absolute top-3 left-3 inline-flex rounded-full bg-background/90 shadow-xs backdrop-blur-md">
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
          <DialogClose asChild>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Close"
              className="absolute top-3 right-3 z-10 size-9 rounded-full bg-background/90 text-foreground shadow-md backdrop-blur-md hover:bg-background"
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </DialogClose>
        </div>

        <div className="space-y-4 p-5">
          <DialogHeader>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
              <span>
                {event.date} · {event.time}
              </span>
            </div>
            <DialogTitle className="text-xl leading-snug font-semibold">
              {event.title}
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-foreground/80">
              {event.description}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2.5 rounded-xl border bg-muted/30 p-3.5 text-sm">
            <div className="flex items-center gap-2 text-foreground">
              <MapPin
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span>{event.location}</span>
            </div>
            <div className="flex items-center gap-2 text-foreground">
              <UserRound
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span>{event.organizer_name}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Users className="size-3.5 shrink-0" aria-hidden="true" />
                {event.max_capacity !== undefined
                  ? `${event.rsvp_count} / ${event.max_capacity} spots filled`
                  : `${event.rsvp_count} going · Open capacity`}
              </span>
              {hasCapacity ? <span>{fillPercent}%</span> : null}
            </div>
            {hasCapacity ? (
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    fillPercent >= 90 ? "bg-amber-500" : "bg-primary"
                  )}
                  style={{ width: `${fillPercent}%` }}
                />
              </div>
            ) : null}
          </div>

          <DialogFooter className="mx-0 mb-0 border-t bg-transparent px-0 pt-3 pb-0">
            <Button
              type="button"
              variant={isRsvped ? "outline" : "default"}
              disabled={isPending || isFull}
              onClick={() => onToggleRsvp(event)}
              className="min-h-11 w-full rounded-xl sm:w-auto"
            >
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Updating RSVP...
                </>
              ) : isRsvped ? (
                <>
                  <Check className="size-4" aria-hidden="true" />
                  Going ✓ — Cancel RSVP
                </>
              ) : isFull ? (
                "Event Full"
              ) : (
                "RSVP to Event"
              )}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
