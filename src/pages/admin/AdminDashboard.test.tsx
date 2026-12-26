import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { AdminOutletContext } from "@/components/admin/AdminLayout"
import * as api from "@/lib/api"
import { AdminDashboard } from "@/pages/admin/AdminDashboard"
import type { CampusEvent } from "@/types"

const mockUseAdminEvents = vi.fn<() => AdminOutletContext>()

vi.mock("@/components/admin/AdminLayout", () => ({
  useAdminEvents: () => mockUseAdminEvents(),
}))

const DASHBOARD_EVENTS: CampusEvent[] = [
  {
    id: "evt-future-1",
    title: "HackCampus 2027",
    description: "24-hour sprint",
    category: "Tech",
    date: "2099-01-18",
    time: "09:00 AM",
    location: "Hall A",
    organizer_name: "ACM",
    max_capacity: 150,
    rsvp_count: 108,
    created_by: "inst-01",
  },
  {
    id: "evt-future-2",
    title: "Spring Cultural Gala",
    description: "Live showcase",
    category: "Cultural",
    date: "2099-02-20",
    time: "06:30 PM",
    location: "Amphitheater",
    organizer_name: "Arts Council",
    max_capacity: 300,
    rsvp_count: 42,
    created_by: "inst-01",
  },
  {
    id: "evt-past-1",
    title: "Autumn Orientation",
    description: "Freshers welcome",
    category: "Seminar",
    date: "2020-08-15",
    time: "10:00 AM",
    location: "Main Auditorium",
    organizer_name: "Student Affairs",
    max_capacity: 200,
    rsvp_count: 15,
    created_by: "inst-01",
  },
]

function makeContext(
  overrides: Partial<AdminOutletContext> = {}
): AdminOutletContext {
  return {
    events: DASHBOARD_EVENTS,
    loading: false,
    error: null,
    reloadEvents: vi.fn().mockResolvedValue(undefined),
    addOrReplaceEvent: vi.fn(),
    removeEvent: vi.fn(),
    ...overrides,
  }
}

function renderDashboard() {
  return render(
    <MemoryRouter>
      <AdminDashboard />
    </MemoryRouter>
  )
}

describe("AdminDashboard", () => {
  beforeEach(() => {
    mockUseAdminEvents.mockReturnValue(makeContext())
    vi.spyOn(api, "getEventAttendees").mockResolvedValue([])
    vi.spyOn(api, "deleteEvent").mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("renders KPI summary cards and the event management table with Edit links", () => {
    renderDashboard()

    const totalEventsCard = screen.getByTestId("kpi-total-events")
    expect(within(totalEventsCard).getByText("3")).toBeInTheDocument()

    const totalRsvpsCard = screen.getByTestId("kpi-total-rsvps")
    expect(within(totalRsvpsCard).getByText("165")).toBeInTheDocument()

    const upcomingCard = screen.getByTestId("kpi-upcoming-events")
    expect(within(upcomingCard).getByText("2")).toBeInTheDocument()

    expect(screen.getByText("HackCampus 2027")).toBeInTheDocument()
    expect(screen.getByText("Spring Cultural Gala")).toBeInTheDocument()
    expect(screen.getByText("108 / 150")).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: /edit hackcampus 2027/i })
    ).toHaveAttribute("href", "/admin/edit/evt-future-1")
  })

  it("opens AttendeeRosterModal and BroadcastPushModal for a specific event row", async () => {
    renderDashboard()

    fireEvent.click(
      screen.getByRole("button", {
        name: /view attendees for hackcampus 2027/i,
      })
    )
    expect(
      await screen.findByRole("heading", { name: /attendee roster/i })
    ).toBeInTheDocument()
    expect(api.getEventAttendees).toHaveBeenCalledWith("evt-future-1")

    fireEvent.click(screen.getByRole("button", { name: /^close$/i }))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    })

    fireEvent.click(
      screen.getByRole("button", {
        name: /broadcast push for spring cultural gala/i,
      })
    )
    expect(
      await screen.findByRole("heading", {
        name: /push alert: spring cultural gala/i,
      })
    ).toBeInTheDocument()
  })

  it("requires confirmation before deleting an event and updates store on confirm", async () => {
    const removeEvent = vi.fn()
    mockUseAdminEvents.mockReturnValue(makeContext({ removeEvent }))
    const toastSuccess = vi.spyOn(toast, "success")

    renderDashboard()

    fireEvent.click(
      screen.getByRole("button", { name: /delete hackcampus 2027/i })
    )
    const confirmDialog = await screen.findByRole("dialog")
    expect(
      within(confirmDialog).getByText(/hackcampus 2027/i)
    ).toBeInTheDocument()

    fireEvent.click(
      within(confirmDialog).getByRole("button", { name: /cancel/i })
    )
    expect(api.deleteEvent).not.toHaveBeenCalled()

    fireEvent.click(
      screen.getByRole("button", { name: /delete hackcampus 2027/i })
    )
    const reopenDialog = await screen.findByRole("dialog")
    fireEvent.click(
      within(reopenDialog).getByRole("button", { name: /delete event/i })
    )

    await waitFor(() => {
      expect(api.deleteEvent).toHaveBeenCalledWith("evt-future-1")
    })
    expect(removeEvent).toHaveBeenCalledWith("evt-future-1")
    expect(toastSuccess).toHaveBeenCalled()
  })
})
