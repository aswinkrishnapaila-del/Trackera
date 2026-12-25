/** Supported user roles across the Student and Institution interfaces. */
export type UserRole = "student" | "institution"

/** Authenticated user profile shared across auth and event workflows. */
export interface Profile {
  id: string
  email: string
  full_name: string
  role: UserRole
  department?: string
  institution_name?: string
}

/** Supported campus event categories. */
export type EventCategory =
  "Tech" | "Cultural" | "Sports" | "Workshop" | "Seminar"

/** Campus event entity returned by the API and rendered in student/admin views. */
export interface CampusEvent {
  id: string
  title: string
  description: string
  category: EventCategory
  date: string
  time: string
  location: string
  organizer_name: string
  poster_url?: string
  max_capacity?: number
  rsvp_count: number
  is_rsvped?: boolean
  created_by: string
}

/** Registered attendee record for a specific campus event. */
export interface Attendee {
  rsvp_id: string
  student_id: string
  full_name: string
  email: string
  department: string
  rsvped_at: string
}

/** Payload sent by institution admins to trigger a Web Push notification broadcast. */
export interface PushBroadcastPayload {
  event_id?: string
  title: string
  body: string
  url?: string
}

/** Payload accepted when creating a new campus event. */
export type CreateEventPayload = Omit<
  CampusEvent,
  "id" | "rsvp_count" | "is_rsvped" | "created_by"
> & {
  created_by?: string
}

/** Partial payload accepted when updating an existing campus event. Passing null clears optional fields. */
export type UpdateEventPayload = Partial<
  Omit<
    CampusEvent,
    | "id"
    | "rsvp_count"
    | "is_rsvped"
    | "created_by"
    | "poster_url"
    | "max_capacity"
  >
> & {
  poster_url?: string | null
  max_capacity?: number | null
}

/** Normalized result returned after toggling an event RSVP. */
export interface ToggleRsvpResponse {
  event_id: string
  is_rsvped: boolean
  rsvp_count?: number
}

/** Receipt returned after dispatching a Web Push broadcast. */
export interface PushBroadcastResult {
  success: boolean
  sent_count: number
  payload: PushBroadcastPayload
}

/** Registration payload submitted from the Sign Up form. */
export type SignUpPayload =
  | {
      role: "student"
      full_name: string
      department: string
      email: string
      password: string
    }
  | {
      role: "institution"
      institution_name: string
      email: string
      invite_code: string
      password: string
    }

/** Outcome returned by AuthContext signUp. */
export interface SignUpResult {
  requiresEmailConfirmation: boolean
}
