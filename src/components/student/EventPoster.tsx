import { useState } from "react"
import { CalendarDays } from "lucide-react"

import { cn } from "@/lib/utils"
import type { EventCategory } from "@/types"

const CATEGORY_GRADIENTS: Record<EventCategory, string> = {
  Tech: "from-sky-600/90 via-indigo-600/80 to-violet-700/90",
  Cultural: "from-fuchsia-600/90 via-rose-500/85 to-amber-500/85",
  Sports: "from-emerald-600/90 via-teal-600/85 to-cyan-700/90",
  Workshop: "from-amber-600/90 via-orange-600/85 to-rose-600/85",
  Seminar: "from-slate-700/90 via-blue-700/85 to-indigo-800/90",
}

const CATEGORY_BADGE_CLASSES: Record<EventCategory, string> = {
  Tech: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  Cultural:
    "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/30",
  Sports:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  Workshop:
    "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  Seminar:
    "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
}

export function getCategoryBadgeClass(category: EventCategory): string {
  return CATEGORY_BADGE_CLASSES[category]
}

interface EventPosterProps {
  title: string
  category: EventCategory
  posterUrl?: string
  className?: string
  imgClassName?: string
  compact?: boolean
}

/** Renders an event poster image with a category-tinted gradient fallback when missing or broken. */
export function EventPoster({
  title,
  category,
  posterUrl,
  className,
  imgClassName,
  compact = false,
}: EventPosterProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const cleanUrl = posterUrl?.trim()
  const showImage = Boolean(cleanUrl && failedUrl !== cleanUrl)

  if (showImage && cleanUrl) {
    return (
      <div className={cn("overflow-hidden bg-muted", className)}>
        <img
          src={cleanUrl}
          alt={title}
          loading="lazy"
          onError={() => setFailedUrl(cleanUrl)}
          className={cn("h-full w-full object-cover", imgClassName)}
        />
      </div>
    )
  }

  return (
    <div
      data-testid="event-poster-fallback"
      className={cn(
        "flex flex-col items-center justify-center bg-gradient-to-br text-white/95",
        CATEGORY_GRADIENTS[category],
        className
      )}
    >
      <CalendarDays
        className={compact ? "size-5 opacity-90" : "size-9 opacity-90"}
        aria-hidden="true"
      />
      {!compact ? (
        <span className="mt-1.5 text-xs font-semibold tracking-wider uppercase opacity-90">
          {category}
        </span>
      ) : null}
    </div>
  )
}
