const POSTERS_BUCKET = "event-posters"
const MAX_POSTER_SIZE_BYTES = 5 * 1024 * 1024
const ALLOWED_POSTER_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
])

/** Validates poster image file MIME type and size (max 5 MB). */
export function validatePosterFile(file: File): void {
  if (!ALLOWED_POSTER_MIME_TYPES.has(file.type)) {
    throw new Error("Poster must be a PNG, JPEG, WebP, or GIF image file.")
  }

  if (file.size > MAX_POSTER_SIZE_BYTES) {
    throw new Error("Poster image must be 5 MB or smaller.")
  }
}

function sanitizePosterFilename(filename: string): string {
  const cleaned = filename
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return cleaned || "poster.png"
}

/**
 * Resolves a usable poster URL for an uploaded file:
 * creates a local preview URL in mock mode, or uploads to the `event-posters`
 * Supabase Storage bucket in live mode.
 */
export async function uploadEventPoster(file: File): Promise<string> {
  validatePosterFile(file)

  if (import.meta.env.VITE_USE_MOCK === "true") {
    return URL.createObjectURL(file)
  }

  const { supabase } = await import("@/lib/supabase")
  const safeName = sanitizePosterFilename(file.name)
  const objectPath = `posters/${Date.now()}-${crypto.randomUUID()}-${safeName}`

  const { data, error } = await supabase.storage
    .from(POSTERS_BUCKET)
    .upload(objectPath, file, { cacheControl: "3600", upsert: false })

  if (error) {
    throw new Error(error.message || "Failed to upload event poster.")
  }

  const storedPath = data?.path ?? objectPath
  const { data: urlData } = supabase.storage
    .from(POSTERS_BUCKET)
    .getPublicUrl(storedPath)

  if (!urlData?.publicUrl) {
    throw new Error("Uploaded poster did not return a public URL.")
  }

  return urlData.publicUrl
}
