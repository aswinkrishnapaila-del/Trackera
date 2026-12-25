import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { AuthError, type Session } from "@supabase/supabase-js"

async function loadLiveModules() {
  const [api, supabaseModule] = await Promise.all([
    import("@/lib/api"),
    import("@/lib/supabase"),
  ])
  return { api, supabase: supabaseModule.supabase }
}

function mockSession(
  supabase: Awaited<ReturnType<typeof loadLiveModules>>["supabase"],
  accessToken: string | null
) {
  if (accessToken) {
    const session = { access_token: accessToken } as unknown as Session
    return vi.spyOn(supabase.auth, "getSession").mockResolvedValue({
      data: { session },
      error: null,
    })
  }

  return vi.spyOn(supabase.auth, "getSession").mockResolvedValue({
    data: { session: null },
    error: null,
  })
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

describe("api (live mode)", () => {
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>

  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv("VITE_USE_MOCK", "false")
    vi.stubEnv("VITE_API_BASE_URL", "http://localhost:8000/")
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co")
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-anon-key")
    fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal("fetch", fetchMock)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("calls GET /events with trailing-slash-normalized base URL and Bearer JWT", async () => {
    const { api, supabase } = await loadLiveModules()
    mockSession(supabase, "jwt-token-123")
    fetchMock.mockResolvedValueOnce(jsonResponse([]))

    const events = await api.getEvents()

    expect(events).toEqual([])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("http://localhost:8000/events")
    expect(init?.method).toBe("GET")
    expect(new Headers(init?.headers).get("Authorization")).toBe(
      "Bearer jwt-token-123"
    )
  })

  it("allows public GET /events and GET /events/:id without Authorization when signed out or session errors", async () => {
    const { api, supabase } = await loadLiveModules()
    mockSession(supabase, null)
    fetchMock.mockResolvedValueOnce(jsonResponse([]))

    await api.getEvents()
    expect(
      new Headers(fetchMock.mock.calls[0][1]?.headers).get("Authorization")
    ).toBeNull()

    vi.spyOn(supabase.auth, "getSession").mockResolvedValueOnce({
      data: { session: null },
      error: new AuthError("Invalid refresh token", 401),
    })
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: "evt-1",
        title: "Public Event",
        description: "Desc",
        category: "Tech",
        date: "2027-01-10",
        time: "10:00 AM",
        location: "Hall 1",
        organizer_name: "Org",
        rsvp_count: 1,
        created_by: "inst-01",
      })
    )

    const event = await api.getEventById("evt-1")
    expect(event.id).toBe("evt-1")
    expect(
      new Headers(fetchMock.mock.calls[1][1]?.headers).get("Authorization")
    ).toBeNull()
  })

  it("calls GET /events/:id with URL-encoded event ID", async () => {
    const { api, supabase } = await loadLiveModules()
    mockSession(supabase, "jwt-token-123")
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: "evt/1",
        title: "Encoded Event",
        description: "Desc",
        category: "Tech",
        date: "2027-01-10",
        time: "10:00 AM",
        location: "Hall 1",
        organizer_name: "Org",
        rsvp_count: 1,
        created_by: "inst-01",
      })
    )

    const event = await api.getEventById("evt/1")

    expect(event.id).toBe("evt/1")
    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://localhost:8000/events/evt%2F1"
    )
  })

  it("sends authenticated POST /events and PUT /events/:id requests", async () => {
    const { api, supabase } = await loadLiveModules()
    mockSession(supabase, "jwt-token-123")
    const payload = {
      title: "Cloud Workshop",
      description: "Serverless intro",
      category: "Workshop" as const,
      date: "2027-02-01",
      time: "03:00 PM",
      location: "Lab 2",
      organizer_name: "Cloud Club",
      max_capacity: 60,
    }

    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(
          { id: "evt-new", ...payload, rsvp_count: 0, created_by: "inst-01" },
          201
        )
      )
      .mockResolvedValueOnce(
        jsonResponse({
          id: "evt-new",
          ...payload,
          title: "Cloud Workshop v2",
          rsvp_count: 0,
          created_by: "inst-01",
        })
      )

    const created = await api.createEvent(payload)
    expect(created.id).toBe("evt-new")

    const [createUrl, createInit] = fetchMock.mock.calls[0]
    expect(createUrl).toBe("http://localhost:8000/events")
    expect(createInit?.method).toBe("POST")
    expect(createInit?.body).toBe(JSON.stringify(payload))
    expect(new Headers(createInit?.headers).get("Content-Type")).toBe(
      "application/json"
    )
    expect(new Headers(createInit?.headers).get("Authorization")).toBe(
      "Bearer jwt-token-123"
    )

    const updated = await api.updateEvent("evt-new", {
      title: "Cloud Workshop v2",
    })
    expect(updated.title).toBe("Cloud Workshop v2")

    const [updateUrl, updateInit] = fetchMock.mock.calls[1]
    expect(updateUrl).toBe("http://localhost:8000/events/evt-new")
    expect(updateInit?.method).toBe("PUT")
    expect(updateInit?.body).toBe(
      JSON.stringify({ title: "Cloud Workshop v2" })
    )
  })

  it("handles 204 No Content on DELETE /events/:id and DELETE /rsvps/:eventId", async () => {
    const { api, supabase } = await loadLiveModules()
    mockSession(supabase, "jwt-token-123")
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        jsonResponse(
          { event_id: "evt-1", is_rsvped: true, rsvp_count: 11 },
          201
        )
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    await expect(api.deleteEvent("evt-1")).resolves.toBeUndefined()
    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://localhost:8000/events/evt-1"
    )
    expect(fetchMock.mock.calls[0][1]?.method).toBe("DELETE")

    const rsvpAdded = await api.toggleRsvp("evt-1", false)
    expect(rsvpAdded).toEqual({
      event_id: "evt-1",
      is_rsvped: true,
      rsvp_count: 11,
    })
    expect(fetchMock.mock.calls[1][0]).toBe("http://localhost:8000/rsvps")
    expect(fetchMock.mock.calls[1][1]?.method).toBe("POST")
    expect(fetchMock.mock.calls[1][1]?.body).toBe(
      JSON.stringify({ event_id: "evt-1" })
    )

    const rsvpRemoved = await api.toggleRsvp("evt-1", true)
    expect(rsvpRemoved).toEqual({
      event_id: "evt-1",
      is_rsvped: false,
    })
    expect(fetchMock.mock.calls[2][0]).toBe("http://localhost:8000/rsvps/evt-1")
    expect(fetchMock.mock.calls[2][1]?.method).toBe("DELETE")
  })

  it("calls attendees and push endpoints with Bearer JWT", async () => {
    const { api, supabase } = await loadLiveModules()
    mockSession(supabase, "jwt-token-123")
    const subscription: PushSubscriptionJSON = {
      endpoint: "https://fcm.googleapis.com/fcm/send/abc",
      keys: { p256dh: "pub", auth: "sec" },
    }
    const broadcast = {
      event_id: "evt-1",
      title: "Doors Open",
      body: "Check-in is open now.",
      url: "/student",
    }

    fetchMock
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        jsonResponse({ success: true, sent_count: 42, payload: broadcast })
      )

    const attendees = await api.getEventAttendees("evt-1")
    expect(attendees).toEqual([])
    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://localhost:8000/events/evt-1/attendees"
    )

    await api.savePushSubscription(subscription)
    expect(fetchMock.mock.calls[1][0]).toBe(
      "http://localhost:8000/push/subscribe"
    )
    expect(fetchMock.mock.calls[1][1]?.method).toBe("POST")
    expect(fetchMock.mock.calls[1][1]?.body).toBe(JSON.stringify(subscription))

    const result = await api.sendPushBroadcast(broadcast)
    expect(result.sent_count).toBe(42)
    expect(fetchMock.mock.calls[2][0]).toBe(
      "http://localhost:8000/push/broadcast"
    )
    expect(fetchMock.mock.calls[2][1]?.method).toBe("POST")
    expect(fetchMock.mock.calls[2][1]?.body).toBe(JSON.stringify(broadcast))
  })

  it("fails fast with 401 ApiError when session is missing on protected endpoints", async () => {
    const { api, supabase } = await loadLiveModules()
    mockSession(supabase, null)

    await expect(
      api.createEvent({
        title: "Test",
        description: "Desc",
        category: "Tech",
        date: "2027-01-01",
        time: "10:00 AM",
        location: "Room 1",
        organizer_name: "Org",
      })
    ).rejects.toMatchObject({ name: "ApiError", status: 401 })

    await expect(
      api.updateEvent("evt-1", { title: "Updated" })
    ).rejects.toMatchObject({ name: "ApiError", status: 401 })
    await expect(api.deleteEvent("evt-1")).rejects.toMatchObject({
      name: "ApiError",
      status: 401,
    })
    await expect(api.toggleRsvp("evt-1", false)).rejects.toMatchObject({
      status: 401,
    })
    await expect(api.toggleRsvp("evt-1", true)).rejects.toMatchObject({
      status: 401,
    })
    await expect(api.getEventAttendees("evt-1")).rejects.toMatchObject({
      status: 401,
    })
    await expect(
      api.savePushSubscription({ endpoint: "https://push.test/1" })
    ).rejects.toMatchObject({ status: 401 })
    await expect(
      api.sendPushBroadcast({ title: "Hi", body: "Msg" })
    ).rejects.toMatchObject({ status: 401 })

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("surfaces backend error detail and status as ApiError", async () => {
    const { api, supabase } = await loadLiveModules()
    mockSession(supabase, "jwt-token-123")
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ detail: "Event capacity exceeded" }, 409)
    )

    await expect(api.toggleRsvp("evt-1", false)).rejects.toMatchObject({
      name: "ApiError",
      status: 409,
      message: "Event capacity exceeded",
    })
  })

  it("wraps transport failures and invalid/empty JSON responses on data endpoints as ApiError", async () => {
    const { api, supabase } = await loadLiveModules()
    mockSession(supabase, "jwt-token-123")

    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
    await expect(api.getEvents()).rejects.toMatchObject({
      name: "ApiError",
      status: 0,
      message: "Failed to fetch",
    })

    fetchMock.mockResolvedValueOnce(new Response("", { status: 200 }))
    await expect(api.getEvents()).rejects.toMatchObject({
      name: "ApiError",
      status: 200,
    })

    fetchMock.mockResolvedValueOnce(
      new Response("<html>bad gateway</html>", { status: 200 })
    )
    await expect(api.getEventById("evt-1")).rejects.toMatchObject({
      name: "ApiError",
      status: 200,
    })
  })

  it("fails fast with 500 ApiError when VITE_API_BASE_URL is missing", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "   ")
    const { api } = await loadLiveModules()

    await expect(api.getEvents()).rejects.toMatchObject({
      name: "ApiError",
      status: 500,
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
