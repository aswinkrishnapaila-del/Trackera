import { act, renderHook, waitFor } from "@testing-library/react"
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { MOCK_CURRENT_INSTITUTION, MOCK_CURRENT_STUDENT } from "@/lib/mockData"

function createFakeUser(overrides: Partial<User> = {}): User {
  return {
    id: "live-user-1",
    email: "student@northbridge.edu",
    app_metadata: {},
    user_metadata: {
      full_name: "Priya Nair",
      role: "student",
      department: "Biotechnology",
    },
    aud: "authenticated",
    created_at: "2026-12-25T10:00:00Z",
    ...overrides,
  } as User
}

describe("AuthContext (mock mode)", () => {
  beforeEach(() => {
    vi.resetModules()
    sessionStorage.clear()
    vi.stubEnv("VITE_USE_MOCK", "true")
    vi.stubEnv("VITE_SUPABASE_URL", "")
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "")
  })

  it("initializes signed out without crashing when Supabase env vars are blank", async () => {
    const { AuthProvider, useAuth } = await import("@/context/AuthContext")

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.user).toBeNull()
    expect(result.current.profile).toBeNull()
  })

  it("switches roles immediately with switchMockRole in mock mode", async () => {
    const { AuthProvider, useAuth } = await import("@/context/AuthContext")

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })
    await waitFor(() => expect(result.current.loading).toBe(false))

    act(() => {
      result.current.switchMockRole("student")
    })
    expect(result.current.user?.id).toBe(MOCK_CURRENT_STUDENT.id)
    expect(result.current.profile).toEqual(MOCK_CURRENT_STUDENT)

    act(() => {
      result.current.switchMockRole("institution")
    })
    expect(result.current.user?.id).toBe(MOCK_CURRENT_INSTITUTION.id)
    expect(result.current.profile).toEqual(MOCK_CURRENT_INSTITUTION)
  })

  it("validates CAMPUS2026 invite code for institution signUp and supports signOut + signIn", async () => {
    const { AuthProvider, useAuth } = await import("@/context/AuthContext")

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })
    await waitFor(() => expect(result.current.loading).toBe(false))

    await expect(
      result.current.signUp({
        role: "institution",
        institution_name: "Robotics Guild",
        email: "robotics@northbridge.edu",
        invite_code: "WRONG-CODE",
        password: "password123",
      })
    ).rejects.toThrow(/invite code/i)
    expect(result.current.user).toBeNull()

    await act(async () => {
      const res = await result.current.signUp({
        role: "institution",
        institution_name: "Robotics Guild",
        email: "robotics@northbridge.edu",
        invite_code: "CAMPUS2026",
        password: "password123",
      })
      expect(res.requiresEmailConfirmation).toBe(false)
    })

    expect(result.current.profile?.role).toBe("institution")
    expect(result.current.profile?.institution_name).toBe("Robotics Guild")

    await act(async () => {
      await result.current.signOut()
    })
    expect(result.current.user).toBeNull()
    expect(result.current.profile).toBeNull()

    await expect(
      result.current.signIn("robotics@northbridge.edu", "wrong-password")
    ).rejects.toThrow(/invalid/i)

    await act(async () => {
      await result.current.signIn("robotics@northbridge.edu", "password123")
    })
    expect(result.current.profile?.email).toBe("robotics@northbridge.edu")
    expect(result.current.profile?.role).toBe("institution")
  })

  it("creates student account on signUp with department and full_name", async () => {
    const { AuthProvider, useAuth } = await import("@/context/AuthContext")

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.signUp({
        role: "student",
        full_name: "Kavya Iyer",
        department: "Mechanical Engineering",
        email: "kavya@northbridge.edu",
        password: "password123",
      })
    })

    expect(result.current.profile).toMatchObject({
      email: "kavya@northbridge.edu",
      full_name: "Kavya Iyer",
      role: "student",
      department: "Mechanical Engineering",
    })
  })
})

describe("AuthContext (live mode)", () => {
  beforeEach(() => {
    vi.resetModules()
    sessionStorage.clear()
    vi.stubEnv("VITE_USE_MOCK", "false")
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co")
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-anon-key")
  })

  it("rejects switchMockRole and resolves role from Supabase profiles table on auth change", async () => {
    let authCallback:
      ((event: AuthChangeEvent, session: Session | null) => void) | null = null
    const unsubscribe = vi.fn()
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: "live-user-1",
        email: "admin@northbridge.edu",
        full_name: "Events Office",
        role: "institution",
        institution_name: "Northbridge Events",
      },
      error: null,
    })
    const eq = vi.fn(() => ({ maybeSingle }))
    const select = vi.fn(() => ({ eq }))
    const from = vi.fn(() => ({ select }))

    const signOut = vi
      .fn()
      .mockResolvedValueOnce({ error: new Error("offline") })
      .mockResolvedValueOnce({ error: null })

    vi.doMock("@/lib/supabase", () => ({
      supabase: {
        auth: {
          onAuthStateChange: vi.fn((cb) => {
            authCallback = cb
            return { data: { subscription: { unsubscribe } } }
          }),
          signInWithPassword: vi.fn().mockResolvedValue({
            data: { user: null, session: null },
            error: null,
          }),
          signUp: vi.fn(),
          signOut,
        },
        from,
      },
    }))

    const { AuthProvider, useAuth } = await import("@/context/AuthContext")

    const { result, unmount } = renderHook(() => useAuth(), {
      wrapper: AuthProvider,
    })

    expect(() => result.current.switchMockRole("institution")).toThrow(
      /VITE_USE_MOCK/i
    )

    const liveUser = createFakeUser({
      id: "live-user-1",
      email: "admin@northbridge.edu",
    })
    await waitFor(() => expect(authCallback).not.toBeNull())
    act(() => {
      authCallback?.("INITIAL_SESSION", { user: liveUser } as Session)
    })

    await waitFor(() => expect(result.current.loading).toBe(false))

    act(() => {
      authCallback?.("TOKEN_REFRESHED", {
        user: { ...liveUser },
      } as Session)
    })
    expect(result.current.loading).toBe(false)
    expect(from).toHaveBeenCalledWith("profiles")
    expect(eq).toHaveBeenCalledWith("id", "live-user-1")
    expect(result.current.profile).toEqual({
      id: "live-user-1",
      email: "admin@northbridge.edu",
      full_name: "Events Office",
      role: "institution",
      institution_name: "Northbridge Events",
    })

    await act(async () => {
      await result.current.signOut()
    })
    expect(signOut).toHaveBeenNthCalledWith(1)
    expect(signOut).toHaveBeenNthCalledWith(2, { scope: "local" })

    act(() => {
      authCallback?.("SIGNED_OUT", null)
    })
    expect(result.current.user).toBeNull()
    expect(result.current.profile).toBeNull()

    unmount()
    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })

  it("passes signup metadata to Supabase and surfaces email confirmation status", async () => {
    const signUp = vi.fn().mockResolvedValue({
      data: { user: createFakeUser(), session: null },
      error: null,
    })
    const signInWithPassword = vi.fn().mockResolvedValue({
      data: { user: createFakeUser(), session: { user: createFakeUser() } },
      error: null,
    })

    vi.doMock("@/lib/supabase", () => ({
      supabase: {
        auth: {
          onAuthStateChange: vi.fn((cb) => {
            cb("INITIAL_SESSION", null)
            return { data: { subscription: { unsubscribe: vi.fn() } } }
          }),
          signInWithPassword,
          signUp,
          signOut: vi.fn().mockResolvedValue({ error: null }),
        },
        from: vi.fn(),
      },
    }))

    const { AuthProvider, useAuth } = await import("@/context/AuthContext")
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })

    await waitFor(() => expect(result.current.loading).toBe(false))

    let signUpResult: { requiresEmailConfirmation: boolean } | undefined
    await act(async () => {
      signUpResult = await result.current.signUp({
        role: "student",
        full_name: "Priya Nair",
        department: "Biotechnology",
        email: "priya@northbridge.edu",
        password: "password123",
      })
    })

    expect(signUpResult).toEqual({ requiresEmailConfirmation: true })
    expect(signUp).toHaveBeenCalledWith({
      email: "priya@northbridge.edu",
      password: "password123",
      options: {
        data: {
          role: "student",
          full_name: "Priya Nair",
          department: "Biotechnology",
        },
      },
    })

    await act(async () => {
      await result.current.signIn("priya@northbridge.edu", "password123")
    })
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "priya@northbridge.edu",
      password: "password123",
    })
  })
})
