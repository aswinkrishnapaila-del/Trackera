import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import type { User } from "@supabase/supabase-js"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { AdminOutletContext } from "@/components/admin/AdminLayout"
import type { AuthContextValue } from "@/context/AuthContext"
import * as api from "@/lib/api"
import { EventForm } from "@/pages/admin/EventForm"
import type { CampusEvent } from "@/types"

const mockUseAuth = vi.fn<() => AuthContextValue>()
const mockUseAdminEvents = vi.fn<() => AdminOutletContext>()
const mockStorageUpload = vi.fn()
const mockStorageGetPublicUrl = vi.fn()
const mockStorageFrom = vi.fn(() => ({
  upload: mockStorageUpload,
  getPublicUrl: mockStorageGetPublicUrl,
}))

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}))

vi.mock("@/components/admin/AdminLayout", () => ({
  useAdminEvents: () => mockUseAdminEvents(),
}))

vi.mock("@/lib/supabase", () => ({
  supabase: {
    storage: {
      from: mockStorageFrom,
    },
  },
}))

const EXISTING_EVENT: CampusEvent = {
  id: "evt-edit-1",
  title: "Robotics Showcase",
  description: "Autonomous rover demos across the atrium.",
  category: "Tech",
  date: "2027-03-10",
  time: "01:30 PM",
  location: "Engineering Quad",
  organizer_name: "Robotics Guild",
  poster_url: "https://images.unsplash.com/photo-1518770660439-4636190af475",
  max_capacity: 120,
  rsvp_count: 35,
  created_by: "inst-01",
}

function makeAuthState(): AuthContextValue {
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
    signOut: vi.fn(),
    switchMockRole: vi.fn(),
  }
}

function makeAdminContext(
  overrides: Partial<AdminOutletContext> = {}
): AdminOutletContext {
  return {
    events: [EXISTING_EVENT],
    loading: false,
    error: null,
    reloadEvents: vi.fn().mockResolvedValue(undefined),
    addOrReplaceEvent: vi.fn(),
    removeEvent: vi.fn(),
    ...overrides,
  }
}

function renderEventForm(initialEntry = "/admin/create") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/admin" element={<div>Admin Dashboard View</div>} />
        <Route path="/admin/create" element={<EventForm />} />
        <Route path="/admin/edit/:id" element={<EventForm />} />
      </Routes>
    </MemoryRouter>
  )
}

describe("EventForm", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv("VITE_USE_MOCK", "true")
    mockUseAuth.mockReturnValue(makeAuthState())
    mockUseAdminEvents.mockReturnValue(makeAdminContext())
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it("creates an event in mock mode with URL.createObjectURL poster preview and navigates back to /admin", async () => {
    const addOrReplaceEvent = vi.fn()
    mockUseAdminEvents.mockReturnValue(makeAdminContext({ addOrReplaceEvent }))
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:mock-created-poster")
    const createSpy = vi.spyOn(api, "createEvent").mockResolvedValue({
      ...EXISTING_EVENT,
      id: "evt-new-1",
      title: "Figma Prototyping Clinic",
      category: "Workshop",
      poster_url: "blob:mock-created-poster",
      rsvp_count: 0,
    })
    const toastSuccess = vi.spyOn(toast, "success")

    renderEventForm("/admin/create")

    fireEvent.change(screen.getByLabelText(/event title/i), {
      target: { value: "Figma Prototyping Clinic" },
    })

    fireEvent.click(screen.getByRole("combobox", { name: /category/i }))
    fireEvent.click(await screen.findByRole("option", { name: "Workshop" }))

    fireEvent.change(screen.getByLabelText(/^date$/i), {
      target: { value: "2027-04-12" },
    })
    fireEvent.change(screen.getByLabelText(/^time$/i), {
      target: { value: "03:00 PM" },
    })
    fireEvent.change(screen.getByLabelText(/location/i), {
      target: { value: "Design Studio 101" },
    })
    fireEvent.change(screen.getByLabelText(/max capacity/i), {
      target: { value: "80" },
    })
    fireEvent.change(screen.getByLabelText(/description/i), {
      target: { value: "Interactive design token clinic." },
    })

    const posterFile = new File([new Uint8Array(256)], "clinic.png", {
      type: "image/png",
    })
    fireEvent.change(screen.getByLabelText(/poster image/i), {
      target: { files: [posterFile] },
    })

    expect(createObjectURL).toHaveBeenCalledWith(posterFile)
    expect(screen.getByAltText(/poster preview/i)).toHaveAttribute(
      "src",
      "blob:mock-created-poster"
    )

    fireEvent.click(screen.getByRole("button", { name: /publish event/i }))

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        title: "Figma Prototyping Clinic",
        category: "Workshop",
        organizer_name: "Northbridge Institute",
        date: "2027-04-12",
        time: "03:00 PM",
        location: "Design Studio 101",
        max_capacity: 80,
        description: "Interactive design token clinic.",
        poster_url: "blob:mock-created-poster",
        created_by: "inst-01",
      })
    })
    expect(addOrReplaceEvent).toHaveBeenCalledTimes(1)
    expect(toastSuccess).toHaveBeenCalled()
    expect(await screen.findByText("Admin Dashboard View")).toBeInTheDocument()
  })

  it("uploads poster to Supabase Storage bucket event-posters in live mode", async () => {
    vi.stubEnv("VITE_USE_MOCK", "false")
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:temp-preview")
    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {})
    mockStorageUpload.mockResolvedValue({
      data: {
        id: "1",
        path: "posters/live-banner.png",
        fullPath: "event-posters/posters/live-banner.png",
      },
      error: null,
    })
    mockStorageGetPublicUrl.mockReturnValue({
      data: {
        publicUrl: "https://cdn.trackera.test/posters/live-banner.png",
      },
    })
    const createSpy = vi.spyOn(api, "createEvent").mockResolvedValue({
      ...EXISTING_EVENT,
      id: "evt-live-1",
      poster_url: "https://cdn.trackera.test/posters/live-banner.png",
    })

    renderEventForm("/admin/create")

    fireEvent.change(screen.getByLabelText(/event title/i), {
      target: { value: "AI Research Symposium" },
    })
    fireEvent.change(screen.getByLabelText(/^date$/i), {
      target: { value: "2027-05-01" },
    })
    fireEvent.change(screen.getByLabelText(/^time$/i), {
      target: { value: "10:00 AM" },
    })
    fireEvent.change(screen.getByLabelText(/location/i), {
      target: { value: "Main Auditorium" },
    })
    fireEvent.change(screen.getByLabelText(/description/i), {
      target: { value: "Faculty and student paper talks." },
    })

    const posterFile = new File([new Uint8Array(512)], "symposium.png", {
      type: "image/png",
    })
    fireEvent.change(screen.getByLabelText(/poster image/i), {
      target: { files: [posterFile] },
    })

    fireEvent.click(screen.getByRole("button", { name: /publish event/i }))

    await waitFor(() => {
      expect(mockStorageFrom).toHaveBeenCalledWith("event-posters")
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "AI Research Symposium",
          poster_url: "https://cdn.trackera.test/posters/live-banner.png",
        })
      )
    })
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:temp-preview")
  })

  it("loads an event via getEventById in Edit mode when absent from context and calls updateEvent", async () => {
    const addOrReplaceEvent = vi.fn()
    mockUseAdminEvents.mockReturnValue(
      makeAdminContext({ events: [], addOrReplaceEvent })
    )
    const getSpy = vi
      .spyOn(api, "getEventById")
      .mockResolvedValue({ ...EXISTING_EVENT })
    const updateSpy = vi.spyOn(api, "updateEvent").mockResolvedValue({
      ...EXISTING_EVENT,
      title: "Robotics Expo 2027",
      location: "North Hall",
    })

    renderEventForm("/admin/edit/evt-edit-1")

    const titleInput = await screen.findByLabelText(/event title/i)
    expect(titleInput).toHaveValue("Robotics Showcase")
    expect(getSpy).toHaveBeenCalledWith("evt-edit-1")
    expect(screen.getByLabelText(/max capacity/i)).toHaveValue(120)

    fireEvent.change(titleInput, { target: { value: "Robotics Expo 2027" } })
    fireEvent.change(screen.getByLabelText(/location/i), {
      target: { value: "North Hall" },
    })
    fireEvent.click(screen.getByRole("button", { name: /save changes/i }))

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        "evt-edit-1",
        expect.objectContaining({
          title: "Robotics Expo 2027",
          location: "North Hall",
        })
      )
    })
    expect(addOrReplaceEvent).toHaveBeenCalledTimes(1)
    expect(await screen.findByText("Admin Dashboard View")).toBeInTheDocument()
  })

  it("shows inline validation errors on blank required fields or invalid files", async () => {
    const createSpy = vi.spyOn(api, "createEvent")

    renderEventForm("/admin/create")

    const invalidFile = new File(["pdf"], "notes.pdf", {
      type: "application/pdf",
    })
    fireEvent.change(screen.getByLabelText(/poster image/i), {
      target: { files: [invalidFile] },
    })
    expect(await screen.findByRole("alert")).toHaveTextContent(/image/i)

    fireEvent.click(screen.getByRole("button", { name: /publish event/i }))
    expect(await screen.findByRole("alert")).toHaveTextContent(/required/i)
    expect(createSpy).not.toHaveBeenCalled()
  })

  it("sends null for cleared max_capacity and removed poster_url in Edit mode", async () => {
    const updateSpy = vi.spyOn(api, "updateEvent").mockResolvedValue({
      ...EXISTING_EVENT,
      max_capacity: undefined,
      poster_url: undefined,
    })

    renderEventForm("/admin/edit/evt-edit-1")

    expect(await screen.findByLabelText(/event title/i)).toHaveValue(
      "Robotics Showcase"
    )
    fireEvent.click(screen.getByRole("button", { name: /remove poster/i }))
    fireEvent.change(screen.getByLabelText(/max capacity/i), {
      target: { value: "" },
    })
    fireEvent.click(screen.getByRole("button", { name: /save changes/i }))

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        "evt-edit-1",
        expect.objectContaining({
          max_capacity: null,
          poster_url: null,
        })
      )
    })
  })

  it("reuses uploaded public URL without duplicate Supabase upload when createEvent fails and retries", async () => {
    vi.stubEnv("VITE_USE_MOCK", "false")
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:temp-preview")
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})
    mockStorageUpload.mockResolvedValue({
      data: {
        id: "1",
        path: "posters/live-banner.png",
        fullPath: "event-posters/posters/live-banner.png",
      },
      error: null,
    })
    mockStorageGetPublicUrl.mockReturnValue({
      data: {
        publicUrl: "https://cdn.trackera.test/posters/live-banner.png",
      },
    })
    const createSpy = vi
      .spyOn(api, "createEvent")
      .mockRejectedValueOnce(new Error("Temporary save error"))
      .mockResolvedValueOnce({
        ...EXISTING_EVENT,
        id: "evt-live-retry",
        poster_url: "https://cdn.trackera.test/posters/live-banner.png",
      })

    renderEventForm("/admin/create")

    fireEvent.change(screen.getByLabelText(/event title/i), {
      target: { value: "Retry Symposium" },
    })
    fireEvent.change(screen.getByLabelText(/^date$/i), {
      target: { value: "2027-05-01" },
    })
    fireEvent.change(screen.getByLabelText(/^time$/i), {
      target: { value: "10:00 AM" },
    })
    fireEvent.change(screen.getByLabelText(/location/i), {
      target: { value: "Main Auditorium" },
    })
    fireEvent.change(screen.getByLabelText(/description/i), {
      target: { value: "Testing retry safety." },
    })
    const posterFile = new File([new Uint8Array(512)], "retry.png", {
      type: "image/png",
    })
    fireEvent.change(screen.getByLabelText(/poster image/i), {
      target: { files: [posterFile] },
    })

    fireEvent.click(screen.getByRole("button", { name: /publish event/i }))
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /temporary save error/i
    )
    expect(screen.getByAltText(/poster preview/i)).toHaveAttribute(
      "src",
      "https://cdn.trackera.test/posters/live-banner.png"
    )

    fireEvent.click(screen.getByRole("button", { name: /publish event/i }))
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(2)
    })
    expect(mockStorageUpload).toHaveBeenCalledTimes(1)
    expect(createSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        poster_url: "https://cdn.trackera.test/posters/live-banner.png",
      })
    )
  })
})
