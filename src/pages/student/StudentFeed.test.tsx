import { fireEvent, render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { StudentOutletContext } from "@/components/student/StudentLayout"
import { StudentFeed } from "@/pages/student/StudentFeed"
import type { CampusEvent } from "@/types"

const mockUseStudentEvents = vi.fn<() => StudentOutletContext>()

vi.mock("@/components/student/StudentLayout", () => ({
  useStudentEvents: () => mockUseStudentEvents(),
}))

const FEED_EVENTS: CampusEvent[] = [
  {
    id: "evt-1",
    title: "HackCampus 2027",
    description: "24-hour civic tech sprint",
    category: "Tech",
    date: "2027-01-18",
    time: "09:00 AM",
    location: "Innovation Hall A",
    organizer_name: "ACM Student Chapter",
    max_capacity: 100,
    rsvp_count: 42,
    is_rsvped: false,
    created_by: "inst-1",
  },
  {
    id: "evt-2",
    title: "Rhythm & Roots Night",
    description: "Live music and dance showcase",
    category: "Cultural",
    date: "2027-01-24",
    time: "06:30 PM",
    location: "Open-Air Amphitheater",
    organizer_name: "Cultural Arts Council",
    max_capacity: 400,
    rsvp_count: 310,
    is_rsvped: true,
    created_by: "inst-1",
  },
  {
    id: "evt-3",
    title: "Campus Net-Zero Seminar",
    description: "Clean energy panel discussion",
    category: "Seminar",
    date: "2027-02-14",
    time: "11:00 AM",
    location: "Centennial Auditorium",
    organizer_name: "Sustainability Lab",
    max_capacity: 120,
    rsvp_count: 58,
    is_rsvped: false,
    created_by: "inst-1",
  },
]

function makeContext(
  overrides: Partial<StudentOutletContext> = {}
): StudentOutletContext {
  return {
    events: FEED_EVENTS,
    loading: false,
    error: null,
    pendingEventIds: {},
    reloadEvents: vi.fn().mockResolvedValue(undefined),
    toggleEventRsvp: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

describe("StudentFeed", () => {
  beforeEach(() => {
    mockUseStudentEvents.mockReturnValue(makeContext())
  })

  it("renders loading skeletons while events are loading", () => {
    mockUseStudentEvents.mockReturnValue(
      makeContext({ events: [], loading: true })
    )

    render(<StudentFeed />)

    expect(
      screen.getAllByTestId("event-card-skeleton").length
    ).toBeGreaterThanOrEqual(3)
  })

  it("renders an error retry state when loading events fails", () => {
    const reloadEvents = vi.fn().mockResolvedValue(undefined)
    mockUseStudentEvents.mockReturnValue(
      makeContext({
        events: [],
        loading: false,
        error: "Network down",
        reloadEvents,
      })
    )

    render(<StudentFeed />)

    expect(screen.getByText(/network down/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /try again/i }))
    expect(reloadEvents).toHaveBeenCalledTimes(1)
  })

  it("filters events by title, organizer, and location in real time", () => {
    render(<StudentFeed />)

    const search = screen.getByPlaceholderText(
      /search events, organizers, or locations/i
    )
    expect(search.className).toContain(
      "[&::-webkit-search-cancel-button]:hidden"
    )

    fireEvent.change(search, { target: { value: "HackCampus" } })
    expect(screen.getByText("HackCampus 2027")).toBeInTheDocument()
    expect(screen.queryByText("Rhythm & Roots Night")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /clear search/i }))
    expect(screen.getByText("Rhythm & Roots Night")).toBeInTheDocument()

    fireEvent.change(search, { target: { value: "Cultural Arts" } })
    expect(screen.getByText("Rhythm & Roots Night")).toBeInTheDocument()
    expect(screen.queryByText("HackCampus 2027")).not.toBeInTheDocument()

    fireEvent.change(search, { target: { value: "Centennial Auditorium" } })
    expect(screen.getByText("Campus Net-Zero Seminar")).toBeInTheDocument()
    expect(screen.queryByText("Rhythm & Roots Night")).not.toBeInTheDocument()
  })

  it("filters events by category chips and lets users clear empty filters", () => {
    render(<StudentFeed />)

    fireEvent.click(screen.getByRole("button", { name: /^Tech$/i }))
    expect(screen.getByText("HackCampus 2027")).toBeInTheDocument()
    expect(screen.queryByText("Rhythm & Roots Night")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /^Sports$/i }))
    expect(screen.getByText(/no matching events/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /clear filters/i }))
    expect(screen.getByText("HackCampus 2027")).toBeInTheDocument()
    expect(screen.getByText("Rhythm & Roots Night")).toBeInTheDocument()
  })

  it("opens EventDetailModal when a card is clicked, and triggers RSVP without opening modal", () => {
    const toggleEventRsvp = vi.fn().mockResolvedValue(undefined)
    mockUseStudentEvents.mockReturnValue(makeContext({ toggleEventRsvp }))

    render(<StudentFeed />)

    const hackCardButton = screen.getByRole("button", {
      name: /view details for hackcampus 2027/i,
    })
    const hackCard =
      hackCardButton.closest<HTMLElement>("[data-slot='card']") ??
      hackCardButton.parentElement!
    const rsvpButton = within(hackCard).getByRole("button", { name: /^rsvp$/i })

    fireEvent.click(rsvpButton)
    expect(toggleEventRsvp).toHaveBeenCalledWith(FEED_EVENTS[0])
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()

    fireEvent.click(hackCardButton)
    const dialog = screen.getByRole("dialog")
    expect(
      within(dialog).getByText("42 / 100 spots filled")
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText(/24-hour civic tech sprint/i)
    ).toBeInTheDocument()
  })
})
