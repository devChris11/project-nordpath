"use client"

import { useCallback } from "react"
import { FileText, Clock, ChevronRight } from "lucide-react"
import { cn, formatDistance, countryFlags, triggerHapticFeedback } from "@/lib/utils"
import type { BorderCrossing } from "@/types"

interface BorderCrossingAlertProps {
  crossing: BorderCrossing
  distanceAway: number
  onPrepareDocuments: () => void
}

export function BorderCrossingAlert({ crossing, distanceAway, onPrepareDocuments }: BorderCrossingAlertProps) {
  // Only show if within 50km
  if (distanceAway > 50) return null

  const urgency = distanceAway < 20 ? "urgent" : distanceAway < 35 ? "soon" : "approaching"

  const handleClick = useCallback(() => {
    triggerHapticFeedback()
    onPrepareDocuments()
  }, [onPrepareDocuments])

  return (
    <button
      onClick={handleClick}
      className={cn(
        "w-full p-4 rounded-lg border-l-4 text-left touch-target transition-colors",
        urgency === "urgent" && "bg-warning/20 border-warning",
        urgency === "soon" && "bg-primary/10 border-primary",
        urgency === "approaching" && "bg-muted border-muted-foreground",
      )}
      aria-label={`Border crossing alert: ${crossing.name}. ${distanceAway}km away. Tap to prepare documents.`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {/* Country Flags */}
          <div className="flex items-center text-2xl">
            <span>{countryFlags[crossing.fromCountry]}</span>
            <span className="mx-1 text-muted-foreground text-sm">→</span>
            <span>{countryFlags[crossing.toCountry]}</span>
          </div>

          <div>
            <p className="font-medium">{crossing.name}</p>
            <div className="flex items-center gap-3 text-sm text-muted-foreground mt-0.5">
              <span className="tabular-nums">{formatDistance(distanceAway)}</span>
              <span>•</span>
              <span className="tabular-nums">~{Math.round(distanceAway / 1.2)}min</span>
            </div>
          </div>
        </div>

        <ChevronRight className="h-5 w-5 text-muted-foreground" />
      </div>

      <div className="flex items-center gap-2 mt-3 text-sm">
        <FileText className="h-4 w-4 text-muted-foreground" />
        <span className={cn(urgency === "urgent" ? "text-warning font-medium" : "text-muted-foreground")}>
          Prepare Documents
        </span>
        <span className="flex items-center gap-1 ml-auto">
          <Clock className="h-3.5 w-3.5" />
          <span className="tabular-nums">Wait: ~{crossing.currentWaitTime}min</span>
        </span>
      </div>
    </button>
  )
}
