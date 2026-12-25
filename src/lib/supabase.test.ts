import { beforeEach, describe, expect, it, vi } from "vitest"

describe("supabase client", () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it("throws when VITE_SUPABASE_URL is missing", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "")
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-anon-key")

    await expect(import("@/lib/supabase")).rejects.toThrow(
      /VITE_SUPABASE_URL/
    )
  })

  it("throws when VITE_SUPABASE_ANON_KEY is missing", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co")
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "   ")

    await expect(import("@/lib/supabase")).rejects.toThrow(
      /VITE_SUPABASE_ANON_KEY/
    )
  })

  it("exports a configured Supabase client when env variables are set", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co")
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-anon-key")

    const { supabase } = await import("@/lib/supabase")

    expect(supabase).toBeDefined()
    expect(typeof supabase.auth.getSession).toBe("function")
  })
})
