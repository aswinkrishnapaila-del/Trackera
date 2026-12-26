import type {
  Attendee,
  CampusEvent,
  CreateEventPayload,
  PushBroadcastPayload,
  PushBroadcastResult,
  ToggleRsvpResponse,
  UpdateEventPayload,
} from "@/types"
import {
  MOCK_CURRENT_INSTITUTION,
  MOCK_CURRENT_STUDENT,
  createInitialMockState,
  type MockStoreState,
} from "@/lib/mockData"

const MOCK_LATENCY_MS = 300

/** Structured error thrown by API service operations in both mock and live modes. */
export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

interface InternalMockStore extends MockStoreState {
  pushSubscriptions: Map<string, PushSubscriptionJSON>
  pushBroadcastLog: PushBroadcastResult[]
}

let mockStore: InternalMockStore | null = null

function getMockStore(): InternalMockStore {
  if (!mockStore) {
    const initial = createInitialMockState()
    mockStore = {
      ...initial,
      pushSubscriptions: new Map<string, PushSubscriptionJSON>(),
      pushBroadcastLog: [],
    }
  }
  return mockStore
}

function isMockMode(): boolean {
  return import.meta.env.VITE_USE_MOCK === "true"
}

function delay(ms = MOCK_LATENCY_MS): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function cloneEvent(event: CampusEvent): CampusEvent {
  return { ...event }
}

function cloneAttendee(attendee: Attendee): Attendee {
  return { ...attendee }
}

function findMockEventIndex(store: InternalMockStore, id: string): number {
  const index = store.events.findIndex((event) => event.id === id)
  if (index === -1) {
    throw new ApiError(`Event "${id}" not found.`, 404)
  }
  return index
}

function getApiBaseUrl(): string {
  const baseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, "")
  if (!baseUrl) {
    throw new ApiError(
      "Missing VITE_API_BASE_URL environment variable for live API requests.",
      500
    )
  }
  return baseUrl
}

async function getAccessToken(requireAuth: boolean): Promise<string | null> {
  const { supabase } = await import("@/lib/supabase")
  const { data, error } = await supabase.auth.getSession()
  if (error) {
    if (requireAuth) {
      throw new ApiError(error.message, 401)
    }
    return null
  }

  const token = data.session?.access_token ?? null
  if (requireAuth && !token) {
    throw new ApiError("Authentication required.", 401)
  }
  return token
}

async function parseErrorMessage(response: Response): Promise<string> {
  const fallback =
    response.statusText || `Request failed with status ${response.status}`

  try {
    const text = await response.text()
    if (!text.trim()) {
      return fallback
    }

    try {
      const parsed: unknown = JSON.parse(text)
      if (parsed && typeof parsed === "object") {
        const record = parsed as Record<string, unknown>
        for (const key of ["detail", "message", "error"]) {
          if (typeof record[key] === "string" && record[key].trim()) {
            return record[key]
          }
        }
      }
    } catch {
      return text
    }

    return fallback
  } catch {
    return fallback
  }
}

interface RequestOptions {
  method: "GET" | "POST" | "PUT" | "DELETE"
  body?: unknown
  requireAuth?: boolean
  allowEmpty?: boolean
}

async function requestApi<T>(
  path: string,
  options: RequestOptions
): Promise<T> {
  const baseUrl = getApiBaseUrl()
  const token = await getAccessToken(options.requireAuth ?? true)
  const headers = new Headers()

  if (token) {
    headers.set("Authorization", `Bearer ${token}`)
  }
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json")
  }

  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: options.method,
      headers,
      body:
        options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : "Network request failed."
    throw new ApiError(message, 0)
  }

  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response), response.status)
  }

  if (response.status === 204) {
    if (options.allowEmpty) {
      return undefined as T
    }
    throw new ApiError(
      "Unexpected empty response from server.",
      response.status
    )
  }

  const text = await response.text()
  if (!text.trim()) {
    if (options.allowEmpty) {
      return undefined as T
    }
    throw new ApiError(
      "Unexpected empty response from server.",
      response.status
    )
  }

  try {
    return JSON.parse(text) as T
  } catch {
    throw new ApiError("Invalid JSON response from server.", response.status)
  }
}

function assertNonEmptyId(value: string, label = "ID"): string {
  const trimmed = value.trim()
  if (!trimmed) {
    throw new ApiError(`${label} is required.`, 400)
  }
  return trimmed
}

function assertValidPushSubscription(sub: PushSubscriptionJSON): string {
  const endpoint = sub.endpoint?.trim()
  if (!endpoint) {
    throw new ApiError("Push subscription endpoint is required.", 400)
  }
  return endpoint
}

function assertValidBroadcastPayload(payload: PushBroadcastPayload): void {
  if (!payload.title.trim() || !payload.body.trim()) {
    throw new ApiError("Broadcast title and body are required.", 400)
  }
}

/** Fetches all campus events. */
export async function getEvents(): Promise<CampusEvent[]> {
  if (!isMockMode()) {
    return await requestApi<CampusEvent[]>("/events", {
      method: "GET",
      requireAuth: false,
    })
  }

  await delay()
  const store = getMockStore()
  return store.events.map(cloneEvent)
}

/** Fetches a single campus event by its ID. */
export async function getEventById(id: string): Promise<CampusEvent> {
  const safeId = assertNonEmptyId(id, "Event ID")

  if (!isMockMode()) {
    return await requestApi<CampusEvent>(
      `/events/${encodeURIComponent(safeId)}`,
      {
        method: "GET",
        requireAuth: false,
      }
    )
  }

  await delay()
  const store = getMockStore()
  const index = findMockEventIndex(store, safeId)
  return cloneEvent(store.events[index])
}

/** Creates a new campus event (Institution admin action). */
export async function createEvent(
  payload: CreateEventPayload
): Promise<CampusEvent> {
  if (!isMockMode()) {
    return await requestApi<CampusEvent>("/events", {
      method: "POST",
      body: payload,
      requireAuth: true,
    })
  }

  await delay()
  const store = getMockStore()
  const newEvent: CampusEvent = {
    title: payload.title,
    description: payload.description,
    category: payload.category,
    date: payload.date,
    time: payload.time,
    location: payload.location,
    organizer_name: payload.organizer_name,
    poster_url: payload.poster_url,
    max_capacity: payload.max_capacity,
    id: `evt-${crypto.randomUUID()}`,
    rsvp_count: 0,
    is_rsvped: false,
    created_by: payload.created_by ?? MOCK_CURRENT_INSTITUTION.id,
  }

  store.events.push(newEvent)
  store.attendeesByEvent[newEvent.id] = []
  return cloneEvent(newEvent)
}

/** Updates fields on an existing campus event (Institution admin action). */
export async function updateEvent(
  id: string,
  payload: UpdateEventPayload
): Promise<CampusEvent> {
  const safeId = assertNonEmptyId(id, "Event ID")

  if (!isMockMode()) {
    return await requestApi<CampusEvent>(
      `/events/${encodeURIComponent(safeId)}`,
      {
        method: "PUT",
        body: payload,
        requireAuth: true,
      }
    )
  }

  await delay()
  const store = getMockStore()
  const index = findMockEventIndex(store, safeId)
  const existing = store.events[index]

  const updated: CampusEvent = {
    ...existing,
    ...(payload.title !== undefined ? { title: payload.title } : {}),
    ...(payload.description !== undefined
      ? { description: payload.description }
      : {}),
    ...(payload.category !== undefined ? { category: payload.category } : {}),
    ...(payload.date !== undefined ? { date: payload.date } : {}),
    ...(payload.time !== undefined ? { time: payload.time } : {}),
    ...(payload.location !== undefined ? { location: payload.location } : {}),
    ...(payload.organizer_name !== undefined
      ? { organizer_name: payload.organizer_name }
      : {}),
    ...(typeof payload.poster_url === "string"
      ? { poster_url: payload.poster_url }
      : {}),
    ...(typeof payload.max_capacity === "number"
      ? { max_capacity: payload.max_capacity }
      : {}),
  }

  if (payload.poster_url === null) {
    delete updated.poster_url
  }
  if (payload.max_capacity === null) {
    delete updated.max_capacity
  }

  store.events[index] = updated
  return cloneEvent(updated)
}

/** Deletes a campus event and its attendee list (Institution admin action). */
export async function deleteEvent(id: string): Promise<void> {
  const safeId = assertNonEmptyId(id, "Event ID")

  if (!isMockMode()) {
    await requestApi<void>(`/events/${encodeURIComponent(safeId)}`, {
      method: "DELETE",
      requireAuth: true,
      allowEmpty: true,
    })
    return
  }

  await delay()
  const store = getMockStore()
  const index = findMockEventIndex(store, safeId)
  store.events.splice(index, 1)
  delete store.attendeesByEvent[safeId]
}

/** Toggles the current student's RSVP status for an event. */
export async function toggleRsvp(
  eventId: string,
  currentlyRsvped: boolean
): Promise<ToggleRsvpResponse> {
  const safeEventId = assertNonEmptyId(eventId, "Event ID")

  if (!isMockMode()) {
    if (currentlyRsvped) {
      const data = await requestApi<Partial<ToggleRsvpResponse> | undefined>(
        `/rsvps/${encodeURIComponent(safeEventId)}`,
        {
          method: "DELETE",
          requireAuth: true,
          allowEmpty: true,
        }
      )
      return {
        event_id: data?.event_id ?? safeEventId,
        is_rsvped: data?.is_rsvped ?? false,
        ...(data?.rsvp_count !== undefined
          ? { rsvp_count: data.rsvp_count }
          : {}),
      }
    }

    const data = await requestApi<Partial<ToggleRsvpResponse> | undefined>(
      "/rsvps",
      {
        method: "POST",
        body: { event_id: safeEventId },
        requireAuth: true,
        allowEmpty: true,
      }
    )
    return {
      event_id: data?.event_id ?? safeEventId,
      is_rsvped: data?.is_rsvped ?? true,
      ...(data?.rsvp_count !== undefined
        ? { rsvp_count: data.rsvp_count }
        : {}),
    }
  }

  await delay()
  const store = getMockStore()
  const index = findMockEventIndex(store, safeEventId)
  const event = store.events[index]
  const attendees = store.attendeesByEvent[safeEventId] ?? []
  store.attendeesByEvent[safeEventId] = attendees

  if (!currentlyRsvped) {
    if (event.is_rsvped) {
      return {
        event_id: safeEventId,
        is_rsvped: true,
        rsvp_count: event.rsvp_count,
      }
    }

    if (
      event.max_capacity !== undefined &&
      event.rsvp_count >= event.max_capacity
    ) {
      throw new ApiError("Event has reached maximum capacity.", 409)
    }

    event.rsvp_count += 1
    event.is_rsvped = true

    const alreadyListed = attendees.some(
      (attendee) => attendee.student_id === MOCK_CURRENT_STUDENT.id
    )
    if (!alreadyListed) {
      attendees.push({
        rsvp_id: `rsvp-${crypto.randomUUID()}`,
        student_id: MOCK_CURRENT_STUDENT.id,
        full_name: MOCK_CURRENT_STUDENT.full_name,
        email: MOCK_CURRENT_STUDENT.email,
        department: MOCK_CURRENT_STUDENT.department ?? "General",
        rsvped_at: new Date().toISOString(),
      })
    }

    return {
      event_id: safeEventId,
      is_rsvped: true,
      rsvp_count: event.rsvp_count,
    }
  }

  if (event.is_rsvped) {
    event.rsvp_count = Math.max(0, event.rsvp_count - 1)
    event.is_rsvped = false
  }

  store.attendeesByEvent[safeEventId] = attendees.filter(
    (attendee) => attendee.student_id !== MOCK_CURRENT_STUDENT.id
  )

  return {
    event_id: safeEventId,
    is_rsvped: false,
    rsvp_count: event.rsvp_count,
  }
}

/** Retrieves the registered attendees list for a specific event. */
export async function getEventAttendees(eventId: string): Promise<Attendee[]> {
  const safeEventId = assertNonEmptyId(eventId, "Event ID")

  if (!isMockMode()) {
    return await requestApi<Attendee[]>(
      `/events/${encodeURIComponent(safeEventId)}/attendees`,
      {
        method: "GET",
        requireAuth: true,
      }
    )
  }

  await delay()
  const store = getMockStore()
  findMockEventIndex(store, safeEventId)
  const attendees = store.attendeesByEvent[safeEventId] ?? []
  return attendees.map(cloneAttendee)
}

/** Persists a Web Push subscription for notifications. */
export async function savePushSubscription(
  sub: PushSubscriptionJSON
): Promise<void> {
  const endpoint = assertValidPushSubscription(sub)

  if (!isMockMode()) {
    await requestApi<void>("/push/subscribe", {
      method: "POST",
      body: sub,
      requireAuth: true,
      allowEmpty: true,
    })
    return
  }

  await delay()
  const store = getMockStore()
  store.pushSubscriptions.set(endpoint, {
    ...sub,
    keys: sub.keys ? { ...sub.keys } : undefined,
  })
}

/** Broadcasts a push notification to subscribed campus users. */
export async function sendPushBroadcast(
  payload: PushBroadcastPayload
): Promise<PushBroadcastResult> {
  assertValidBroadcastPayload(payload)

  if (!isMockMode()) {
    return await requestApi<PushBroadcastResult>("/push/broadcast", {
      method: "POST",
      body: payload,
      requireAuth: true,
    })
  }

  await delay()
  const store = getMockStore()
  if (payload.event_id) {
    findMockEventIndex(store, payload.event_id)
  }

  const result: PushBroadcastResult = {
    success: true,
    sent_count: store.pushSubscriptions.size,
    payload: { ...payload },
  }
  store.pushBroadcastLog.push(result)
  return { ...result, payload: { ...result.payload } }
}
