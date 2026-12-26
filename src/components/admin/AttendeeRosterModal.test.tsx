import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { AttendeeRosterModal } from "@/components/admin/AttendeeRosterModal"
import * as api from "@/lib/api"
import type { Attendee, CampusEvent } from "@/types"

const EVENT_A: CampusEvent = {
  id: "evt-a",
  title: "HackCampus 2027",
  description: "24-hour sprint",
  category: "Tech",
  date: "2027-01-18",
  time: "09:00 AM",
  location: "Hall A",
  organizer_name: "ACM",
  max_capacity: 150,
  rsvp_count: 2,
  created_by: "inst-01",
}

const EVENT_B: CampusEvent = {
  ...EVENT_A,
  id: "evt-b",
  title: "Design Studio Lab",
}

const ATTENDEES_A: Attendee[] = [
  {
    rsvp_id: "r-1",
    student_id: "s-1",
    full_name: "Aarav Menon",
    email: "aarav@trackera.edu",
    department: "Computer Science",
    rsvped_at: "2026-12-20T10:15:00Z",
  },
  {
    rsvp_id: "r-2",
    student_id: "s-2",
    full_name: "Diya Nair",
    email: "diya@trackera.edu",
    department: "Electronics",
    rsvped_at: "2026-12-21T14:30:00Z",
  },
]

const ATTENDEES_B: Attendee[] = [
  {
    rsvp_id: "r-3",
    student_id: "s-3",
    full_name: "Kabir Rao",
    email: "kabir@trackera.edu",
    department: "Architecture",
    rsvped_at: "2026-12-22T09:00:00Z",
  },
]

describe("AttendeeRosterModal", () => {
  beforeEach(() => {
    vi.spyOn(api, "getEventAttendees").mockResolvedValue(ATTENDEES_A)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("loads attendees into a table, filters by search query, and exports CSV", async () => {
    render(<AttendeeRosterModal event={EVENT_A} open onOpenChange={vi.fn()} />)

    expect(await screen.findByText("Aarav Menon")).toBeInTheDocument()
    expect(screen.getByText("diya@trackera.edu")).toBeInTheDocument()
    expect(screen.getByText("Computer Science")).toBeInTheDocument()
    expect(
      screen.getByRole("columnheader", { name: /^name$/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("columnheader", { name: /^email$/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("columnheader", { name: /department/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("columnheader", { name: /rsvp timestamp/i })
    ).toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText(
      /search by name, email, or department/i
    )
    fireEvent.change(searchInput, { target: { value: "electronics" } })
    expect(screen.getByText("Diya Nair")).toBeInTheDocument()
    expect(screen.queryByText("Aarav Menon")).not.toBeInTheDocument()

    fireEvent.change(searchInput, { target: { value: "" } })
    expect(screen.getByText("Aarav Menon")).toBeInTheDocument()

    vi.useFakeTimers()
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:roster-csv")
    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {})
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {})

    fireEvent.click(screen.getByRole("button", { name: /export csv/i }))
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1000)
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:roster-csv")
  })

  it("ignores stale responses when switching events rapidly and supports error retry", async () => {
    let resolveFirst!: (rows: Attendee[]) => void
    const fetchSpy = vi
      .spyOn(api, "getEventAttendees")
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve
          })
      )
      .mockRejectedValueOnce(new Error("Roster unavailable"))
      .mockResolvedValueOnce(ATTENDEES_B)

    const { rerender } = render(
      <AttendeeRosterModal event={EVENT_A} open onOpenChange={vi.fn()} />
    )

    rerender(
      <AttendeeRosterModal event={EVENT_B} open onOpenChange={vi.fn()} />
    )

    expect(await screen.findByText(/roster unavailable/i)).toBeInTheDocument()

    resolveFirst(ATTENDEES_A)
    await waitFor(() => {
      expect(screen.queryByText("Aarav Menon")).not.toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole("button", { name: /try again/i }))
    expect(await screen.findByText("Kabir Rao")).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledTimes(3)
  })
})
