import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import type { CampusEvent } from "@/types"
import { EventCard } from "@/components/student/EventCard"

const BASE_EVENT: CampusEvent = {
  id: "evt-1",
  title: "HackCampus 2027",
  description: "24-hour civic tech sprint",
  category: "Tech",
  date: "2027-01-18",
  time: "09:00 AM",
  location: "Innovation Commons, Hall A",
  organizer_name: "ACM Student Chapter",
  poster_url: "https://images.unsplash.com/photo-1504384308090-c894fdcc538d",
  max_capacity: 150,
  rsvp_count: 142,
  is_rsvped: false,
  created_by: "inst-01",
}

describe("EventCard", () => {
  it("renders event metadata, poster image, badge, and RSVP count", () => {
    render(
      <EventCard event={BASE_EVENT} onSelect={vi.fn()} onToggleRsvp={vi.fn()} />
    )

    expect(screen.getByText("HackCampus 2027")).toBeInTheDocument()
    const categoryBadge = screen.getByText("Tech")
    expect(categoryBadge).toBeInTheDocument()
    expect(categoryBadge.parentElement?.className).toContain("bg-background/90")
    expect(screen.getByText(/2027-01-18/)).toBeInTheDocument()
    expect(screen.getByText(/09:00 AM/)).toBeInTheDocument()
    expect(screen.getByText("Innovation Commons, Hall A")).toBeInTheDocument()
    expect(screen.getByText("ACM Student Chapter")).toBeInTheDocument()
    expect(screen.getByText(/142\s*\/\s*150/)).toBeInTheDocument()
    expect(
      screen.getByRole("img", { name: "HackCampus 2027" })
    ).toHaveAttribute("src", BASE_EVENT.poster_url)
  })

  it("renders graceful gradient fallback when poster_url is missing or image fails to load", () => {
    const { rerender } = render(
      <EventCard
        event={{ ...BASE_EVENT, poster_url: undefined }}
        onSelect={vi.fn()}
        onToggleRsvp={vi.fn()}
      />
    )

    expect(screen.queryByRole("img")).not.toBeInTheDocument()
    expect(screen.getByTestId("event-poster-fallback")).toBeInTheDocument()

    rerender(
      <EventCard event={BASE_EVENT} onSelect={vi.fn()} onToggleRsvp={vi.fn()} />
    )
    fireEvent.error(screen.getByRole("img", { name: "HackCampus 2027" }))
    expect(screen.getByTestId("event-poster-fallback")).toBeInTheDocument()
  })

  it("separates card selection from RSVP button clicks without nested buttons", () => {
    const onSelect = vi.fn()
    const onToggleRsvp = vi.fn()

    const { container } = render(
      <EventCard
        event={BASE_EVENT}
        onSelect={onSelect}
        onToggleRsvp={onToggleRsvp}
      />
    )

    expect(container.querySelector("button button")).toBeNull()

    const rsvpButton = screen.getByRole("button", { name: /^rsvp$/i })
    fireEvent.click(rsvpButton)
    expect(onToggleRsvp).toHaveBeenCalledWith(BASE_EVENT)
    expect(onSelect).not.toHaveBeenCalled()

    fireEvent.click(screen.getByText("HackCampus 2027"))
    expect(onSelect).toHaveBeenCalledWith(BASE_EVENT)
  })

  it("renders Going ✓, Full, and Updating pending states accurately", () => {
    const { rerender } = render(
      <EventCard
        event={{ ...BASE_EVENT, is_rsvped: true }}
        onSelect={vi.fn()}
        onToggleRsvp={vi.fn()}
      />
    )
    const goingBtn = screen.getByRole("button", { name: /going/i })
    expect(goingBtn).toHaveTextContent("Going ✓")
    expect(goingBtn).toHaveAttribute("aria-pressed", "true")

    rerender(
      <EventCard
        event={{
          ...BASE_EVENT,
          max_capacity: 64,
          rsvp_count: 64,
          is_rsvped: false,
        }}
        onSelect={vi.fn()}
        onToggleRsvp={vi.fn()}
      />
    )
    expect(screen.getByRole("button", { name: /full/i })).toBeDisabled()

    rerender(
      <EventCard
        event={BASE_EVENT}
        isPending
        onSelect={vi.fn()}
        onToggleRsvp={vi.fn()}
      />
    )
    expect(screen.getByRole("button", { name: /updating/i })).toBeDisabled()
  })
})
