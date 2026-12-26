import { render, screen } from "@testing-library/react"
import type { User } from "@supabase/supabase-js"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { AuthContextValue } from "@/context/AuthContext"
import { ProtectedRoute } from "@/components/ProtectedRoute"

const mockUseAuth = vi.fn<() => AuthContextValue>()

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}))

function makeAuthState(
  overrides: Partial<AuthContextValue> = {}
): AuthContextValue {
  return {
    user: null,
    profile: null,
    loading: false,
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    switchMockRole: vi.fn(),
    ...overrides,
  }
}

describe("ProtectedRoute", () => {
  beforeEach(() => {
    mockUseAuth.mockReset()
  })

  it("renders centered loading spinner while auth is initializing", () => {
    mockUseAuth.mockReturnValue(makeAuthState({ loading: true }))

    render(
      <MemoryRouter initialEntries={["/student"]}>
        <Routes>
          <Route
            path="/student"
            element={
              <ProtectedRoute allowedRole="student">
                <div>Student Portal</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByRole("status")).toBeInTheDocument()
    expect(screen.queryByText("Student Portal")).not.toBeInTheDocument()
    expect(screen.queryByText("Login Page")).not.toBeInTheDocument()
  })

  it("redirects unauthenticated users to /login", () => {
    mockUseAuth.mockReturnValue(makeAuthState({ loading: false, user: null }))

    render(
      <MemoryRouter initialEntries={["/student"]}>
        <Routes>
          <Route
            path="/student"
            element={
              <ProtectedRoute allowedRole="student">
                <div>Student Portal</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByText("Login Page")).toBeInTheDocument()
    expect(screen.queryByText("Student Portal")).not.toBeInTheDocument()
  })

  it("redirects students away from institution routes to /student", () => {
    mockUseAuth.mockReturnValue(
      makeAuthState({
        user: { id: "s1" } as User,
        profile: {
          id: "s1",
          email: "s1@campus.edu",
          full_name: "Student One",
          role: "student",
        },
      })
    )

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRole="institution">
                <div>Admin Portal</div>
              </ProtectedRoute>
            }
          />
          <Route path="/student" element={<div>Student Home</div>} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByText("Student Home")).toBeInTheDocument()
    expect(screen.queryByText("Admin Portal")).not.toBeInTheDocument()
  })

  it("redirects institutions away from student routes to /admin", () => {
    mockUseAuth.mockReturnValue(
      makeAuthState({
        user: { id: "i1" } as User,
        profile: {
          id: "i1",
          email: "i1@campus.edu",
          full_name: "Events Dept",
          role: "institution",
        },
      })
    )

    render(
      <MemoryRouter initialEntries={["/student"]}>
        <Routes>
          <Route
            path="/student"
            element={
              <ProtectedRoute allowedRole="student">
                <div>Student Portal</div>
              </ProtectedRoute>
            }
          />
          <Route path="/admin" element={<div>Admin Home</div>} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByText("Admin Home")).toBeInTheDocument()
    expect(screen.queryByText("Student Portal")).not.toBeInTheDocument()
  })

  it("renders children and Outlet routes when role matches allowedRole", () => {
    mockUseAuth.mockReturnValue(
      makeAuthState({
        user: { id: "i1" } as User,
        profile: {
          id: "i1",
          email: "i1@campus.edu",
          full_name: "Events Dept",
          role: "institution",
        },
      })
    )

    render(
      <MemoryRouter initialEntries={["/admin/events"]}>
        <Routes>
          <Route element={<ProtectedRoute allowedRole="institution" />}>
            <Route
              path="/admin/events"
              element={<div>Admin Events Outlet</div>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByText("Admin Events Outlet")).toBeInTheDocument()
  })
})
