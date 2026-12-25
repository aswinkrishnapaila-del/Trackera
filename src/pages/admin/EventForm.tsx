import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react"
import { ArrowLeft, ImagePlus, Loader2, RotateCcw, Trash2 } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { toast } from "sonner"

import { useAdminEvents } from "@/components/admin/AdminLayout"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/context/AuthContext"
import { createEvent, getEventById, updateEvent } from "@/lib/api"
import { uploadEventPoster, validatePosterFile } from "@/lib/storage"
import type { CampusEvent, EventCategory } from "@/types"

const EVENT_CATEGORIES: readonly EventCategory[] = [
  "Tech",
  "Cultural",
  "Sports",
  "Workshop",
  "Seminar",
]

interface EventLoadState {
  eventId: string | null
  event: CampusEvent | null
  error: string | null
}

function EventFormInner({
  initialEvent,
  defaultOrganizerName,
  creatorId,
  onSaved,
}: {
  initialEvent?: CampusEvent
  defaultOrganizerName: string
  creatorId?: string
  onSaved: (event: CampusEvent) => void
}) {
  const navigate = useNavigate()
  const isEditMode = Boolean(initialEvent)

  const [title, setTitle] = useState(initialEvent?.title ?? "")
  const [category, setCategory] = useState<EventCategory>(
    initialEvent?.category ?? "Tech"
  )
  const [organizerName, setOrganizerName] = useState(
    initialEvent?.organizer_name ?? defaultOrganizerName
  )
  const [date, setDate] = useState(initialEvent?.date ?? "")
  const [time, setTime] = useState(initialEvent?.time ?? "")
  const [location, setLocation] = useState(initialEvent?.location ?? "")
  const [maxCapacity, setMaxCapacity] = useState(
    initialEvent?.max_capacity != null ? String(initialEvent.max_capacity) : ""
  )
  const [description, setDescription] = useState(
    initialEvent?.description ?? ""
  )
  const [existingPosterUrl, setExistingPosterUrl] = useState(
    initialEvent?.poster_url ?? ""
  )
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const unsubmittedPreviewRef = useRef<string | null>(null)

  function revokePendingPreview() {
    if (unsubmittedPreviewRef.current) {
      URL.revokeObjectURL(unsubmittedPreviewRef.current)
      unsubmittedPreviewRef.current = null
    }
  }

  useEffect(() => {
    return () => {
      if (unsubmittedPreviewRef.current) {
        URL.revokeObjectURL(unsubmittedPreviewRef.current)
        unsubmittedPreviewRef.current = null
      }
    }
  }, [])

  function handlePosterFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) {
      return
    }

    try {
      validatePosterFile(file)
    } catch (err) {
      e.target.value = ""
      setFormError(
        err instanceof Error ? err.message : "Invalid poster image selected."
      )
      return
    }

    revokePendingPreview()
    const preview = URL.createObjectURL(file)
    unsubmittedPreviewRef.current = preview
    setLocalPreviewUrl(preview)
    setSelectedFile(file)
    setFormError(null)
  }

  function handleRemovePoster() {
    revokePendingPreview()
    setLocalPreviewUrl(null)
    setSelectedFile(null)
    setExistingPosterUrl("")
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const trimmedTitle = title.trim()
    const trimmedOrganizer = organizerName.trim()
    const trimmedDate = date.trim()
    const trimmedTime = time.trim()
    const trimmedLocation = location.trim()
    const trimmedDescription = description.trim()
    const trimmedCapacity = maxCapacity.trim()

    if (
      !trimmedTitle ||
      !trimmedOrganizer ||
      !trimmedDate ||
      !trimmedTime ||
      !trimmedLocation ||
      !trimmedDescription
    ) {
      setFormError("All required event fields must be filled.")
      return
    }

    let parsedCapacity: number | undefined
    if (trimmedCapacity) {
      const numeric = Number(trimmedCapacity)
      if (!Number.isInteger(numeric) || numeric < 1) {
        setFormError("Max capacity must be a positive whole number.")
        return
      }
      parsedCapacity = numeric
    }

    setSubmitting(true)
    setFormError(null)

    try {
      let resolvedPosterUrl = existingPosterUrl.trim() || undefined
      let pendingMockBlob = false

      if (selectedFile) {
        if (import.meta.env.VITE_USE_MOCK === "true") {
          resolvedPosterUrl =
            localPreviewUrl ?? (await uploadEventPoster(selectedFile))
          pendingMockBlob = true
        } else {
          const uploadedUrl = await uploadEventPoster(selectedFile)
          resolvedPosterUrl = uploadedUrl
          setExistingPosterUrl(uploadedUrl)
          setSelectedFile(null)
          setLocalPreviewUrl(null)
          revokePendingPreview()
        }
      }

      const baseFields = {
        title: trimmedTitle,
        category,
        organizer_name: trimmedOrganizer,
        date: trimmedDate,
        time: trimmedTime,
        location: trimmedLocation,
        description: trimmedDescription,
      }

      const saved =
        isEditMode && initialEvent
          ? await updateEvent(initialEvent.id, {
              ...baseFields,
              max_capacity: parsedCapacity ?? null,
              poster_url: resolvedPosterUrl ?? null,
            })
          : await createEvent({
              ...baseFields,
              ...(parsedCapacity !== undefined
                ? { max_capacity: parsedCapacity }
                : {}),
              ...(resolvedPosterUrl ? { poster_url: resolvedPosterUrl } : {}),
              ...(creatorId ? { created_by: creatorId } : {}),
            })

      if (pendingMockBlob) {
        // Transfer ownership of the uploaded mock preview URL only after saving succeeds.
        unsubmittedPreviewRef.current = null
      }

      onSaved(saved)
      toast.success(
        isEditMode ? `Updated "${saved.title}".` : `Published "${saved.title}".`
      )
      navigate("/admin", { replace: true })
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not save event details."
      setFormError(message)
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  const activePreviewUrl = localPreviewUrl ?? (existingPosterUrl || null)

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5">
          <Link to="/admin">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Back to Dashboard</span>
          </Link>
        </Button>

        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {isEditMode ? "Edit Event" : "Create Event"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isEditMode
              ? "Update schedule details, capacity limits, or poster imagery."
              : "Publish a new campus activity to the Student discovery feed."}
          </p>
        </div>
      </div>

      <Card className="rounded-2xl border-border/70 p-0 shadow-xs">
        <CardContent className="p-6">
          <form
            noValidate
            onSubmit={(e) => void handleSubmit(e)}
            className="space-y-6"
          >
            {formError ? (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
              >
                {formError}
              </div>
            ) : null}

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="event-title">Event Title</Label>
                <Input
                  id="event-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., HackCampus 2027"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="event-category">Category</Label>
                <Select
                  value={category}
                  onValueChange={(value) => setCategory(value as EventCategory)}
                >
                  <SelectTrigger
                    id="event-category"
                    aria-label="Category"
                    className="h-9 w-full"
                  >
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {EVENT_CATEGORIES.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="event-organizer">Organizer Name</Label>
                <Input
                  id="event-organizer"
                  value={organizerName}
                  onChange={(e) => setOrganizerName(e.target.value)}
                  placeholder="e.g., ACM Student Chapter"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="event-date">Date</Label>
                <Input
                  id="event-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="event-time">Time</Label>
                <Input
                  id="event-time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  placeholder="e.g., 09:00 AM"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="event-location">Location</Label>
                <Input
                  id="event-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Innovation Commons, Hall A"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="event-capacity">
                  Max Capacity{" "}
                  <span className="font-normal text-muted-foreground">
                    (Optional)
                  </span>
                </Label>
                <Input
                  id="event-capacity"
                  type="number"
                  min={1}
                  value={maxCapacity}
                  onChange={(e) => setMaxCapacity(e.target.value)}
                  placeholder="Unlimited if blank"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="event-description">Description</Label>
                <Textarea
                  id="event-description"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share agenda highlights, prerequisites, or room details..."
                />
              </div>

              <div className="space-y-2.5 sm:col-span-2">
                <Label htmlFor="event-poster">
                  Poster Image{" "}
                  <span className="font-normal text-muted-foreground">
                    (PNG, JPEG, WebP, or GIF up to 5 MB)
                  </span>
                </Label>

                <div className="flex flex-col gap-4 rounded-xl border border-dashed border-border p-4 sm:flex-row sm:items-center">
                  <div className="flex h-24 w-40 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted/50">
                    {activePreviewUrl ? (
                      <img
                        src={activePreviewUrl}
                        alt="Event poster preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImagePlus
                        className="size-6 text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="flex-1 space-y-2">
                    <Input
                      ref={fileInputRef}
                      id="event-poster"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handlePosterFileChange}
                      className="cursor-pointer"
                    />
                    {activePreviewUrl ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleRemovePoster}
                        className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        <span>Remove poster</span>
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-border/60 pt-5">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => navigate("/admin")}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="gap-1.5">
                {submitting ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>{isEditMode ? "Save Changes" : "Publish Event"}</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

function EventFormLoader({ id }: { id?: string }) {
  const { profile } = useAuth()
  const { events, addOrReplaceEvent } = useAdminEvents()

  const [retryCount, setRetryCount] = useState(0)
  const [loadState, setLoadState] = useState<EventLoadState>({
    eventId: null,
    event: null,
    error: null,
  })

  const contextEvent = useMemo(
    () => (id ? events.find((item) => item.id === id) : undefined),
    [events, id]
  )

  const needsFetch = Boolean(id && !contextEvent)
  const targetFetchKey = id ? `${id}:${retryCount}` : null

  useEffect(() => {
    if (!id || contextEvent || !targetFetchKey) {
      return
    }

    let cancelled = false

    void (async () => {
      try {
        const fetched = await getEventById(id)
        if (!cancelled) {
          setLoadState({
            eventId: targetFetchKey,
            event: fetched,
            error: null,
          })
        }
      } catch (err) {
        if (!cancelled) {
          setLoadState({
            eventId: targetFetchKey,
            event: null,
            error: err instanceof Error ? err.message : "Could not load event.",
          })
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [id, contextEvent, targetFetchKey])

  const defaultOrganizerName =
    profile?.institution_name || profile?.full_name || "Campus Affairs"

  if (needsFetch) {
    const isLoading = loadState.eventId !== targetFetchKey
    if (isLoading) {
      return (
        <div className="space-y-4" aria-label="Loading event form">
          <div className="h-8 w-44 animate-pulse rounded-lg bg-muted" />
          <div className="h-96 animate-pulse rounded-2xl border bg-card" />
        </div>
      )
    }

    if (loadState.error || !loadState.event) {
      return (
        <Card className="rounded-2xl border-border/70 p-8 text-center shadow-xs">
          <h1 className="text-lg font-semibold">Event not found</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {loadState.error ?? "This event may have been deleted."}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRetryCount((c) => c + 1)}
              className="gap-1.5"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Try again</span>
            </Button>
            <Button asChild size="sm">
              <Link to="/admin">Back to Dashboard</Link>
            </Button>
          </div>
        </Card>
      )
    }

    return (
      <EventFormInner
        key={loadState.event.id}
        initialEvent={loadState.event}
        defaultOrganizerName={defaultOrganizerName}
        creatorId={profile?.id}
        onSaved={addOrReplaceEvent}
      />
    )
  }

  return (
    <EventFormInner
      key={contextEvent?.id ?? "create"}
      initialEvent={contextEvent}
      defaultOrganizerName={defaultOrganizerName}
      creatorId={profile?.id}
      onSaved={addOrReplaceEvent}
    />
  )
}

/** Create & Edit Campus Event page wired into `/admin/create` and `/admin/edit/:id`. */
export function EventForm() {
  const { id } = useParams<{ id?: string }>()
  return <EventFormLoader key={id ?? "create"} id={id} />
}
