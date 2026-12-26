import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import type { Session, User } from "@supabase/supabase-js"

import type { Profile, SignUpPayload, SignUpResult, UserRole } from "@/types"
import { MOCK_CURRENT_INSTITUTION, MOCK_CURRENT_STUDENT } from "@/lib/mockData"

/** Default invite code validated in browser mock mode for institution sign-ups. */
export const MOCK_INSTITUTION_INVITE_CODE = "CAMPUS2026"

const MOCK_SESSION_STORAGE_KEY = "trackera_mock_auth_profile"
const MOCK_ACCOUNTS_STORAGE_KEY = "trackera_mock_auth_accounts"

interface StoredMockAccount {
  password: string
  profile: Profile
}

/** Authentication state and actions exposed by AuthContext. */
export interface AuthContextValue {
  user: User | null
  profile: Profile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (payload: SignUpPayload) => Promise<SignUpResult>
  signOut: () => Promise<void>
  switchMockRole: (role: UserRole) => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function isMockMode(): boolean {
  return import.meta.env.VITE_USE_MOCK === "true"
}

function isUserRole(value: unknown): value is UserRole {
  return value === "student" || value === "institution"
}

function buildMockUser(profile: Profile): User {
  return {
    id: profile.id,
    email: profile.email,
    app_metadata: { provider: "mock" },
    user_metadata: {
      full_name: profile.full_name,
      role: profile.role,
      department: profile.department,
      institution_name: profile.institution_name,
    },
    aud: "authenticated",
    created_at: "2026-12-25T00:00:00Z",
  } as User
}

function readStorageJson<T>(key: string): T | null {
  try {
    const raw = window.sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeStorageJson(key: string, value: unknown): void {
  try {
    if (value === null) {
      window.sessionStorage.removeItem(key)
      return
    }
    window.sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota/privacy-mode errors in mock persistence.
  }
}

function readMockAccounts(): Record<string, StoredMockAccount> {
  return (
    readStorageJson<Record<string, StoredMockAccount>>(
      MOCK_ACCOUNTS_STORAGE_KEY
    ) ?? {}
  )
}

function normalizeProfileRow(row: unknown, fallbackUser: User): Profile | null {
  if (!row || typeof row !== "object") {
    return null
  }

  const record = row as Record<string, unknown>
  if (!isUserRole(record.role)) {
    return null
  }

  const id = typeof record.id === "string" ? record.id : fallbackUser.id
  const email =
    typeof record.email === "string" ? record.email : (fallbackUser.email ?? "")
  const fullName =
    typeof record.full_name === "string" && record.full_name.trim()
      ? record.full_name
      : typeof record.institution_name === "string" &&
          record.institution_name.trim()
        ? record.institution_name
        : email

  return {
    id,
    email,
    full_name: fullName,
    role: record.role,
    ...(typeof record.department === "string" && record.department
      ? { department: record.department }
      : {}),
    ...(typeof record.institution_name === "string" && record.institution_name
      ? { institution_name: record.institution_name }
      : {}),
  }
}

function profileFromUserMetadata(user: User): Profile | null {
  const meta = user.user_metadata as Record<string, unknown> | undefined
  // Only allow safe student-role fallback from client-writable metadata when no profile row exists yet.
  if (!meta || meta.role !== "student") {
    return null
  }

  const email = user.email ?? ""
  const fullName =
    typeof meta.full_name === "string" && meta.full_name.trim()
      ? meta.full_name
      : email

  return {
    id: user.id,
    email,
    full_name: fullName,
    role: "student",
    ...(typeof meta.department === "string" && meta.department
      ? { department: meta.department }
      : {}),
  }
}

/** Provides authentication state, Supabase/mock auth actions, and profile role lookup. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const mockMode = isMockMode()

  const initialMockProfile = useMemo(() => {
    if (!mockMode) {
      return null
    }
    const stored = readStorageJson<Profile>(MOCK_SESSION_STORAGE_KEY)
    return stored && isUserRole(stored.role) ? stored : null
  }, [mockMode])

  const [session, setSession] = useState<Session | null>(null)
  const [authInitialized, setAuthInitialized] = useState<boolean>(mockMode)
  const [mockProfile, setMockProfile] = useState<Profile | null>(
    initialMockProfile
  )
  const [profileState, setProfileState] = useState<{
    userId: string | null
    profile: Profile | null
    loaded: boolean
  }>({ userId: null, profile: null, loaded: false })
  const loadedUserIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (mockMode) {
      return
    }

    let mounted = true
    let unsubscribe: (() => void) | undefined

    void (async () => {
      try {
        const { supabase } = await import("@/lib/supabase")
        if (!mounted) {
          return
        }

        const { data } = supabase.auth.onAuthStateChange(
          (_event, nextSession) => {
            if (!mounted) {
              return
            }
            setSession(nextSession)
            if (!nextSession?.user) {
              loadedUserIdRef.current = null
              setProfileState({ userId: null, profile: null, loaded: true })
            }
            setAuthInitialized(true)
          }
        )
        unsubscribe = () => {
          data.subscription.unsubscribe()
        }
      } catch (error) {
        console.error("Failed to initialize Supabase auth listener:", error)
        if (mounted) {
          setAuthInitialized(true)
        }
      }
    })()

    return () => {
      mounted = false
      unsubscribe?.()
    }
  }, [mockMode])

  const liveUser = session?.user ?? null

  useEffect(() => {
    if (mockMode || !authInitialized || !liveUser) {
      return
    }

    const targetUser = liveUser
    if (loadedUserIdRef.current === targetUser.id) {
      return
    }

    let cancelled = false

    void (async () => {
      let resolved: Profile | null = null
      try {
        const { supabase } = await import("@/lib/supabase")
        const { data, error } = await supabase
          .from("profiles")
          .select("id, email, full_name, role, department, institution_name")
          .eq("id", targetUser.id)
          .maybeSingle()

        if (cancelled) {
          return
        }

        if (error) {
          console.error("Failed to fetch user profile:", error)
          resolved = null
        } else if (data !== null) {
          resolved = normalizeProfileRow(data, targetUser)
        } else {
          resolved = profileFromUserMetadata(targetUser)
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Unexpected error resolving user profile:", error)
          resolved = null
        }
      }

      if (!cancelled) {
        loadedUserIdRef.current = targetUser.id
        setProfileState({
          userId: targetUser.id,
          profile: resolved,
          loaded: true,
        })
      }
    })()

    return () => {
      cancelled = true
    }
  }, [mockMode, authInitialized, liveUser])

  const switchMockRole = useCallback((role: UserRole) => {
    if (!isMockMode()) {
      throw new Error(
        "switchMockRole can only be used when VITE_USE_MOCK=true."
      )
    }

    const nextProfile =
      role === "institution"
        ? { ...MOCK_CURRENT_INSTITUTION }
        : { ...MOCK_CURRENT_STUDENT }

    writeStorageJson(MOCK_SESSION_STORAGE_KEY, nextProfile)
    setMockProfile(nextProfile)
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const trimmedEmail = email.trim()
    if (!trimmedEmail || !password) {
      throw new Error("Email and password are required.")
    }

    if (isMockMode()) {
      const normalized = trimmedEmail.toLowerCase()
      const accounts = readMockAccounts()
      const registered = accounts[normalized]

      if (registered) {
        if (registered.password !== password) {
          throw new Error("Invalid email or password.")
        }
        writeStorageJson(MOCK_SESSION_STORAGE_KEY, registered.profile)
        setMockProfile(registered.profile)
        return
      }

      const fallbackProfile: Profile =
        normalized === MOCK_CURRENT_INSTITUTION.email.toLowerCase()
          ? { ...MOCK_CURRENT_INSTITUTION }
          : { ...MOCK_CURRENT_STUDENT, email: trimmedEmail }

      writeStorageJson(MOCK_SESSION_STORAGE_KEY, fallbackProfile)
      setMockProfile(fallbackProfile)
      return
    }

    const { supabase } = await import("@/lib/supabase")
    const { error } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    })
    if (error) {
      throw error
    }
  }, [])

  const signUp = useCallback(
    async (payload: SignUpPayload): Promise<SignUpResult> => {
      const trimmedEmail = payload.email.trim()
      if (!trimmedEmail || payload.password.length < 6) {
        throw new Error(
          "A valid email and password of at least 6 characters are required."
        )
      }

      if (payload.role === "student") {
        if (!payload.full_name.trim() || !payload.department.trim()) {
          throw new Error("Full name and department are required.")
        }
      } else {
        if (!payload.institution_name.trim() || !payload.invite_code.trim()) {
          throw new Error("Institution name and invite code are required.")
        }
      }

      if (isMockMode()) {
        if (
          payload.role === "institution" &&
          payload.invite_code.trim() !== MOCK_INSTITUTION_INVITE_CODE
        ) {
          throw new Error("Invalid institution invite code.")
        }

        const normalized = trimmedEmail.toLowerCase()
        const accounts = readMockAccounts()
        if (accounts[normalized]) {
          throw new Error("An account with this email already exists.")
        }

        const nextProfile: Profile =
          payload.role === "student"
            ? {
                id: `student-${crypto.randomUUID()}`,
                email: trimmedEmail,
                full_name: payload.full_name.trim(),
                role: "student",
                department: payload.department.trim(),
              }
            : {
                id: `inst-${crypto.randomUUID()}`,
                email: trimmedEmail,
                full_name: payload.institution_name.trim(),
                role: "institution",
                institution_name: payload.institution_name.trim(),
              }

        accounts[normalized] = {
          password: payload.password,
          profile: nextProfile,
        }
        writeStorageJson(MOCK_ACCOUNTS_STORAGE_KEY, accounts)
        writeStorageJson(MOCK_SESSION_STORAGE_KEY, nextProfile)
        setMockProfile(nextProfile)

        return { requiresEmailConfirmation: false }
      }

      const metadata =
        payload.role === "student"
          ? {
              role: "student",
              full_name: payload.full_name.trim(),
              department: payload.department.trim(),
            }
          : {
              role: "institution",
              full_name: payload.institution_name.trim(),
              institution_name: payload.institution_name.trim(),
              invite_code: payload.invite_code.trim(),
            }

      const { supabase } = await import("@/lib/supabase")
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password: payload.password,
        options: { data: metadata },
      })
      if (error) {
        throw error
      }

      if (data.session && data.user && typeof supabase.from === "function") {
        const profileRecord: Profile =
          payload.role === "student"
            ? {
                id: data.user.id,
                email: trimmedEmail,
                full_name: payload.full_name.trim(),
                role: "student",
                department: payload.department.trim(),
              }
            : {
                id: data.user.id,
                email: trimmedEmail,
                full_name: payload.institution_name.trim(),
                role: "institution",
                institution_name: payload.institution_name.trim(),
              }

        try {
          await supabase.from("profiles").upsert(profileRecord)
        } catch {
          // Trigger-managed profiles tables may disallow client writes.
        }
      }

      return { requiresEmailConfirmation: !data.session }
    },
    []
  )

  const signOut = useCallback(async () => {
    if (isMockMode()) {
      writeStorageJson(MOCK_SESSION_STORAGE_KEY, null)
      setMockProfile(null)
      return
    }

    try {
      const { supabase } = await import("@/lib/supabase")
      const { error } = await supabase.auth.signOut()
      if (error) {
        await supabase.auth.signOut({ scope: "local" })
      }
    } finally {
      loadedUserIdRef.current = null
      setSession(null)
      setProfileState({ userId: null, profile: null, loaded: true })
    }
  }, [])

  const user = useMemo(() => {
    if (mockMode) {
      return mockProfile ? buildMockUser(mockProfile) : null
    }
    return liveUser
  }, [mockMode, mockProfile, liveUser])

  const liveProfile =
    liveUser && profileState.userId === liveUser.id
      ? profileState.profile
      : null
  const profileLoading = Boolean(
    liveUser && (!profileState.loaded || profileState.userId !== liveUser.id)
  )

  const profile = mockMode ? mockProfile : liveProfile
  const loading = mockMode ? false : !authInitialized || profileLoading

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      signIn,
      signUp,
      signOut,
      switchMockRole,
    }),
    [user, profile, loading, signIn, signUp, signOut, switchMockRole]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/** Reads the nearest AuthContext value; throws if called outside AuthProvider. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
