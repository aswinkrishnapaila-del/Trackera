import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mockUpload = vi.fn()
const mockGetPublicUrl = vi.fn()
const mockFrom = vi.fn(() => ({
  upload: mockUpload,
  getPublicUrl: mockGetPublicUrl,
}))

vi.mock("@/lib/supabase", () => ({
  supabase: {
    storage: {
      from: mockFrom,
    },
  },
}))

import { uploadEventPoster } from "@/lib/storage"

function makeImageFile(
  name = "poster.png",
  type = "image/png",
  sizeBytes = 1024
): File {
  const bytes = new Uint8Array(sizeBytes)
  return new File([bytes], name, { type })
}

describe("poster storage helper", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv("VITE_USE_MOCK", "true")
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it("rejects non-image files and images over 5 MB", async () => {
    await expect(
      uploadEventPoster(makeImageFile("agenda.pdf", "application/pdf", 512))
    ).rejects.toThrow(/image/i)

    await expect(
      uploadEventPoster(
        makeImageFile("huge.png", "image/png", 5 * 1024 * 1024 + 1)
      )
    ).rejects.toThrow(/5\s*mb/i)
  })

  it("returns URL.createObjectURL(file) in mock mode without calling Supabase", async () => {
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:mock-poster-preview")

    const url = await uploadEventPoster(
      makeImageFile("campus.webp", "image/webp")
    )

    expect(url).toBe("blob:mock-poster-preview")
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(mockFrom).not.toHaveBeenCalled()
  })

  it("uploads to Supabase bucket event-posters and returns the public URL in live mode", async () => {
    vi.stubEnv("VITE_USE_MOCK", "false")
    mockUpload.mockResolvedValue({
      data: {
        id: "obj-1",
        path: "posters/uploaded-banner.png",
        fullPath: "event-posters/posters/uploaded-banner.png",
      },
      error: null,
    })
    mockGetPublicUrl.mockReturnValue({
      data: {
        publicUrl:
          "https://proj.supabase.co/storage/v1/object/public/event-posters/posters/uploaded-banner.png",
      },
    })

    const file = makeImageFile("Spring Poster.png", "image/png")
    const url = await uploadEventPoster(file)

    expect(mockFrom).toHaveBeenCalledWith("event-posters")
    expect(mockUpload).toHaveBeenCalledWith(
      expect.stringMatching(/^posters\/.+spring-poster\.png$/),
      file,
      { cacheControl: "3600", upsert: false }
    )
    expect(mockGetPublicUrl).toHaveBeenCalledWith("posters/uploaded-banner.png")
    expect(url).toBe(
      "https://proj.supabase.co/storage/v1/object/public/event-posters/posters/uploaded-banner.png"
    )
  })

  it("surfaces Supabase storage upload failures", async () => {
    vi.stubEnv("VITE_USE_MOCK", "false")
    mockUpload.mockResolvedValue({
      data: null,
      error: { message: "Bucket event-posters not found" },
    })

    await expect(uploadEventPoster(makeImageFile())).rejects.toThrow(
      /bucket event-posters not found/i
    )
    expect(mockGetPublicUrl).not.toHaveBeenCalled()
  })
})
