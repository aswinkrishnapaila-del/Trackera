import type { Attendee, CampusEvent, Profile } from "@/types"

/** Default student profile used in browser mock mode. */
export const MOCK_CURRENT_STUDENT: Profile = {
  id: "student-01",
  email: "aarav.menon@trackera.edu",
  full_name: "Aarav Menon",
  role: "student",
  department: "Computer Science",
  institution_name: "Northbridge Institute of Technology",
}

/** Default institution organizer profile used in browser mock mode. */
export const MOCK_CURRENT_INSTITUTION: Profile = {
  id: "inst-01",
  email: "events@northbridge.edu",
  full_name: "Student Affairs & Campus Life",
  role: "institution",
  institution_name: "Northbridge Institute of Technology",
}

/** Six diverse campus events across Tech, Cultural, Sports, Workshop, and Seminar. */
export const MOCK_EVENTS: readonly CampusEvent[] = [
  {
    id: "evt-tech-hackathon",
    title: "HackCampus 2027: 24-Hour AI & Civic Tech Sprint",
    description:
      "Form teams of up to four to prototype campus sustainability, accessibility, and developer tooling projects with live mentor check-ins and hardware kits.",
    category: "Tech",
    date: "2027-01-18",
    time: "09:00 AM",
    location: "Innovation Commons, Hall A",
    organizer_name: "ACM Student Chapter",
    poster_url:
      "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1200&q=80",
    max_capacity: 150,
    rsvp_count: 142,
    is_rsvped: true,
    created_by: MOCK_CURRENT_INSTITUTION.id,
  },
  {
    id: "evt-cultural-fest",
    title: "Rhythm & Roots: Annual Cultural Night",
    description:
      "An evening showcase of student acoustic ensembles, contemporary dance collectives, spoken-word performances, and street food stalls across the main quad.",
    category: "Cultural",
    date: "2027-01-24",
    time: "06:30 PM",
    location: "Open-Air Amphitheater",
    organizer_name: "Cultural Arts Council",
    poster_url:
      "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80",
    max_capacity: 400,
    rsvp_count: 310,
    is_rsvped: false,
    created_by: MOCK_CURRENT_INSTITUTION.id,
  },
  {
    id: "evt-sports-cup",
    title: "Inter-Departmental Floodlit 5v5 Futsal Cup",
    description:
      "Knockout 5-a-side evening tournament open to all engineering and humanities cohorts. Official match referees, hydration stations, and finals under the lights.",
    category: "Sports",
    date: "2027-02-02",
    time: "05:00 PM",
    location: "West Turf Arena, Pitch 1",
    organizer_name: "Department of Athletics",
    poster_url:
      "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80",
    max_capacity: 64,
    rsvp_count: 64,
    is_rsvped: false,
    created_by: MOCK_CURRENT_INSTITUTION.id,
  },
  {
    id: "evt-workshop-design",
    title: "Design Systems & Rapid Prototyping Lab",
    description:
      "Hands-on studio session covering accessible component tokens, responsive PWA layout patterns, and Figma-to-React handoff workflows.",
    category: "Workshop",
    date: "2027-02-09",
    time: "02:00 PM",
    location: "Design Studio 302",
    organizer_name: "Product & UX Collective",
    poster_url:
      "https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=1200&q=80",
    max_capacity: 45,
    rsvp_count: 38,
    is_rsvped: true,
    created_by: MOCK_CURRENT_INSTITUTION.id,
  },
  {
    id: "evt-seminar-climate",
    title: "Campus Net-Zero 2030: Clean Energy Colloquium",
    description:
      "Keynote panel with energy grid researchers and campus facilities leads examining microgrids, solar storage, and student-led sustainability audits.",
    category: "Seminar",
    date: "2027-02-14",
    time: "11:00 AM",
    location: "Centennial Auditorium",
    organizer_name: "School of Environmental Systems",
    poster_url:
      "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80",
    max_capacity: 120,
    rsvp_count: 85,
    is_rsvped: false,
    created_by: MOCK_CURRENT_INSTITUTION.id,
  },
  {
    id: "evt-tech-robotics",
    title: "Autonomous Robotics & Edge Vision Showcase",
    description:
      "Live indoor flight and rover navigation demos by senior capstone teams, followed by a Q&A on embedded inference and ROS 2.",
    category: "Tech",
    date: "2027-02-20",
    time: "03:30 PM",
    location: "Mechatronics Atrium",
    organizer_name: "Robotics & Mechatronics Lab",
    poster_url:
      "https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=1200&q=80",
    max_capacity: 80,
    rsvp_count: 52,
    is_rsvped: false,
    created_by: MOCK_CURRENT_INSTITUTION.id,
  },
]

/** Sample attendee lists keyed by event ID for institution admin views and mock mutations. */
export const MOCK_ATTENDEES: Readonly<Record<string, readonly Attendee[]>> = {
  "evt-tech-hackathon": [
    {
      rsvp_id: "rsvp-101",
      student_id: MOCK_CURRENT_STUDENT.id,
      full_name: MOCK_CURRENT_STUDENT.full_name,
      email: MOCK_CURRENT_STUDENT.email,
      department: MOCK_CURRENT_STUDENT.department ?? "Computer Science",
      rsvped_at: "2026-12-20T09:15:00Z",
    },
    {
      rsvp_id: "rsvp-102",
      student_id: "student-02",
      full_name: "Maya Kulkarni",
      email: "maya.kulkarni@trackera.edu",
      department: "Electronics & Communication",
      rsvped_at: "2026-12-20T11:42:00Z",
    },
    {
      rsvp_id: "rsvp-103",
      student_id: "student-03",
      full_name: "Liam O'Connor",
      email: "liam.oconnor@trackera.edu",
      department: "Data Science",
      rsvped_at: "2026-12-21T14:08:00Z",
    },
    {
      rsvp_id: "rsvp-104",
      student_id: "student-04",
      full_name: "Zara Rahman",
      email: "zara.rahman@trackera.edu",
      department: "Computer Science",
      rsvped_at: "2026-12-22T16:30:00Z",
    },
  ],
  "evt-cultural-fest": [
    {
      rsvp_id: "rsvp-201",
      student_id: "student-05",
      full_name: "Ananya Deshmukh",
      email: "ananya.deshmukh@trackera.edu",
      department: "Architecture",
      rsvped_at: "2026-12-19T18:20:00Z",
    },
    {
      rsvp_id: "rsvp-202",
      student_id: "student-06",
      full_name: "Noah Takahashi",
      email: "noah.takahashi@trackera.edu",
      department: "Media & Design",
      rsvped_at: "2026-12-21T12:05:00Z",
    },
    {
      rsvp_id: "rsvp-203",
      student_id: "student-07",
      full_name: "Priya Nair",
      email: "priya.nair@trackera.edu",
      department: "Biotechnology",
      rsvped_at: "2026-12-23T09:50:00Z",
    },
  ],
  "evt-sports-cup": [
    {
      rsvp_id: "rsvp-301",
      student_id: "student-08",
      full_name: "Rohan Verma",
      email: "rohan.verma@trackera.edu",
      department: "Mechanical Engineering",
      rsvped_at: "2026-12-18T17:10:00Z",
    },
    {
      rsvp_id: "rsvp-302",
      student_id: "student-09",
      full_name: "Daniel Park",
      email: "daniel.park@trackera.edu",
      department: "Civil Engineering",
      rsvped_at: "2026-12-19T10:35:00Z",
    },
    {
      rsvp_id: "rsvp-303",
      student_id: "student-10",
      full_name: "Sofia Alvarez",
      email: "sofia.alvarez@trackera.edu",
      department: "Computer Science",
      rsvped_at: "2026-12-20T15:45:00Z",
    },
  ],
  "evt-workshop-design": [
    {
      rsvp_id: "rsvp-401",
      student_id: MOCK_CURRENT_STUDENT.id,
      full_name: MOCK_CURRENT_STUDENT.full_name,
      email: MOCK_CURRENT_STUDENT.email,
      department: MOCK_CURRENT_STUDENT.department ?? "Computer Science",
      rsvped_at: "2026-12-21T10:15:00Z",
    },
    {
      rsvp_id: "rsvp-402",
      student_id: "student-11",
      full_name: "Elena Rostova",
      email: "elena.rostova@trackera.edu",
      department: "Human-Computer Interaction",
      rsvped_at: "2026-12-22T13:20:00Z",
    },
    {
      rsvp_id: "rsvp-403",
      student_id: "student-12",
      full_name: "Kabir Sharma",
      email: "kabir.sharma@trackera.edu",
      department: "Media & Design",
      rsvped_at: "2026-12-23T11:05:00Z",
    },
  ],
  "evt-seminar-climate": [
    {
      rsvp_id: "rsvp-501",
      student_id: "student-13",
      full_name: "Meera Krishnan",
      email: "meera.krishnan@trackera.edu",
      department: "Electrical Engineering",
      rsvped_at: "2026-12-18T14:00:00Z",
    },
    {
      rsvp_id: "rsvp-502",
      student_id: "student-14",
      full_name: "Ethan Brooks",
      email: "ethan.brooks@trackera.edu",
      department: "Environmental Engineering",
      rsvped_at: "2026-12-20T08:40:00Z",
    },
    {
      rsvp_id: "rsvp-503",
      student_id: "student-15",
      full_name: "Nisha Patel",
      email: "nisha.patel@trackera.edu",
      department: "Chemical Engineering",
      rsvped_at: "2026-12-22T19:12:00Z",
    },
  ],
  "evt-tech-robotics": [
    {
      rsvp_id: "rsvp-601",
      student_id: "student-16",
      full_name: "Vikramaditya Rao",
      email: "vikram.rao@trackera.edu",
      department: "Robotics & Automation",
      rsvped_at: "2026-12-21T16:18:00Z",
    },
    {
      rsvp_id: "rsvp-602",
      student_id: "student-17",
      full_name: "Hannah Kim",
      email: "hannah.kim@trackera.edu",
      department: "Mechanical Engineering",
      rsvped_at: "2026-12-23T10:25:00Z",
    },
    {
      rsvp_id: "rsvp-603",
      student_id: "student-18",
      full_name: "Devansh Gupta",
      email: "devansh.gupta@trackera.edu",
      department: "Computer Science",
      rsvped_at: "2026-12-24T09:00:00Z",
    },
  ],
}

export interface MockStoreState {
  events: CampusEvent[]
  attendeesByEvent: Record<string, Attendee[]>
}

/** Creates an isolated, deep-cloned copy of the seed events and attendees. */
export function createInitialMockState(): MockStoreState {
  const events: CampusEvent[] = MOCK_EVENTS.map((event) => ({ ...event }))
  const attendeesByEvent: Record<string, Attendee[]> = {}

  for (const [eventId, attendees] of Object.entries(MOCK_ATTENDEES)) {
    attendeesByEvent[eventId] = attendees.map((attendee) => ({ ...attendee }))
  }

  return { events, attendeesByEvent }
}
