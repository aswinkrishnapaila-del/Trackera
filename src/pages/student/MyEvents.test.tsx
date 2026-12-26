import { fireEvent, render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { StudentOutletContext } from "@/components/student/StudentLayout"
import { MyEvents } from "@/pages/student/MyEvents"
import type { CampusEvent } from "@/types"

const mockUseStudentEvents = vi.fn<() => StudentOutletContext>()

vi.mock("@/components/student/StudentLayout", () => ({
  useStudentEvents: () => mockUseStudentEvents(),
}))

const SAMPLE_EVENTS: CampusEvent[] = [
  {
    id: "evt-later",
    title: "Later Workshop",
    description: "Design prototyping",
    category: "Workshop",
    date: "2027-02-09",
    time: "02:00 PM",
    location: "Studio 302",
    organizer_name: "UX Collective",
    max_capacity: 45,
    rsvp_count: 38,
    is_rsvped: true,
    created_by: "inst-1",
  },
  {
    id: "evt-not-rsvped",
    title: "Unselected Seminar",
    description: "Not on student calendar",
    category: "Seminar",
    date: "2027-01-10",
    time: "10:00 AM",
    location: "Auditorium",
    organizer_name: "Science Society",
    max_capacity: 200,
    rsvp_count: 50,
    is_rsvped: false,
    created_by: "inst-1",
  },
  {
    id: "evt-evening-same-day",
    title: "Evening Tech Mixer",
    description: "Networking over snacks",
    category: "Tech",
    date: "2027-01-18",
    time: "06:30 PM",
    location: "Atrium",
    organizer_name: "ACM",
    max_capacity: 100,
    rsvp_count: 55,
    is_rsvped: true,
    created_by: "inst-1",
  },
  {
    id: "evt-morning-same-day",
    title: "Morning Hackathon Kickoff",
    description: "Opening keynote",
    category: "Tech",
    date: "2027-01-18",
    time: "09:00 AM",
    location: "Hall A",
    organizer_name: "ACM",
    max_capacity: 150,
    rsvp_count: 142,
    is_rsvped: true,
    created_by: "inst-1",
  },
]

function makeContext(
  overrides: Partial<StudentOutletContext> = {}
): StudentOutletContext {
  return {
    events: SAMPLE_EVENTS,
    loading: false,
    error: null,
    pendingEventIds: {},
    reloadEvents: vi.fn().mockResolvedValue(undefined),
    toggleEventRsvp: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

function renderMyEvents() {
  return render(
    <MemoryRouter>
      <MyEvents />
    </MemoryRouter>
  )
}

describe("MyEvents", () => {
  beforeEach(() => {
    mockUseStudentEvents.mockReturnValue(makeContext())
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("shows only is_rsvped events sorted chronologically by date and time", () => {
    renderMyEvents()

    expect(screen.queryByText("Unselected Seminar")).not.toBeInTheDocument()

    const titles = screen
      .getAllByRole("heading", { level: 3 })
      .map((node) => node.textContent)
    expect(titles).toEqual([
      "Morning Hackathon Kickoff",
      "Evening Tech Mixer",
      "Later Workshop",
    ])
  })

  it("cancels an RSVP and downloads a client-side .ics calendar file", () => {
    vi.useFakeTimers()

    const toggleEventRsvp = vi.fn().mockResolvedValue(undefined)
    mockUseStudentEvents.mockReturnValue(makeContext({ toggleEventRsvp }))
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:my-events-ics")
    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {})
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {})

    renderMyEvents()

    fireEvent.click(screen.getAllByRole("button", { name: /cancel rsvp/i })[0])
    expect(toggleEventRsvp).toHaveBeenCalledWith(SAMPLE_EVENTS[3])

    fireEvent.click(
      screen.getAllByRole("button", { name: /add to calendar/i })[0]
    )
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1000)
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:my-events-ics")
  })

  it("shows an empty state with link to Discover when no events are RSVPed", () => {
    mockUseStudentEvents.mockReturnValue(
      makeContext({
        events: [SAMPLE_EVENTS[1]],
      })
    )

    renderMyEvents()

    expect(screen.getByText(/no rsvped events yet/i)).toBeInTheDocument()
    const discoverLink = screen.getByRole("link", { name: /discover events/i })
    expect(discoverLink).toHaveAttribute("href", "/student")
  })
})
