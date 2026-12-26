import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { AppRoutes } from "@/App"
import { Toaster } from "@/components/ui/sonner"
import { AuthProvider } from "@/context/AuthContext"

function renderRouterAt(initialEntry: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutes />
      </MemoryRouter>
      <Toaster />
    </AuthProvider>
  )
}

describe("App routing and role integration", () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.stubEnv("VITE_USE_MOCK", "true")
    vi.stubEnv("VITE_SUPABASE_URL", "")
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "")
  })

  it("redirects unauthenticated root and protected paths to /login", async () => {
    renderRouterAt("/")

    expect(
      await screen.findByRole("heading", { name: /trackera/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /^sign in$/i })
    ).toBeInTheDocument()
  })

  it("supports Demo as Student -> /student, navigates to /student/my-events, blocks /admin, and supports logout", async () => {
    const studentSession = renderRouterAt("/student/events")

    fireEvent.click(
      await screen.findByRole("button", { name: /demo as student/i })
    )

    expect(
      await screen.findByRole("heading", { name: /discover campus events/i })
    ).toBeInTheDocument()
    expect(await screen.findByText(/hackcampus 2027/i)).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole("link", { name: /my events/i })[0])
    expect(
      await screen.findByRole("heading", { name: /my upcoming events/i })
    ).toBeInTheDocument()
    studentSession.unmount()

    const blockedAdmin = renderRouterAt("/admin")
    expect(
      await screen.findByRole("heading", { name: /discover campus events/i })
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /logout/i }))
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /^sign in$/i })
      ).toBeInTheDocument()
    })
    blockedAdmin.unmount()
  })

  it("supports Demo as Institution -> /admin, navigates to /admin/create, blocks /student, and signs out", async () => {
    const first = renderRouterAt("/login")
    fireEvent.click(
      await screen.findByRole("button", { name: /demo as institution/i })
    )
    expect(
      await screen.findByRole("heading", { name: /admin dashboard/i })
    ).toBeInTheDocument()
    expect(await screen.findByText(/hackcampus 2027/i)).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole("link", { name: /create event/i })[0])
    expect(
      await screen.findByRole("heading", { name: /create event/i })
    ).toBeInTheDocument()
    first.unmount()

    renderRouterAt("/student")
    expect(
      await screen.findByRole("heading", { name: /admin dashboard/i })
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /sign out/i }))
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /^sign in$/i })
      ).toBeInTheDocument()
    })
  })
})
