import { describe, expect, it } from "vitest"

import type { EventCategory } from "@/types"
import {
  MOCK_ATTENDEES,
  MOCK_CURRENT_INSTITUTION,
  MOCK_CURRENT_STUDENT,
  MOCK_EVENTS,
  createInitialMockState,
} from "@/lib/mockData"

const ALL_CATEGORIES: EventCategory[] = [
  "Tech",
  "Cultural",
  "Sports",
  "Workshop",
  "Seminar",
]

describe("mockData", () => {
  it("provides 6 unique campus events spanning all 5 categories", () => {
    expect(MOCK_EVENTS).toHaveLength(6)

    const ids = new Set(MOCK_EVENTS.map((event) => event.id))
    expect(ids.size).toBe(6)

    const categories = new Set(MOCK_EVENTS.map((event) => event.category))
    for (const category of ALL_CATEGORIES) {
      expect(categories.has(category)).toBe(true)
    }
  })

  it("populates valid Unsplash poster URLs, metadata, and capacity invariants", () => {
    for (const event of MOCK_EVENTS) {
      expect(event.title.trim().length).toBeGreaterThan(0)
      expect(event.description.trim().length).toBeGreaterThan(0)
      expect(event.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(event.time.trim().length).toBeGreaterThan(0)
      expect(event.location.trim().length).toBeGreaterThan(0)
      expect(event.organizer_name.trim().length).toBeGreaterThan(0)
      expect(event.created_by.trim().length).toBeGreaterThan(0)
      expect(event.poster_url).toMatch(/^https:\/\/images\.unsplash\.com\//)
      expect(event.rsvp_count).toBeGreaterThanOrEqual(0)

      if (event.max_capacity !== undefined) {
        expect(event.rsvp_count).toBeLessThanOrEqual(event.max_capacity)
      }
    }
  })

  it("provides mock attendees for every event and aligns pre-RSVPed events with mock student", () => {
    expect(MOCK_CURRENT_STUDENT.role).toBe("student")
    expect(MOCK_CURRENT_INSTITUTION.role).toBe("institution")

    for (const event of MOCK_EVENTS) {
      const attendees = MOCK_ATTENDEES[event.id]
      expect(attendees).toBeDefined()
      expect(attendees.length).toBeGreaterThan(0)

      const rsvpIds = new Set(attendees.map((attendee) => attendee.rsvp_id))
      expect(rsvpIds.size).toBe(attendees.length)

      const hasCurrentStudent = attendees.some(
        (attendee) => attendee.student_id === MOCK_CURRENT_STUDENT.id
      )
      expect(hasCurrentStudent).toBe(Boolean(event.is_rsvped))
    }
  })

  it("returns deep-cloned state from createInitialMockState without leaking mutations", () => {
    const first = createInitialMockState()
    const second = createInitialMockState()

    const firstEventId = first.events[0].id
    const originalTitle = MOCK_EVENTS[0].title
    const originalAttendeeCount = MOCK_ATTENDEES[firstEventId].length

    first.events[0].title = "Mutated Event Title"
    first.attendeesByEvent[firstEventId].push({
      rsvp_id: "rsvp-temp",
      student_id: "student-temp",
      full_name: "Temp Student",
      email: "temp@campus.edu",
      department: "CSE",
      rsvped_at: "2026-12-25T10:00:00Z",
    })

    expect(MOCK_EVENTS[0].title).toBe(originalTitle)
    expect(MOCK_ATTENDEES[firstEventId]).toHaveLength(originalAttendeeCount)
    expect(second.events[0].title).toBe(originalTitle)
    expect(second.attendeesByEvent[firstEventId]).toHaveLength(
      originalAttendeeCount
    )
  })
})
