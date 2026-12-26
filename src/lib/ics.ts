import type { CampusEvent } from "@/types"

const DEFAULT_DURATION_MS = 2 * 60 * 60 * 1000

/** Parses `YYYY-MM-DD` and either 12-hour (`09:30 AM`) or 24-hour (`18:45`) time strings. */
export function parseEventDateTime(
  dateStr: string,
  timeStr: string
): { start: Date; end: Date } {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim())
  const year = dateMatch ? Number(dateMatch[1]) : new Date().getFullYear()
  const month = dateMatch ? Number(dateMatch[2]) - 1 : new Date().getMonth()
  const day = dateMatch ? Number(dateMatch[3]) : new Date().getDate()

  let hours = 9
  let minutes = 0

  const time12Match = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i.exec(
    timeStr.trim()
  )
  if (time12Match) {
    const rawHours = Number(time12Match[1])
    minutes = Number(time12Match[2])
    const period = time12Match[3].toUpperCase()
    if (period === "AM") {
      hours = rawHours === 12 ? 0 : rawHours
    } else {
      hours = rawHours === 12 ? 12 : rawHours + 12
    }
  } else {
    const time24Match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(timeStr.trim())
    if (time24Match) {
      hours = Math.min(23, Math.max(0, Number(time24Match[1])))
      minutes = Math.min(59, Math.max(0, Number(time24Match[2])))
    }
  }

  const start = new Date(year, month, day, hours, minutes, 0, 0)
  const end = new Date(start.getTime() + DEFAULT_DURATION_MS)
  return { start, end }
}

function pad2(value: number): string {
  return String(value).padStart(2, "0")
}

function formatIcsUtc(date: Date): string {
  return (
    `${date.getUTCFullYear()}` +
    `${pad2(date.getUTCMonth() + 1)}` +
    `${pad2(date.getUTCDate())}T` +
    `${pad2(date.getUTCHours())}` +
    `${pad2(date.getUTCMinutes())}` +
    `${pad2(date.getUTCSeconds())}Z`
  )
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
}

function slugifyFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug || "campus-event"
}

/** Builds an RFC 5545 iCalendar string for a campus event. */
export function buildEventIcsContent(
  event: CampusEvent,
  now: Date = new Date()
): string {
  const { start, end } = parseEventDateTime(event.date, event.time)
  const description = `${event.description}\n\nOrganizer: ${event.organizer_name}`

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Trackera//Campus Events PWA//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(event.id)}@trackera.app`,
    `DTSTAMP:${formatIcsUtc(now)}`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(event.location)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]

  return lines.join("\r\n")
}

/** Triggers a client-side `.ics` calendar file download for the given event. */
export function downloadEventIcs(event: CampusEvent): void {
  const content = buildEventIcsContent(event)
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" })
  const url = URL.createObjectURL(blob)

  const link = document.createElement("a")
  link.href = url
  link.download = `${slugifyFilename(event.title)}.ics`
  link.style.display = "none"

  document.body.appendChild(link)
  try {
    link.click()
  } finally {
    link.remove()
    // Defer URL revocation slightly so slower mobile/Safari browsers finish starting the download.
    setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }
}
