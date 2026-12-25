import { afterEach, describe, expect, it, vi } from "vitest"

import type { CampusEvent } from "@/types"
import {
  buildEventIcsContent,
  downloadEventIcs,
  parseEventDateTime,
} from "@/lib/ics"

const SAMPLE_EVENT: CampusEvent = {
  id: "evt-ics-1",
  title: "HackCampus, Day 1; Kickoff",
  description: "Opening keynote\nTeam formation & snacks",
  category: "Tech",
  date: "2027-01-18",
  time: "09:30 AM",
  location: "Innovation Commons, Hall A",
  organizer_name: "ACM Student Chapter",
  rsvp_count: 10,
  is_rsvped: true,
  created_by: "inst-01",
}

describe("ics calendar generator", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("parses both 12-hour AM/PM and 24-hour times with 2-hour default duration", () => {
    const morning = parseEventDateTime("2027-01-18", "09:30 AM")
    expect(morning.start.getFullYear()).toBe(2027)
    expect(morning.start.getMonth()).toBe(0)
    expect(morning.start.getDate()).toBe(18)
    expect(morning.start.getHours()).toBe(9)
    expect(morning.start.getMinutes()).toBe(30)
    expect(morning.end.getTime() - morning.start.getTime()).toBe(
      2 * 60 * 60 * 1000
    )

    const evening = parseEventDateTime("2027-01-18", "18:45")
    expect(evening.start.getHours()).toBe(18)
    expect(evening.start.getMinutes()).toBe(45)

    const midnight = parseEventDateTime("2027-01-18", "12:15 AM")
    expect(midnight.start.getHours()).toBe(0)
    expect(midnight.start.getMinutes()).toBe(15)

    const noon = parseEventDateTime("2027-01-18", "12:00 PM")
    expect(noon.start.getHours()).toBe(12)
  })

  it("builds valid RFC 5545 VCALENDAR output with escaped fields and CRLF endings", () => {
    const content = buildEventIcsContent(
      SAMPLE_EVENT,
      new Date("2026-12-25T10:00:00Z")
    )

    expect(content).toContain("\r\n")
    expect(content).toContain("BEGIN:VCALENDAR\r\n")
    expect(content).toContain("VERSION:2.0\r\n")
    expect(content).toContain("BEGIN:VEVENT\r\n")
    expect(content).toContain("UID:evt-ics-1@trackera.app\r\n")
    expect(content).toContain("DTSTAMP:20261225T100000Z\r\n")
    expect(content).toContain("SUMMARY:HackCampus\\, Day 1\\; Kickoff\r\n")
    expect(content).toContain(
      "DESCRIPTION:Opening keynote\\nTeam formation & snacks\\n\\nOrganizer: ACM Student Chapter\r\n"
    )
    expect(content).toContain("LOCATION:Innovation Commons\\, Hall A\r\n")
    expect(content).toContain("END:VEVENT\r\n")
    expect(content.endsWith("END:VCALENDAR\r\n")).toBe(true)
  })

  it("creates and revokes an object URL when downloading an .ics file", () => {
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:trackera-ics-1")
    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {})
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {})

    const appendSpy = vi.spyOn(document.body, "appendChild")
    downloadEventIcs(SAMPLE_EVENT)

    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:trackera-ics-1")
    const anchor = appendSpy.mock.calls.find(
      ([node]) => node instanceof HTMLAnchorElement
    )?.[0] as HTMLAnchorElement | undefined
    expect(anchor?.download).toBe("hackcampus-day-1-kickoff.ics")
  })
})
