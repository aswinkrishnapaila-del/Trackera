import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { MOCK_CURRENT_STUDENT, MOCK_EVENTS } from "@/lib/mockData"

async function loadMockApi() {
  return await import("@/lib/api")
}

async function resolveWithMockLatency<T>(promise: Promise<T>): Promise<T> {
  await vi.advanceTimersByTimeAsync(300)
  return await promise
}

describe("api (mock mode)", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetModules()
    vi.stubEnv("VITE_USE_MOCK", "true")
    vi.stubEnv("VITE_SUPABASE_URL", "")
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "")
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("simulates 300ms latency before resolving getEvents", async () => {
    const api = await loadMockApi()
    let settled = false

    const pending = api.getEvents().then((events) => {
      settled = true
      return events
    })

    await vi.advanceTimersByTimeAsync(299)
    expect(settled).toBe(false)

    await vi.advanceTimersByTimeAsync(1)
    const events = await pending

    expect(settled).toBe(true)
    expect(events).toHaveLength(6)
    expect(events[0].id).toBe(MOCK_EVENTS[0].id)
  })

  it("returns cloned events so external mutations do not corrupt mock store", async () => {
    const api = await loadMockApi()

    const first = await resolveWithMockLatency(api.getEvents())
    first[0].title = "Tampered Title"

    const second = await resolveWithMockLatency(api.getEvents())
    expect(second[0].title).toBe(MOCK_EVENTS[0].title)
  })

  it("fetches an event by id and throws 404 ApiError for unknown id", async () => {
    const api = await loadMockApi()

    const found = await resolveWithMockLatency(
      api.getEventById("evt-cultural-fest")
    )
    expect(found.title).toBe("Rhythm & Roots: Annual Cultural Night")

    const missingPromise = api.getEventById("evt-does-not-exist")
    const assertion = expect(missingPromise).rejects.toMatchObject({
      name: "ApiError",
      status: 404,
    })
    await vi.advanceTimersByTimeAsync(300)
    await assertion
  })

  it("creates, updates, and deletes events in memory", async () => {
    const api = await loadMockApi()

    const created = await resolveWithMockLatency(
      api.createEvent({
        title: "Open Source Campus Jam",
        description: "Weekend sprint fixing student tools.",
        category: "Tech",
        date: "2027-03-10",
        time: "10:00 AM",
        location: "CS Lab 104",
        organizer_name: "FOSS Club",
        max_capacity: 50,
      })
    )

    expect(created.id).toBeTruthy()
    expect(created.rsvp_count).toBe(0)
    expect(created.is_rsvped).toBe(false)

    const eventsAfterCreate = await resolveWithMockLatency(api.getEvents())
    expect(eventsAfterCreate).toHaveLength(7)

    const attendees = await resolveWithMockLatency(
      api.getEventAttendees(created.id)
    )
    expect(attendees).toEqual([])

    const updated = await resolveWithMockLatency(
      api.updateEvent(created.id, {
        title: "Open Source Campus Jam v2",
        location: "Auditorium B",
      })
    )
    expect(updated.title).toBe("Open Source Campus Jam v2")
    expect(updated.location).toBe("Auditorium B")
    expect(updated.category).toBe("Tech")

    const cleared = await resolveWithMockLatency(
      api.updateEvent(created.id, {
        max_capacity: null,
        poster_url: null,
      })
    )
    expect(cleared.max_capacity).toBeUndefined()
    expect(cleared.poster_url).toBeUndefined()

    await resolveWithMockLatency(api.deleteEvent(created.id))

    const eventsAfterDelete = await resolveWithMockLatency(api.getEvents())
    expect(eventsAfterDelete).toHaveLength(6)

    const deletedPromise = api.getEventById(created.id)
    const assertion = expect(deletedPromise).rejects.toMatchObject({
      status: 404,
    })
    await vi.advanceTimersByTimeAsync(300)
    await assertion
  })

  it("throws 404 when updating, deleting, or querying attendees for unknown event", async () => {
    const api = await loadMockApi()

    const updateAssertion = expect(
      api.updateEvent("missing-id", { title: "New" })
    ).rejects.toMatchObject({ status: 404 })
    await vi.advanceTimersByTimeAsync(300)
    await updateAssertion

    const deleteAssertion = expect(
      api.deleteEvent("missing-id")
    ).rejects.toMatchObject({ status: 404 })
    await vi.advanceTimersByTimeAsync(300)
    await deleteAssertion

    const attendeesAssertion = expect(
      api.getEventAttendees("missing-id")
    ).rejects.toMatchObject({ status: 404 })
    await vi.advanceTimersByTimeAsync(300)
    await attendeesAssertion

    const rsvpAssertion = expect(
      api.toggleRsvp("missing-id", false)
    ).rejects.toMatchObject({ status: 404 })
    await vi.advanceTimersByTimeAsync(300)
    await rsvpAssertion
  })

  it("toggles RSVP on and off and keeps rsvp_count and attendees synchronized", async () => {
    const api = await loadMockApi()

    const before = await resolveWithMockLatency(
      api.getEventById("evt-cultural-fest")
    )
    expect(before.is_rsvped).toBe(false)

    const rsvpOn = await resolveWithMockLatency(
      api.toggleRsvp("evt-cultural-fest", false)
    )
    expect(rsvpOn).toEqual({
      event_id: "evt-cultural-fest",
      is_rsvped: true,
      rsvp_count: before.rsvp_count + 1,
    })

    const attendeesAfterRsvp = await resolveWithMockLatency(
      api.getEventAttendees("evt-cultural-fest")
    )
    expect(
      attendeesAfterRsvp.some((a) => a.student_id === MOCK_CURRENT_STUDENT.id)
    ).toBe(true)

    const rsvpOff = await resolveWithMockLatency(
      api.toggleRsvp("evt-cultural-fest", true)
    )
    expect(rsvpOff).toEqual({
      event_id: "evt-cultural-fest",
      is_rsvped: false,
      rsvp_count: before.rsvp_count,
    })

    const attendeesAfterCancel = await resolveWithMockLatency(
      api.getEventAttendees("evt-cultural-fest")
    )
    expect(
      attendeesAfterCancel.some((a) => a.student_id === MOCK_CURRENT_STUDENT.id)
    ).toBe(false)
  })

  it("rejects RSVP with 409 when event has reached max_capacity", async () => {
    const api = await loadMockApi()

    const fullEvent = await resolveWithMockLatency(
      api.getEventById("evt-sports-cup")
    )
    expect(fullEvent.rsvp_count).toBe(fullEvent.max_capacity)

    const overCapPromise = api.toggleRsvp("evt-sports-cup", false)
    const assertion = expect(overCapPromise).rejects.toMatchObject({
      name: "ApiError",
      status: 409,
    })
    await vi.advanceTimersByTimeAsync(300)
    await assertion

    const unchanged = await resolveWithMockLatency(
      api.getEventById("evt-sports-cup")
    )
    expect(unchanged.rsvp_count).toBe(fullEvent.rsvp_count)
    expect(unchanged.is_rsvped).toBe(false)

    const attendeesAfter = await resolveWithMockLatency(
      api.getEventAttendees("evt-sports-cup")
    )
    expect(
      attendeesAfter.some((a) => a.student_id === MOCK_CURRENT_STUDENT.id)
    ).toBe(false)
  })

  it("saves push subscriptions and dispatches push broadcasts with validation", async () => {
    const api = await loadMockApi()

    await resolveWithMockLatency(
      api.savePushSubscription({
        endpoint: "https://push.example.test/sub-1",
        keys: { p256dh: "key1", auth: "auth1" },
      })
    )
    await resolveWithMockLatency(
      api.savePushSubscription({
        endpoint: "https://push.example.test/sub-1",
        keys: { p256dh: "key1", auth: "auth1" },
      })
    )
    await resolveWithMockLatency(
      api.savePushSubscription({
        endpoint: "https://push.example.test/sub-2",
        keys: { p256dh: "key2", auth: "auth2" },
      })
    )

    const result = await resolveWithMockLatency(
      api.sendPushBroadcast({
        event_id: "evt-tech-hackathon",
        title: "Room Change Notice",
        body: "Check-in starts at Hall A at 8:30 AM.",
        url: "/student/events/evt-tech-hackathon",
      })
    )
    expect(result).toEqual({
      success: true,
      sent_count: 2,
      payload: {
        event_id: "evt-tech-hackathon",
        title: "Room Change Notice",
        body: "Check-in starts at Hall A at 8:30 AM.",
        url: "/student/events/evt-tech-hackathon",
      },
    })

    const badBroadcast = api.sendPushBroadcast({
      title: "   ",
      body: "Missing title",
    })
    const badAssertion = expect(badBroadcast).rejects.toMatchObject({
      status: 400,
    })
    await vi.advanceTimersByTimeAsync(300)
    await badAssertion

    const missingEventBroadcast = api.sendPushBroadcast({
      event_id: "evt-unknown",
      title: "Alert",
      body: "Body text",
    })
    const missingAssertion = expect(
      missingEventBroadcast
    ).rejects.toMatchObject({
      status: 404,
    })
    await vi.advanceTimersByTimeAsync(300)
    await missingAssertion
  })
})
