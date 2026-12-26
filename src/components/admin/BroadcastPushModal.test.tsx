import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { BroadcastPushModal } from "@/components/admin/BroadcastPushModal"
import * as api from "@/lib/api"
import type { CampusEvent, PushBroadcastResult } from "@/types"

const EVENT_TARGET: CampusEvent = {
  id: "evt-push-1",
  title: "HackCampus 2027",
  description: "24-hour civic tech sprint",
  category: "Tech",
  date: "2027-01-18",
  time: "09:00 AM",
  location: "Hall A",
  organizer_name: "ACM",
  rsvp_count: 142,
  created_by: "inst-01",
}

describe("BroadcastPushModal", () => {
  beforeEach(() => {
    vi.spyOn(api, "sendPushBroadcast").mockResolvedValue({
      success: true,
      sent_count: 18,
      payload: {
        title: "Room Change",
        body: "Doors open early.",
        url: "/student",
      },
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("updates the live mobile preview in real time and sends a campus-wide broadcast", async () => {
    const onOpenChange = vi.fn()
    const toastSuccess = vi.spyOn(toast, "success")

    render(<BroadcastPushModal open onOpenChange={onOpenChange} />)

    const titleInput = screen.getByLabelText(/notification title/i)
    const bodyInput = screen.getByLabelText(/message body/i)
    const urlInput = screen.getByLabelText(/target url/i)

    expect(urlInput).toHaveValue("/student")

    fireEvent.change(titleInput, { target: { value: "Weather Update" } })
    fireEvent.change(bodyInput, {
      target: { value: "Evening concert shifted indoors to Auditorium." },
    })

    const preview = screen.getByTestId("push-mobile-preview")
    expect(within(preview).getByText("Weather Update")).toBeInTheDocument()
    expect(
      within(preview).getByText(
        "Evening concert shifted indoors to Auditorium."
      )
    ).toBeInTheDocument()
    expect(within(preview).getByText(/\/student/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /send broadcast/i }))

    await waitFor(() => {
      expect(api.sendPushBroadcast).toHaveBeenCalledWith({
        title: "Weather Update",
        body: "Evening concert shifted indoors to Auditorium.",
        url: "/student",
      })
    })
    expect(toastSuccess).toHaveBeenCalled()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("validates blank fields, attaches event_id for event broadcasts, and surfaces API errors", async () => {
    const broadcastSpy = vi
      .spyOn(api, "sendPushBroadcast")
      .mockRejectedValueOnce(new Error("Push gateway unavailable"))
    const toastError = vi.spyOn(toast, "error")

    render(
      <BroadcastPushModal event={EVENT_TARGET} open onOpenChange={vi.fn()} />
    )

    const titleInput = screen.getByLabelText(/notification title/i)
    const bodyInput = screen.getByLabelText(/message body/i)

    expect(titleInput).toHaveValue("HackCampus 2027")

    fireEvent.click(screen.getByRole("button", { name: /send broadcast/i }))
    expect(await screen.findByRole("alert")).toHaveTextContent(/required/i)
    expect(broadcastSpy).not.toHaveBeenCalled()

    fireEvent.change(bodyInput, {
      target: { value: "Check-in desks are live in Hall A." },
    })
    fireEvent.click(screen.getByRole("button", { name: /send broadcast/i }))

    await waitFor(() => {
      expect(broadcastSpy).toHaveBeenCalledWith({
        event_id: "evt-push-1",
        title: "HackCampus 2027",
        body: "Check-in desks are live in Hall A.",
        url: "/student",
      })
    })
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /push gateway unavailable/i
    )
    expect(toastError).toHaveBeenCalledWith("Push gateway unavailable")
  })

  it("rejects unsafe target URLs and blocks dismissal while sending", async () => {
    let resolvePush!: (value: PushBroadcastResult) => void
    const broadcastSpy = vi.spyOn(api, "sendPushBroadcast").mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePush = resolve
        })
    )
    const onOpenChange = vi.fn()

    render(<BroadcastPushModal open onOpenChange={onOpenChange} />)

    fireEvent.change(screen.getByLabelText(/notification title/i), {
      target: { value: "Safety Check" },
    })
    fireEvent.change(screen.getByLabelText(/message body/i), {
      target: { value: "Testing URL validation." },
    })
    fireEvent.change(screen.getByLabelText(/target url/i), {
      target: { value: "javascript:alert(1)" },
    })
    fireEvent.click(screen.getByRole("button", { name: /send broadcast/i }))

    expect(await screen.findByRole("alert")).toHaveTextContent(/target url/i)
    expect(broadcastSpy).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(/target url/i), {
      target: { value: "//evil.example/phish" },
    })
    fireEvent.click(screen.getByRole("button", { name: /send broadcast/i }))
    expect(await screen.findByRole("alert")).toHaveTextContent(/target url/i)
    expect(broadcastSpy).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(/target url/i), {
      target: { value: "/\\evil.example/phish" },
    })
    fireEvent.click(screen.getByRole("button", { name: /send broadcast/i }))
    expect(await screen.findByRole("alert")).toHaveTextContent(/target url/i)
    expect(broadcastSpy).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(/target url/i), {
      target: { value: "/student/my-events" },
    })
    fireEvent.click(screen.getByRole("button", { name: /send broadcast/i }))

    await waitFor(() => {
      expect(broadcastSpy).toHaveBeenCalledTimes(1)
    })

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })
    expect(onOpenChange).not.toHaveBeenCalledWith(false)

    resolvePush({
      success: true,
      sent_count: 5,
      payload: {
        title: "Safety Check",
        body: "Testing URL validation.",
        url: "/student/my-events",
      },
    })
    await waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledWith(false)
    })
  })
})
