import { useEffect, useMemo, useState } from "react"
import { Download, RotateCcw, Search, Users, X } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { getEventAttendees } from "@/lib/api"
import { downloadAttendeesCsv } from "@/lib/csv"
import type { Attendee, CampusEvent } from "@/types"

interface AttendeeRosterModalProps {
  event: CampusEvent | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface RosterLoadState {
  requestKey: string | null
  attendees: Attendee[]
  error: string | null
}

function formatTimestamp(isoString: string): string {
  const parsed = new Date(isoString)
  if (Number.isNaN(parsed.getTime())) {
    return isoString
  }
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed)
}

function AttendeeRosterPanel({ event }: { event: CampusEvent }) {
  const [searchQuery, setSearchQuery] = useState("")
  const [retryCount, setRetryCount] = useState(0)
  const [rosterState, setRosterState] = useState<RosterLoadState>({
    requestKey: null,
    attendees: [],
    error: null,
  })

  const activeKey = `${event.id}:${retryCount}`
  const isLoading = rosterState.requestKey !== activeKey
  const error = rosterState.requestKey === activeKey ? rosterState.error : null

  useEffect(() => {
    let cancelled = false

    void (async () => {
      try {
        const rows = await getEventAttendees(event.id)
        if (!cancelled) {
          setRosterState({
            requestKey: activeKey,
            attendees: rows,
            error: null,
          })
        }
      } catch (err) {
        if (!cancelled) {
          setRosterState({
            requestKey: activeKey,
            attendees: [],
            error:
              err instanceof Error
                ? err.message
                : "Failed to load attendee roster.",
          })
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [activeKey, event.id])

  const attendees = useMemo(
    () => (rosterState.requestKey === activeKey ? rosterState.attendees : []),
    [rosterState.requestKey, rosterState.attendees, activeKey]
  )

  const filteredAttendees = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) {
      return attendees
    }
    return attendees.filter(
      (attendee) =>
        attendee.full_name.toLowerCase().includes(query) ||
        attendee.email.toLowerCase().includes(query) ||
        attendee.department.toLowerCase().includes(query)
    )
  }, [attendees, searchQuery])

  function handleExportCsv() {
    if (filteredAttendees.length === 0) {
      return
    }
    downloadAttendeesCsv(filteredAttendees, event.title)
    toast.success(`Exported ${filteredAttendees.length} attendee rows to CSV.`)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, email, or department..."
            aria-label="Search attendees"
            className="h-9 pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear attendee search"
              className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isLoading || filteredAttendees.length === 0}
          onClick={handleExportCsv}
          className="h-9 gap-1.5"
        >
          <Download className="size-4" aria-hidden="true" />
          <span>Export CSV</span>
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-2 py-4" aria-label="Loading attendees">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-10 animate-pulse rounded-lg bg-muted/60"
            />
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-10 text-center">
          <p className="text-sm font-medium text-destructive">{error}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRetryCount((c) => c + 1)}
            className="mt-3 gap-1.5"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>Try again</span>
          </Button>
        </div>
      ) : filteredAttendees.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-10 text-center">
          <Users
            className="mb-2 size-6 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-foreground">
            {searchQuery.trim()
              ? "No attendees match your search"
              : "No attendees registered yet"}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/80">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>RSVP Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAttendees.map((attendee) => (
                <TableRow key={attendee.rsvp_id}>
                  <TableCell className="font-medium text-foreground">
                    {attendee.full_name}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {attendee.email}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-normal">
                      {attendee.department}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatTimestamp(attendee.rsvped_at)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

/** Modal showing event attendee roster with search and client-side CSV export. */
export function AttendeeRosterModal({
  event,
  open,
  onOpenChange,
}: AttendeeRosterModalProps) {
  if (!event) {
    return null
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
            <span>Attendee Roster</span>
            <Badge variant="secondary" className="font-normal">
              {event.rsvp_count} RSVPs
            </Badge>
          </DialogTitle>
          <DialogDescription>
            {event.title} · {event.date} at {event.location}
          </DialogDescription>
        </DialogHeader>

        {open ? <AttendeeRosterPanel key={event.id} event={event} /> : null}
      </DialogContent>
    </Dialog>
  )
}
