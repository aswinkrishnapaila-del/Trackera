import type { Attendee } from "@/types"

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/

/** Escapes a single CSV field using RFC 4180 quoting and spreadsheet formula neutralization. */
export function escapeCsvCell(value: string): string {
  const neutralized = FORMULA_PREFIX_RE.test(value) ? `'${value}` : value
  const needsQuotes = /[",\r\n]/.test(neutralized)
  const flattened = neutralized
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/"/g, '""')
  return needsQuotes ? `"${flattened}"` : flattened
}

function slugifyFilename(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug || "campus-event"
}

/** Builds an RFC 4180 CSV string for an event attendee roster. */
export function buildAttendeesCsv(attendees: Attendee[]): string {
  const header = ["Name", "Email", "Department", "RSVP Timestamp"]
    .map(escapeCsvCell)
    .join(",")

  const rows = attendees.map((attendee) =>
    [
      attendee.full_name,
      attendee.email,
      attendee.department,
      attendee.rsvped_at,
    ]
      .map(escapeCsvCell)
      .join(",")
  )

  return [header, ...rows].join("\r\n")
}

/** Downloads an attendee roster `.csv` file client-side cleanly. */
export function downloadAttendeesCsv(
  attendees: Attendee[],
  eventTitle?: string
): void {
  const content = buildAttendeesCsv(attendees)
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)

  const link = document.createElement("a")
  link.href = url
  link.download = eventTitle
    ? `${slugifyFilename(eventTitle)}-attendees.csv`
    : "attendees.csv"
  link.style.display = "none"

  document.body.appendChild(link)
  try {
    link.click()
  } finally {
    link.remove()
    // Defer URL revocation so Safari/iOS browsers finish starting the download.
    setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }
}
