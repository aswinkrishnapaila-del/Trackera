import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import type { CampusEvent } from "@/types"
import { EventDetailModal } from "@/components/student/EventDetailModal"

const SAMPLE_EVENT: CampusEvent = {
  id: "evt-modal-1",
  title: "Design Systems Lab",
  description:
    "Full workshop covering component tokens, responsive layouts, and Figma handoff.",
  category: "Workshop",
  date: "2027-02-09",
  time: "02:00 PM",
  location: "Design Studio 302",
  organizer_name: "Product & UX Collective",
  poster_url: "https://images.unsplash.com/photo-1531403009284-440f080d1e12",
  max_capacity: 100,
  rsvp_count: 42,
  is_rsvped: false,
  created_by: "inst-01",
}

describe("EventDetailModal", () => {
  it("displays full description, venue, organizer, capacity indicator, and toggles RSVP", () => {
    const onToggleRsvp = vi.fn()

    render(
      <EventDetailModal
        event={SAMPLE_EVENT}
        open
        onOpenChange={vi.fn()}
        onToggleRsvp={onToggleRsvp}
      />
    )

    expect(
      screen.getByRole("heading", { name: "Design Systems Lab" })
    ).toBeInTheDocument()
    const categoryBadge = screen.getByText("Workshop")
    expect(categoryBadge.parentElement?.className).toContain("bg-background/90")
    expect(
      screen.getByRole("button", { name: /^close$/i }).className
    ).toContain("bg-background/90")
    expect(
      screen.getByText(/component tokens, responsive layouts/i)
    ).toBeInTheDocument()
    expect(screen.getByText("Design Studio 302")).toBeInTheDocument()
    expect(screen.getByText("Product & UX Collective")).toBeInTheDocument()
    expect(screen.getByText("42 / 100 spots filled")).toBeInTheDocument()

    const rsvpBtn = screen.getByRole("button", { name: /rsvp to event/i })
    fireEvent.click(rsvpBtn)
    expect(onToggleRsvp).toHaveBeenCalledWith(SAMPLE_EVENT)
  })

  it("handles Going state and missing capacity gracefully", () => {
    render(
      <EventDetailModal
        event={{ ...SAMPLE_EVENT, max_capacity: undefined, is_rsvped: true }}
        open
        onOpenChange={vi.fn()}
        onToggleRsvp={vi.fn()}
      />
    )

    expect(screen.getByText(/42 going/i)).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /cancel rsvp/i })
    ).toBeInTheDocument()
  })
})
