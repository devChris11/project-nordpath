"use client"

import { useCallback, useState } from "react"
import { Coffee, AlertTriangle, Play, Pause, Moon, StopCircle } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { cn, triggerHapticFeedback, formatDuration } from "@/lib/utils"
import { useTachographTimer } from "@/hooks"
import { useUIStore } from "@/stores/uiStore"

interface TachographWidgetProps {
  onFindRestStop?: () => void
}

export function TachographWidget({ onFindRestStop }: TachographWidgetProps) {
  const [showBreakToast, setShowBreakToast] = useState<{ show: boolean; duration: number; wasReset: boolean }>({
    show: false,
    duration: 0,
    wasReset: false,
  })
  
  const navigate = useUIStore((state) => state.navigate)
  
  const {
    drivingTimeRemaining,
    formattedRemaining,
    formattedUsed,
    formattedBreak,
    isDriving,
    isOnBreak,
    complianceStatus,
    percentage,
    startDriving,
    stopDriving,
    startBreak,
    endBreak,
    maxRestStopDistance,
  } = useTachographTimer()

  // Determine status color
  const getStatusClass = useCallback(() => {
    switch (complianceStatus) {
      case "green":
        return "success"
      case "amber":
        return "warning"
      case "red":
        return "destructive"
      default:
        return "success"
    }
  }, [complianceStatus])

  const status = getStatusClass()

  // Calculate stroke dasharray for circular progress
  const radius = 40
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (percentage / 100) * circumference

  // Handle driving toggle
  const handleDrivingToggle = useCallback(() => {
    triggerHapticFeedback()
    if (isDriving) {
      stopDriving()
    } else {
      startDriving()
    }
  }, [isDriving, startDriving, stopDriving])

  // Handle break toggle
  const handleBreakToggle = useCallback(() => {
    triggerHapticFeedback()
    if (isOnBreak) {
      const result = endBreak()
      setShowBreakToast({ show: true, duration: result.duration, wasReset: result.wasReset })
      // Hide toast after 3 seconds
      setTimeout(() => setShowBreakToast({ show: false, duration: 0, wasReset: false }), 3000)
    } else {
      startBreak()
    }
  }, [isOnBreak, startBreak, endBreak])

  // Handle find rest stop
  const handleFindRestStop = useCallback(() => {
    triggerHapticFeedback()
    if (onFindRestStop) {
      onFindRestStop()
    } else {
      navigate("rest-stops")
    }
  }, [onFindRestStop, navigate])

  // Determine message based on state
  const getMessage = useCallback(() => {
    if (isOnBreak) {
      return `Break: ${formattedBreak}`
    }
    if (drivingTimeRemaining <= 0) {
      return "BREAK REQUIRED"
    }
    if (drivingTimeRemaining <= 30) {
      return "BREAK SOON!"
    }
    return "until mandatory break"
  }, [isOnBreak, drivingTimeRemaining, formattedBreak])

  return (
    <Card className="mx-4 bg-card border-border">
      <CardContent className="p-4">
        {/* Break Toast Notification */}
        {showBreakToast.show && (
          <div className={cn(
            "mb-3 p-2 rounded-lg text-center text-sm font-medium",
            showBreakToast.wasReset ? "bg-success/20 text-success" : "bg-muted text-muted-foreground"
          )}>
            {showBreakToast.wasReset 
              ? `✓ Break complete (${formatDuration(showBreakToast.duration)}). Driving time reset!`
              : `Break: ${formatDuration(showBreakToast.duration)}. ${45 - showBreakToast.duration} more min for full reset.`
            }
          </div>
        )}

        <div className="flex items-center gap-4">
          {/* Circular Progress */}
          <div className="relative h-24 w-24 shrink-0">
            <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
              {/* Background circle */}
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                className="text-muted"
              />
              {/* Progress circle */}
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className={cn(
                  "transition-all duration-500",
                  status === "success" && "text-success",
                  status === "warning" && "text-warning animate-pulse",
                  status === "destructive" && "text-destructive",
                  isOnBreak && "text-secondary",
                )}
              />
            </svg>
            {/* Center text */}
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              {isOnBreak ? (
                <>
                  <Moon className="h-5 w-5 text-secondary mb-1" aria-hidden="true" />
                  <span className="text-[10px] text-muted-foreground">Break</span>
                </>
              ) : (
                <>
                  <span className="text-lg font-bold tabular-nums">{Math.round(percentage)}%</span>
                  <span className="text-[10px] text-muted-foreground">used</span>
                </>
              )}
            </div>
          </div>

          {/* Time Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              {status === "destructive" && !isOnBreak && (
                <AlertTriangle className="h-4 w-4 text-destructive" aria-hidden="true" />
              )}
              <p className="text-xs text-muted-foreground uppercase tracking-wide">
                {getMessage()}
              </p>
            </div>
            <p
              className={cn(
                "text-2xl font-bold tabular-nums",
                isOnBreak && "text-secondary",
                !isOnBreak && status === "success" && "text-success",
                !isOnBreak && status === "warning" && "text-warning",
                !isOnBreak && status === "destructive" && "text-destructive",
              )}
              role="timer"
              aria-label={isOnBreak ? `On break for ${formattedBreak}` : `${formattedRemaining} until mandatory break`}
            >
              {isOnBreak ? formattedBreak : formattedRemaining}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {formattedUsed} driven today
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-2 shrink-0">
            {/* Driving Toggle Button */}
            <Button
              variant={isDriving ? "destructive" : "default"}
              size="sm"
              onClick={handleDrivingToggle}
              disabled={isOnBreak}
              className="touch-target flex items-center gap-1.5 h-auto py-2 px-3"
              aria-label={isDriving ? "Stop driving" : "Start driving"}
            >
              {isDriving ? (
                <>
                  <StopCircle className="h-4 w-4" aria-hidden="true" />
                  <span className="text-xs">Stop</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span className="text-xs">Drive</span>
                </>
              )}
            </Button>

            {/* Break Toggle Button */}
            <Button
              variant={isOnBreak ? "secondary" : "outline"}
              size="sm"
              onClick={handleBreakToggle}
              disabled={isDriving}
              className="touch-target flex items-center gap-1.5 h-auto py-2 px-3"
              aria-label={isOnBreak ? "End break" : "Start break"}
            >
              {isOnBreak ? (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span className="text-xs">End</span>
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  <span className="text-xs">Break</span>
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Find Rest Stop Button - shown when status is amber or red */}
        {(complianceStatus === "amber" || complianceStatus === "red") && !isOnBreak && (
          <Button
            variant="outline"
            onClick={handleFindRestStop}
            className={cn(
              "w-full mt-4 touch-target flex items-center justify-center gap-2",
              complianceStatus === "red" && "border-destructive text-destructive hover:bg-destructive/10"
            )}
            aria-label={`Find rest stop within ${maxRestStopDistance} km`}
          >
            <Coffee className="h-4 w-4" aria-hidden="true" />
            <span>Find Rest Stop (within {maxRestStopDistance} km)</span>
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
