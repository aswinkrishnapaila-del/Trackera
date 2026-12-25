import { createClient, type SupabaseClient } from "@supabase/supabase-js"

/**
 * Validates credentials and constructs a Supabase JS client.
 *
 * @throws {Error} When either the project URL or anonymous key is blank.
 */
export function createSupabaseClient(
  supabaseUrl: string | undefined,
  supabaseAnonKey: string | undefined
): SupabaseClient {
  const url = supabaseUrl?.trim()
  if (!url) {
    throw new Error(
      "Missing VITE_SUPABASE_URL environment variable for Supabase client."
    )
  }

  const anonKey = supabaseAnonKey?.trim()
  if (!anonKey) {
    throw new Error(
      "Missing VITE_SUPABASE_ANON_KEY environment variable for Supabase client."
    )
  }

  return createClient(url, anonKey)
}

/** Singleton Supabase client configured from Vite environment variables. */
export const supabase: SupabaseClient = createSupabaseClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)
