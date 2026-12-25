import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import type { User } from "@supabase/supabase-js"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { AdminLayout, useAdminEvents } from "@/components/admin/AdminLayout"
import type { AuthContextValue } from "@/context/AuthContext"
import * as api from "@/lib/api"
import type { CampusEvent } from "@/types"

const mockUseAuth = vi.fn<() => AuthContextValue>()

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}))

const SAMPLE_EVENTS: CampusEvent[] = [
  {
    id: "evt-1",
    title: "HackCampus 2027",
    description: "24-hour sprint",
    category: "Tech",
    date: "2027-01-18",
    time: "09:00 AM",
    location: "Hall A",
    organizer_name: "ACM",
    max_capacity: 150,
    rsvp_count: 142,
    created_by: "inst-01",
  },
]

function makeAuthState(
  overrides: Partial<AuthContextValue> = {}
): AuthContextValue {
  return {
    user: { id: "inst-01", email: "events@northbridge.edu" } as User,
    profile: {
      id: "inst-01",
      email: "events@northbridge.edu",
      full_name: "Student Affairs",
      role: "institution",
      institution_name: "Northbridge Institute",
    },
    loading: false,
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn().mockResolvedValue(undefined),
    switchMockRole: vi.fn(),
    ...overrides,
  }
}

function ProbeDashboard() {
  const { events, loading, addOrReplaceEvent, removeEvent } = useAdminEvents()
  if (loading) {
    return <div>Loading admin context</div>
  }
  return (
    <div>
      <span data-testid="admin-probe-count">{events.length}</span>
      <button type="button" onClick={() => removeEvent("evt-1")}>
        Remove First
      </button>
      <button
        type="button"
        onClick={() =>
          addOrReplaceEvent({
            ...SAMPLE_EVENTS[0],
            id: "evt-added",
            title: "Added Event",
          })
        }
      >
        Add Mock Event
      </button>
    </div>
  )
}

function renderAdminLayout(initialEntry = "/admin") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<ProbeDashboard />} />
          <Route path="create" element={<div>Create Event View</div>} />
        </Route>
        <Route path="/login" element={<div>Login View</div>} />
      </Routes>
    </MemoryRouter>
  )
}

describe("AdminLayout", () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue(makeAuthState())
    vi.spyOn(api, "getEvents").mockResolvedValue(
      SAMPLE_EVENTS.map((event) => ({ ...event }))
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("renders sidebar navigation, exposes shared event context, and signs out cleanly", async () => {
    const signOut = vi.fn().mockResolvedValue(undefined)
    mockUseAuth.mockReturnValue(makeAuthState({ signOut }))

    renderAdminLayout()

    expect(await screen.findByTestId("admin-probe-count")).toHaveTextContent(
      "1"
    )
    expect(screen.getByText("Northbridge Institute")).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: /^dashboard$/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: /^create event$/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /broadcast alert/i })
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /remove first/i }))
    expect(screen.getByTestId("admin-probe-count")).toHaveTextContent("0")

    fireEvent.click(screen.getByRole("button", { name: /sign out/i }))
    await waitFor(() => {
      expect(signOut).toHaveBeenCalledTimes(1)
    })
    expect(await screen.findByText("Login View")).toBeInTheDocument()
  })

  it("opens campus-wide BroadcastPushModal from sidebar and toggles the mobile drawer", async () => {
    renderAdminLayout()
    await screen.findByTestId("admin-probe-count")

    fireEvent.click(screen.getByRole("button", { name: /broadcast alert/i }))
    expect(
      await screen.findByRole("heading", { name: /campus-wide push alert/i })
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /^cancel$/i }))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    })

    const mobileToggle = screen.getByRole("button", {
      name: /toggle admin navigation/i,
    })
    expect(mobileToggle).toHaveAttribute("aria-expanded", "false")
    fireEvent.click(mobileToggle)
    expect(mobileToggle).toHaveAttribute("aria-expanded", "true")

    const drawer = screen.getByTestId("admin-mobile-drawer")
    expect(
      within(drawer).getByRole("link", { name: /^create event$/i })
    ).toBeInTheDocument()
    fireEvent.click(
      within(drawer).getByRole("link", { name: /^create event$/i })
    )
    expect(await screen.findByText("Create Event View")).toBeInTheDocument()
  })

  it("ignores stale getEvents responses resolved after addOrReplaceEvent mutation", async () => {
    let resolveStale!: (rows: CampusEvent[]) => void
    const getEventsSpy = vi.spyOn(api, "getEvents").mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveStale = resolve
        })
    )

    function MutationRaceTrigger() {
      const { events, addOrReplaceEvent } = useAdminEvents()
      return (
        <div>
          <span data-testid="race-count">{events.length}</span>
          <button
            type="button"
            onClick={() =>
              addOrReplaceEvent({
                ...SAMPLE_EVENTS[0],
                id: "evt-created-while-loading",
                title: "Newly Created Event",
              })
            }
          >
            Mutate While Loading
          </button>
        </div>
      )
    }

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<MutationRaceTrigger />} />
          </Route>
        </Routes>
      </MemoryRouter>
    )

    fireEvent.click(
      screen.getByRole("button", { name: /mutate while loading/i })
    )
    expect(screen.getByTestId("race-count")).toHaveTextContent("1")

    resolveStale([])
    await waitFor(() => {
      expect(getEventsSpy).toHaveBeenCalledTimes(1)
    })
    expect(screen.getByTestId("race-count")).toHaveTextContent("1")
  })
})
