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

  it("rejects switchMockRole, resolves role from profiles table, and skips redundant query on TOKEN_REFRESHED", async () => {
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
    expect(from).toHaveBeenCalledWith("profiles")
    expect(eq).toHaveBeenCalledWith("id", "live-user-1")
    expect(result.current.profile).toEqual({
      id: "live-user-1",
      email: "admin@northbridge.edu",
      full_name: "Events Office",
      role: "institution",
      institution_name: "Northbridge Events",
    })

    act(() => {
      authCallback?.("TOKEN_REFRESHED", {
        user: { ...liveUser },
      } as Session)
    })
    expect(result.current.loading).toBe(false)
    expect(maybeSingle).toHaveBeenCalledTimes(1)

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

  it("never elevates to institution via user_metadata when profiles query errors or row has invalid role", async () => {
    let authCallback:
      ((event: AuthChangeEvent, session: Session | null) => void) | null = null
    const maybeSingle = vi
      .fn()
      .mockResolvedValueOnce({
        data: null,
        error: new Error("RLS denied"),
      })
      .mockResolvedValueOnce({
        data: {
          id: "live-user-2",
          email: "spoof2@northbridge.edu",
          full_name: "Pending Admin",
          role: "pending",
        },
        error: null,
      })
    const eq = vi.fn(() => ({ maybeSingle }))
    const select = vi.fn(() => ({ eq }))
    const from = vi.fn(() => ({ select }))

    vi.doMock("@/lib/supabase", () => ({
      supabase: {
        auth: {
          onAuthStateChange: vi.fn((cb) => {
            authCallback = cb
            return { data: { subscription: { unsubscribe: vi.fn() } } }
          }),
          signInWithPassword: vi.fn(),
          signUp: vi.fn(),
          signOut: vi.fn().mockResolvedValue({ error: null }),
        },
        from,
      },
    }))

    const { AuthProvider, useAuth } = await import("@/context/AuthContext")
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })
    await waitFor(() => expect(authCallback).not.toBeNull())

    act(() => {
      authCallback?.("SIGNED_IN", {
        user: createFakeUser({
          id: "live-user-1",
          user_metadata: {
            role: "institution",
            institution_name: "Spoofed Club",
          },
        }),
      } as Session)
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.profile).toBeNull()

    act(() => {
      authCallback?.("SIGNED_IN", {
        user: createFakeUser({
          id: "live-user-2",
          user_metadata: {
            role: "institution",
            institution_name: "Spoofed Club",
          },
        }),
      } as Session)
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.profile).toBeNull()
  })

  it("ignores stale in-flight profile fetch after rapid sign-out or user switch", async () => {
    let authCallback:
      ((event: AuthChangeEvent, session: Session | null) => void) | null = null
    type ProfileQueryResult = {
      data: Record<string, unknown> | null
      error: Error | null
    }
    const resolvers: Array<(value: ProfileQueryResult) => void> = []
    const maybeSingle = vi.fn(
      () =>
        new Promise<ProfileQueryResult>((resolve) => {
          resolvers.push(resolve)
        })
    )
    const eq = vi.fn(() => ({ maybeSingle }))
    const select = vi.fn(() => ({ eq }))
    const from = vi.fn(() => ({ select }))

    vi.doMock("@/lib/supabase", () => ({
      supabase: {
        auth: {
          onAuthStateChange: vi.fn((cb) => {
            authCallback = cb
            return { data: { subscription: { unsubscribe: vi.fn() } } }
          }),
          signInWithPassword: vi.fn(),
          signUp: vi.fn(),
          signOut: vi.fn().mockResolvedValue({ error: null }),
        },
        from,
      },
    }))

    const { AuthProvider, useAuth } = await import("@/context/AuthContext")
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })
    await waitFor(() => expect(authCallback).not.toBeNull())

    act(() => {
      authCallback?.("SIGNED_IN", {
        user: createFakeUser({ id: "user-a", email: "a@northbridge.edu" }),
      } as Session)
    })
    await waitFor(() => expect(resolvers).toHaveLength(1))

    act(() => {
      authCallback?.("SIGNED_IN", {
        user: createFakeUser({ id: "user-b", email: "b@northbridge.edu" }),
      } as Session)
    })
    await waitFor(() => expect(resolvers).toHaveLength(2))

    await act(async () => {
      resolvers[1]({
        data: {
          id: "user-b",
          email: "b@northbridge.edu",
          full_name: "User B",
          role: "institution",
        },
        error: null,
      })
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.profile?.id).toBe("user-b")

    await act(async () => {
      resolvers[0]({
        data: {
          id: "user-a",
          email: "a@northbridge.edu",
          full_name: "Stale User A",
          role: "student",
        },
        error: null,
      })
    })
    expect(result.current.profile?.id).toBe("user-b")

    act(() => {
      authCallback?.("SIGNED_OUT", null)
    })
    expect(result.current.user).toBeNull()
    expect(result.current.profile).toBeNull()
  })

  it("passes signup metadata to Supabase, upserts immediate session profiles, and surfaces confirmation state", async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null })
    const from = vi.fn(() => ({ upsert }))
    const signUp = vi
      .fn()
      .mockResolvedValueOnce({
        data: { user: createFakeUser(), session: null },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          user: createFakeUser({ id: "live-user-2" }),
          session: { user: createFakeUser({ id: "live-user-2" }) },
        },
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
        from,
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
      signUpResult = await result.current.signUp({
        role: "student",
        full_name: "Priya Nair",
        department: "Biotechnology",
        email: "priya2@northbridge.edu",
        password: "password123",
      })
    })
    expect(signUpResult).toEqual({ requiresEmailConfirmation: false })
    expect(upsert).toHaveBeenCalledWith({
      id: "live-user-2",
      email: "priya2@northbridge.edu",
      full_name: "Priya Nair",
      role: "student",
      department: "Biotechnology",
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
