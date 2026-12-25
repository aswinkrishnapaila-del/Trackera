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

function ensureLiveModeImplemented(): never {
  throw new ApiError("Live API mode is not implemented yet.", 501)
}

/** Fetches all campus events. */
export async function getEvents(): Promise<CampusEvent[]> {
  if (!isMockMode()) {
    ensureLiveModeImplemented()
  }

  await delay()
  const store = getMockStore()
  return store.events.map(cloneEvent)
}

/** Fetches a single campus event by its ID. */
export async function getEventById(id: string): Promise<CampusEvent> {
  if (!isMockMode()) {
    ensureLiveModeImplemented()
  }

  await delay()
  const store = getMockStore()
  const index = findMockEventIndex(store, id)
  return cloneEvent(store.events[index])
}

/** Creates a new campus event (Institution admin action). */
export async function createEvent(
  payload: CreateEventPayload
): Promise<CampusEvent> {
  if (!isMockMode()) {
    ensureLiveModeImplemented()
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
  if (!isMockMode()) {
    ensureLiveModeImplemented()
  }

  await delay()
  const store = getMockStore()
  const index = findMockEventIndex(store, id)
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
    ...(payload.poster_url !== undefined
      ? { poster_url: payload.poster_url }
      : {}),
    ...(payload.max_capacity !== undefined
      ? { max_capacity: payload.max_capacity }
      : {}),
  }

  store.events[index] = updated
  return cloneEvent(updated)
}

/** Deletes a campus event and its attendee list (Institution admin action). */
export async function deleteEvent(id: string): Promise<void> {
  if (!isMockMode()) {
    ensureLiveModeImplemented()
  }

  await delay()
  const store = getMockStore()
  const index = findMockEventIndex(store, id)
  store.events.splice(index, 1)
  delete store.attendeesByEvent[id]
}

/** Toggles the current student's RSVP status for an event. */
export async function toggleRsvp(
  eventId: string,
  currentlyRsvped: boolean
): Promise<ToggleRsvpResponse> {
  if (!isMockMode()) {
    ensureLiveModeImplemented()
  }

  await delay()
  const store = getMockStore()
  const index = findMockEventIndex(store, eventId)
  const event = store.events[index]
  const attendees = store.attendeesByEvent[eventId] ?? []
  store.attendeesByEvent[eventId] = attendees

  if (!currentlyRsvped) {
    if (event.is_rsvped) {
      return {
        event_id: eventId,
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
      event_id: eventId,
      is_rsvped: true,
      rsvp_count: event.rsvp_count,
    }
  }

  if (event.is_rsvped) {
    event.rsvp_count = Math.max(0, event.rsvp_count - 1)
    event.is_rsvped = false
  }

  store.attendeesByEvent[eventId] = attendees.filter(
    (attendee) => attendee.student_id !== MOCK_CURRENT_STUDENT.id
  )

  return {
    event_id: eventId,
    is_rsvped: false,
    rsvp_count: event.rsvp_count,
  }
}

/** Retrieves the registered attendees list for a specific event. */
export async function getEventAttendees(eventId: string): Promise<Attendee[]> {
  if (!isMockMode()) {
    ensureLiveModeImplemented()
  }

  await delay()
  const store = getMockStore()
  findMockEventIndex(store, eventId)
  const attendees = store.attendeesByEvent[eventId] ?? []
  return attendees.map(cloneAttendee)
}

/** Persists a Web Push subscription for notifications. */
export async function savePushSubscription(
  sub: PushSubscriptionJSON
): Promise<void> {
  if (!isMockMode()) {
    ensureLiveModeImplemented()
  }

  await delay()
  const endpoint = sub.endpoint?.trim()
  if (!endpoint) {
    throw new ApiError("Push subscription endpoint is required.", 400)
  }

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
  if (!isMockMode()) {
    ensureLiveModeImplemented()
  }

  await delay()
  if (!payload.title.trim() || !payload.body.trim()) {
    throw new ApiError("Broadcast title and body are required.", 400)
  }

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
