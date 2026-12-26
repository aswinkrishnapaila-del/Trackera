import { afterEach, describe, expect, it, vi } from "vitest"

import { buildAttendeesCsv, downloadAttendeesCsv } from "@/lib/csv"
import type { Attendee } from "@/types"

const ATTENDEES: Attendee[] = [
  {
    rsvp_id: "r1",
    student_id: "s1",
    full_name: 'Aarav "Ace", Menon',
    email: "aarav@trackera.edu",
    department: "Computer Science",
    rsvped_at: "2026-12-20T10:15:00Z",
  },
  {
    rsvp_id: "r2",
    student_id: "s2",
    full_name: "=SUM(1,2)",
    email: "+evil@trackera.edu",
    department: "@Design\nLab",
    rsvped_at: "2026-12-21T14:30:00Z",
  },
]

describe("attendee CSV export", () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("builds RFC 4180 CSV with escaped quotes, commas, newlines, and formula-injection guards", () => {
    const csv = buildAttendeesCsv(ATTENDEES)
    const lines = csv.split("\r\n")

    expect(lines[0]).toBe("Name,Email,Department,RSVP Timestamp")
    expect(lines[1]).toBe(
      '"Aarav ""Ace"", Menon",aarav@trackera.edu,Computer Science,2026-12-20T10:15:00Z'
    )
    expect(lines[2]).toBe(
      `"'=SUM(1,2)",'+evil@trackera.edu,"'@Design\\nLab",2026-12-21T14:30:00Z`
    )
  })

  it("creates a downloadable CSV blob and defers URL.revokeObjectURL", () => {
    vi.useFakeTimers()

    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:attendees-csv")
    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {})
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {})
    const appendSpy = vi.spyOn(document.body, "appendChild")

    downloadAttendeesCsv(ATTENDEES, "HackCampus 2027!")

    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1000)
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:attendees-csv")

    const anchor = appendSpy.mock.calls.find(
      ([node]) => node instanceof HTMLAnchorElement
    )?.[0] as HTMLAnchorElement | undefined
    expect(anchor?.download).toBe("hackcampus-2027-attendees.csv")
  })
})
