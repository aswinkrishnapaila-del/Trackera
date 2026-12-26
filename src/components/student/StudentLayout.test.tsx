import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import type { User } from "@supabase/supabase-js"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { AuthContextValue } from "@/context/AuthContext"
import {
  StudentLayout,
  useStudentEvents,
} from "@/components/student/StudentLayout"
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
    max_capacity: 100,
    rsvp_count: 10,
    is_rsvped: false,
    created_by: "inst-01",
  },
]

function makeAuthState(
  overrides: Partial<AuthContextValue> = {}
): AuthContextValue {
  return {
    user: { id: "s1", email: "aarav@campus.edu" } as User,
    profile: {
      id: "s1",
      email: "aarav@campus.edu",
      full_name: "Aarav Menon",
      role: "student",
      department: "Computer Science",
    },
    loading: false,
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn().mockResolvedValue(undefined),
    switchMockRole: vi.fn(),
    ...overrides,
  }
}

function ProbeChild() {
  const { events, loading, pendingEventIds, toggleEventRsvp } =
    useStudentEvents()
  const event = events[0]
  if (loading) {
    return <div>Loading child</div>
  }
  if (!event) {
    return <div>No event</div>
  }
  return (
    <div>
      <span data-testid="probe-rsvp-count">{event.rsvp_count}</span>
      <span data-testid="probe-rsvp-state">
        {event.is_rsvped ? "going" : "open"}
      </span>
      <span data-testid="probe-pending">
        {pendingEventIds[event.id] ? "pending" : "idle"}
      </span>
      <button
        type="button"
        onClick={() => {
          void toggleEventRsvp(event)
        }}
      >
        Trigger RSVP
      </button>
    </div>
  )
}

function renderLayout(initialEntry = "/student") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/student" element={<StudentLayout />}>
          <Route index element={<ProbeChild />} />
          <Route path="my-events" element={<div>My Events View</div>} />
        </Route>
        <Route path="/login" element={<div>Login View</div>} />
      </Routes>
    </MemoryRouter>
  )
}

describe("StudentLayout", () => {
  beforeEach(() => {
    sessionStorage.clear()
    mockUseAuth.mockReturnValue(makeAuthState())
    vi.stubEnv("VITE_USE_MOCK", "true")
    vi.spyOn(api, "getEvents").mockResolvedValue(
      SAMPLE_EVENTS.map((event) => ({ ...event }))
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("renders desktop and mobile nav controls cleanly even when Notification API is absent", async () => {
    vi.stubGlobal("Notification", undefined)

    renderLayout()

    expect(await screen.findByTestId("probe-rsvp-count")).toHaveTextContent(
      "10"
    )
    expect(
      screen.getAllByRole("link", { name: /discover/i }).length
    ).toBeGreaterThanOrEqual(2)
    expect(
      screen.getAllByRole("link", { name: /my events/i }).length
    ).toBeGreaterThanOrEqual(2)
    expect(
      screen.getByRole("button", { name: /profile\/alerts/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /notifications and profile/i })
    ).toBeInTheDocument()
  })

  it("opens Profile & Alerts dialog from Profile/Alerts button and logs out cleanly", async () => {
    const signOut = vi.fn().mockResolvedValue(undefined)
    mockUseAuth.mockReturnValue(makeAuthState({ signOut }))

    renderLayout()
    await screen.findByTestId("probe-rsvp-count")

    fireEvent.click(screen.getByRole("button", { name: /profile\/alerts/i }))
    expect(await screen.findByText("Aarav Menon")).toBeInTheDocument()
    expect(screen.getByText(/computer science/i)).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole("button", { name: /logout/i })[0])
    await waitFor(() => {
      expect(signOut).toHaveBeenCalledTimes(1)
    })
    expect(await screen.findByText("Login View")).toBeInTheDocument()
  })

  it("applies optimistic RSVP, blocks double-tap while pending, and rolls back on API failure", async () => {
    let rejectToggle!: (err: Error) => void
    const toastErrorSpy = vi.spyOn(toast, "error")
    const toggleSpy = vi.spyOn(api, "toggleRsvp").mockImplementation(
      () =>
        new Promise((_, reject) => {
          rejectToggle = reject
        })
    )

    renderLayout()
    await screen.findByTestId("probe-rsvp-count")

    const trigger = screen.getByRole("button", { name: /trigger rsvp/i })
    fireEvent.click(trigger)
    fireEvent.click(trigger)

    expect(toggleSpy).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId("probe-rsvp-count")).toHaveTextContent("11")
    expect(screen.getByTestId("probe-rsvp-state")).toHaveTextContent("going")
    expect(screen.getByTestId("probe-pending")).toHaveTextContent("pending")

    rejectToggle(new Error("Capacity reached"))

    await waitFor(() => {
      expect(screen.getByTestId("probe-pending")).toHaveTextContent("idle")
    })
    expect(screen.getByTestId("probe-rsvp-count")).toHaveTextContent("10")
    expect(screen.getByTestId("probe-rsvp-state")).toHaveTextContent("open")
    expect(toastErrorSpy).toHaveBeenCalledWith("Capacity reached")
  })

  it("blocks full events client-side before calling toggleRsvp", async () => {
    vi.spyOn(api, "getEvents").mockResolvedValue([
      {
        ...SAMPLE_EVENTS[0],
        max_capacity: 10,
        rsvp_count: 10,
        is_rsvped: false,
      },
    ])
    const toggleSpy = vi.spyOn(api, "toggleRsvp")
    const toastErrorSpy = vi.spyOn(toast, "error")

    renderLayout()
    await screen.findByTestId("probe-rsvp-count")

    fireEvent.click(screen.getByRole("button", { name: /trigger rsvp/i }))
    expect(toggleSpy).not.toHaveBeenCalled()
    expect(toastErrorSpy).toHaveBeenCalledWith(
      "This event is already at full capacity."
    )
  })

  it("keeps push setup retryable when permission is granted without saved subscription and enables only after persistence succeeds", async () => {
    const requestPermission = vi.fn().mockResolvedValue("granted")
    vi.stubGlobal("Notification", {
      permission: "default",
      requestPermission,
    })

    const saveSpy = vi
      .spyOn(api, "savePushSubscription")
      .mockRejectedValueOnce(new Error("Push backend offline"))
      .mockResolvedValueOnce(undefined)
    const toastErrorSpy = vi.spyOn(toast, "error")
    const toastSuccessSpy = vi.spyOn(toast, "success")

    renderLayout()
    await screen.findByTestId("probe-rsvp-count")

    fireEvent.click(screen.getByRole("button", { name: /profile\/alerts/i }))
    fireEvent.click(
      await screen.findByRole("button", { name: /enable push alerts/i })
    )

    await waitFor(() => {
      expect(toastErrorSpy).toHaveBeenCalledWith("Push backend offline")
    })
    expect(screen.queryByText("Enabled")).not.toBeInTheDocument()
    const retryBtn = screen.getByRole("button", {
      name: /retry push setup/i,
    })
    expect(retryBtn).toBeInTheDocument()

    fireEvent.click(retryBtn)
    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledTimes(2)
      expect(toastSuccessSpy).toHaveBeenCalledWith(
        "Campus push alerts enabled."
      )
    })
    expect(screen.getByText("Enabled")).toBeInTheDocument()
  })

  it("does not mark push alerts Enabled in live mode when permission is granted without service worker subscription", async () => {
    vi.stubEnv("VITE_USE_MOCK", "false")
    vi.stubGlobal("Notification", {
      permission: "granted",
      requestPermission: vi.fn().mockResolvedValue("granted"),
    })
    const saveSpy = vi.spyOn(api, "savePushSubscription")
    const toastInfoSpy = vi.spyOn(toast, "info")

    renderLayout()
    await screen.findByTestId("probe-rsvp-count")

    fireEvent.click(screen.getByRole("button", { name: /profile\/alerts/i }))
    expect(screen.queryByText("Enabled")).not.toBeInTheDocument()

    const retryBtn = screen.getByRole("button", { name: /retry push setup/i })
    fireEvent.click(retryBtn)

    await waitFor(() => {
      expect(toastInfoSpy).toHaveBeenCalledWith(
        expect.stringMatching(/push subscription is unavailable/i)
      )
    })
    expect(saveSpy).not.toHaveBeenCalled()
    expect(screen.queryByText("Enabled")).not.toBeInTheDocument()
  })

  it("fires a mock local test notification from Send Test Notification button", async () => {
    const showNotification = vi.fn().mockResolvedValue(undefined)
    const registration = {
      pushManager: {
        getSubscription: vi.fn().mockResolvedValue(null),
        subscribe: vi.fn(),
      },
      showNotification,
    }
    vi.stubGlobal("Notification", {
      permission: "granted",
      requestPermission: vi.fn().mockResolvedValue("granted"),
    })
    vi.stubGlobal("PushManager", function PushManager() {})
    vi.stubGlobal("navigator", {
      serviceWorker: {
        getRegistration: vi.fn().mockResolvedValue(registration),
        ready: Promise.resolve(registration),
      },
    })

    renderLayout()
    await screen.findByTestId("probe-rsvp-count")

    fireEvent.click(screen.getByRole("button", { name: /profile\/alerts/i }))
    fireEvent.click(
      await screen.findByRole("button", { name: /send test notification/i })
    )

    await waitFor(() => {
      expect(showNotification).toHaveBeenCalledTimes(1)
    })
  })
})
