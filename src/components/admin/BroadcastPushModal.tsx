import { useEffect, useRef, useState, type FormEvent } from "react"
import { BellRing, Loader2, Send, Smartphone } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { sendPushBroadcast } from "@/lib/api"
import type { CampusEvent } from "@/types"

interface BroadcastPushModalProps {
  event?: CampusEvent | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

function isSafeTargetUrl(url: string): boolean {
  if (url.startsWith("/")) {
    try {
      const parsed = new URL(url, "https://trackera.local")
      return parsed.origin === "https://trackera.local"
    } catch {
      return false
    }
  }
  try {
    const parsed = new URL(url)
    return parsed.protocol === "https:" || parsed.protocol === "http:"
  } catch {
    return false
  }
}

function BroadcastPushForm({
  event,
  submitting,
  onSubmittingChange,
  onClose,
}: {
  event?: CampusEvent | null
  submitting: boolean
  onSubmittingChange: (submitting: boolean) => void
  onClose: () => void
}) {
  const [title, setTitle] = useState(event?.title ?? "")
  const [body, setBody] = useState("")
  const [targetUrl, setTargetUrl] = useState("/student")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (submitting) {
      return
    }

    const trimmedTitle = title.trim()
    const trimmedBody = body.trim()
    const normalizedUrl = targetUrl.trim() || "/student"

    if (!trimmedTitle || !trimmedBody) {
      setErrorMessage("Notification title and message body are required.")
      return
    }

    if (!isSafeTargetUrl(normalizedUrl)) {
      setErrorMessage(
        "Target URL must be a relative path (e.g. /student) or valid http(s) URL."
      )
      return
    }

    onSubmittingChange(true)
    setErrorMessage(null)

    try {
      const result = await sendPushBroadcast({
        ...(event ? { event_id: event.id } : {}),
        title: trimmedTitle,
        body: trimmedBody,
        url: normalizedUrl,
      })

      toast.success(
        `Broadcast sent to ${result.sent_count} subscribed ${
          result.sent_count === 1 ? "device" : "devices"
        }.`
      )
      if (mountedRef.current) {
        onClose()
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to send push broadcast."
      if (mountedRef.current) {
        setErrorMessage(message)
      }
      toast.error(message)
    } finally {
      onSubmittingChange(false)
    }
  }

  const previewTitle = title.trim() || "Campus Announcement"
  const previewBody =
    body.trim() || "Live preview of your push notification will appear here."
  const previewUrl = targetUrl.trim() || "/student"

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="grid gap-5 md:grid-cols-5">
        <div className="space-y-4 md:col-span-3">
          <div className="space-y-1.5">
            <Label htmlFor="push-title">Notification Title</Label>
            <Input
              id="push-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                if (errorMessage) setErrorMessage(null)
              }}
              placeholder="e.g., Venue Update for HackCampus"
              maxLength={100}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="push-body">Message Body</Label>
            <Textarea
              id="push-body"
              value={body}
              onChange={(e) => {
                setBody(e.target.value)
                if (errorMessage) setErrorMessage(null)
              }}
              placeholder="Write a concise update students will see on their lock screen..."
              rows={4}
              maxLength={240}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="push-url">Target URL</Label>
            <Input
              id="push-url"
              value={targetUrl}
              onChange={(e) => {
                setTargetUrl(e.target.value)
                if (errorMessage) setErrorMessage(null)
              }}
              placeholder="/student"
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <div className="rounded-2xl border border-border/80 bg-muted/30 p-3.5">
            <div className="mb-2.5 flex items-center justify-between text-[11px] font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Smartphone className="size-3.5" aria-hidden="true" />
                <span>Mobile Preview</span>
              </span>
              <span>Lock Screen</span>
            </div>

            <div
              data-testid="push-mobile-preview"
              className="rounded-xl border border-border/70 bg-background p-3 shadow-xs"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="flex size-5 items-center justify-center rounded-md bg-primary text-primary-foreground">
                    <BellRing className="size-3" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                    Trackera
                  </span>
                </div>
                <span className="text-[10px] text-muted-foreground">now</span>
              </div>

              <p className="line-clamp-2 text-xs font-semibold text-foreground">
                {previewTitle}
              </p>
              <p className="mt-0.5 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                {previewBody}
              </p>

              <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2">
                <span className="truncate text-[10px] text-muted-foreground">
                  Opens {previewUrl}
                </span>
                {event ? (
                  <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                    Event
                  </Badge>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={submitting} className="gap-1.5">
          {submitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
          <span>Send Broadcast</span>
        </Button>
      </DialogFooter>
    </form>
  )
}

/** Modal allowing institution admins to compose and send campus-wide or event push alerts. */
export function BroadcastPushModal({
  event,
  open,
  onOpenChange,
}: BroadcastPushModalProps) {
  const [submitting, setSubmitting] = useState(false)

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && submitting) {
      return
    }
    onOpenChange(nextOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={!submitting}
        className="max-h-[90svh] overflow-y-auto sm:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>
            {event ? `Push Alert: ${event.title}` : "Campus-Wide Push Alert"}
          </DialogTitle>
          <DialogDescription>
            {event
              ? "Send a real-time notification targeted to students tracking this event."
              : "Broadcast a campus-wide announcement to subscribed students."}
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <BroadcastPushForm
            key={event?.id ?? "campus-wide"}
            event={event}
            submitting={submitting}
            onSubmittingChange={setSubmitting}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
