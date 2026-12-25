import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import type { User } from "@supabase/supabase-js"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { AuthContextValue } from "@/context/AuthContext"
import { AuthPage } from "@/pages/AuthPage"

const mockUseAuth = vi.fn<() => AuthContextValue>()

vi.mock("@/context/AuthContext", () => ({
  MOCK_INSTITUTION_INVITE_CODE: "CAMPUS2026",
  useAuth: () => mockUseAuth(),
}))

function makeAuthState(
  overrides: Partial<AuthContextValue> = {}
): AuthContextValue {
  return {
    user: null,
    profile: null,
    loading: false,
    signIn: vi.fn().mockResolvedValue(undefined),
    signUp: vi.fn().mockResolvedValue({ requiresEmailConfirmation: false }),
    signOut: vi.fn().mockResolvedValue(undefined),
    switchMockRole: vi.fn(),
    ...overrides,
  }
}

function activateRadixTab(tab: HTMLElement) {
  fireEvent.pointerDown(tab, { button: 0, ctrlKey: false })
  fireEvent.mouseDown(tab, { button: 0 })
  fireEvent.click(tab)
}

function renderAuthPage() {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route path="/student" element={<div>Student Destination</div>} />
        <Route path="/admin" element={<div>Admin Destination</div>} />
      </Routes>
    </MemoryRouter>
  )
}

describe("AuthPage", () => {
  beforeEach(() => {
    mockUseAuth.mockReset()
    vi.stubEnv("VITE_USE_MOCK", "true")
  })

  it("renders Login tab by default and submits credentials via signIn", async () => {
    const signIn = vi.fn().mockResolvedValue(undefined)
    mockUseAuth.mockReturnValue(makeAuthState({ signIn }))

    renderAuthPage()

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: "aarav@northbridge.edu" },
    })
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: "secret123" },
    })
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }))

    await waitFor(() => {
      expect(signIn).toHaveBeenCalledWith("aarav@northbridge.edu", "secret123")
    })
  })

  it("shows accessible inline error alert when login fails", async () => {
    const signIn = vi
      .fn()
      .mockRejectedValue(new Error("Invalid login credentials"))
    mockUseAuth.mockReturnValue(makeAuthState({ signIn }))

    renderAuthPage()

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: "aarav@northbridge.edu" },
    })
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: "wrongpass" },
    })
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }))

    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent("Invalid login credentials")
  })

  it("submits Student Sign Up fields and navigates to /student", async () => {
    const signUp = vi
      .fn()
      .mockResolvedValue({ requiresEmailConfirmation: false })
    mockUseAuth.mockReturnValue(makeAuthState({ signUp }))

    renderAuthPage()

    activateRadixTab(screen.getByRole("tab", { name: /sign up/i }))

    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/department/i)).toBeInTheDocument()
    expect(
      screen.queryByLabelText(/institution invite code/i)
    ).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: "Kavya Iyer" },
    })
    fireEvent.change(screen.getByLabelText(/department/i), {
      target: { value: "Computer Science" },
    })
    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: "kavya@northbridge.edu" },
    })
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: "secret123" },
    })
    fireEvent.click(
      screen.getByRole("button", { name: /create student account/i })
    )

    await waitFor(() => {
      expect(signUp).toHaveBeenCalledWith({
        role: "student",
        full_name: "Kavya Iyer",
        department: "Computer Science",
        email: "kavya@northbridge.edu",
        password: "secret123",
      })
    })
    expect(await screen.findByText("Student Destination")).toBeInTheDocument()
  })

  it("switches to Institution Sign Up fields, calls signUp, and navigates to /admin", async () => {
    const signUp = vi
      .fn()
      .mockResolvedValue({ requiresEmailConfirmation: false })
    mockUseAuth.mockReturnValue(makeAuthState({ signUp }))

    renderAuthPage()

    activateRadixTab(screen.getByRole("tab", { name: /sign up/i }))
    fireEvent.click(screen.getByRole("radio", { name: /institution/i }))

    expect(screen.queryByLabelText(/department/i)).not.toBeInTheDocument()
    expect(
      screen.getByLabelText(/club \/ institution name/i)
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/official email/i)).toBeInTheDocument()
    expect(
      screen.getByLabelText(/institution invite code/i)
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/club \/ institution name/i), {
      target: { value: "Robotics Lab" },
    })
    fireEvent.change(screen.getByLabelText(/official email/i), {
      target: { value: "robotics@northbridge.edu" },
    })
    fireEvent.change(screen.getByLabelText(/institution invite code/i), {
      target: { value: "CAMPUS2026" },
    })
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: "secret123" },
    })
    fireEvent.click(
      screen.getByRole("button", { name: /create institution account/i })
    )

    await waitFor(() => {
      expect(signUp).toHaveBeenCalledWith({
        role: "institution",
        institution_name: "Robotics Lab",
        email: "robotics@northbridge.edu",
        invite_code: "CAMPUS2026",
        password: "secret123",
      })
    })
    expect(await screen.findByText("Admin Destination")).toBeInTheDocument()
  })

  it("renders demo quick-login buttons in mock mode and hides them in live mode", () => {
    const switchMockRole = vi.fn()
    mockUseAuth.mockReturnValue(makeAuthState({ switchMockRole }))

    const studentRender = renderAuthPage()
    fireEvent.click(screen.getByRole("button", { name: /demo as student/i }))
    expect(switchMockRole).toHaveBeenCalledWith("student")
    expect(screen.getByText("Student Destination")).toBeInTheDocument()
    studentRender.unmount()

    const institutionRender = renderAuthPage()
    fireEvent.click(
      screen.getByRole("button", { name: /demo as institution/i })
    )
    expect(switchMockRole).toHaveBeenCalledWith("institution")
    expect(screen.getByText("Admin Destination")).toBeInTheDocument()
    institutionRender.unmount()

    vi.stubEnv("VITE_USE_MOCK", "false")
    renderAuthPage()
    expect(
      screen.queryByRole("button", { name: /demo as student/i })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /demo as institution/i })
    ).not.toBeInTheDocument()
  })

  it("redirects already authenticated users to their role dashboard", () => {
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

    renderAuthPage()
    expect(screen.getByText("Student Destination")).toBeInTheDocument()
  })
})
