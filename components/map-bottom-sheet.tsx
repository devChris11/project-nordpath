"use client"

import { useState, useCallback, useRef, useEffect, useMemo } from "react"
import {
  Navigation2,
  ChevronUp,
  ChevronDown,
  ArrowLeft,
  Truck,
  Flag,
  Coffee,
  Clock,
  MapPin,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useDeliveryStore } from "@/stores/deliveryStore"
import { useBorderStore } from "@/stores/borderStore"
import { useRestStopStore } from "@/stores/restStopStore"
import { useRouteStore } from "@/stores/routeStore"
import { useTachographStore } from "@/stores/tachographStore"
import { cn, countryFlags, formatDistance, formatDuration, formatTimeWindow } from "@/lib/utils"
import type { BottomSheetState, DeliveryStop, BorderCrossing, RestStop, Coordinates } from "@/types"
import { calculateDistanceFromCoordinates } from "@/lib/map-utils"

interface RouteStop {
  id: string
  type: "delivery" | "border" | "restStop"
  name: string
  subtitle: string
  distance: number
  status?: string
  scheduledTime?: string
  sequence?: number
  data: DeliveryStop | BorderCrossing | RestStop
}

interface MapBottomSheetProps {
  state: BottomSheetState
  onStateChange: (state: BottomSheetState) => void
  selectedStopId: string | null
  onStopSelect: (stopId: string | null, type: "delivery" | "border" | "restStop") => void
  onViewDeliveryDetails?: (delivery: DeliveryStop) => void
  onViewBorderDetails?: (border: BorderCrossing) => void
  onNavigateToStop?: (coordinates: Coordinates) => void
}

// Threshold for velocity-based snapping (pixels per second)
const VELOCITY_THRESHOLD = 500

export function MapBottomSheet({
  state,
  onStateChange,
  selectedStopId,
  onStopSelect,
  onViewDeliveryDetails,
  onViewBorderDetails,
  onNavigateToStop,
}: MapBottomSheetProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [dragStartY, setDragStartY] = useState(0)
  const [dragStartHeight, setDragStartHeight] = useState(0)
  const [currentHeight, setCurrentHeight] = useState<number | null>(null)
  const [lastMoveTime, setLastMoveTime] = useState(0)
  const [lastMoveY, setLastMoveY] = useState(0)
  const sheetRef = useRef<HTMLDivElement>(null)

  // Store data
  const deliveries = useDeliveryStore((state) => state.deliveries)
  const upcomingCrossings = useBorderStore((state) => state.upcomingCrossings)
  const getChecklistProgress = useBorderStore((state) => state.getChecklistProgress)
  const allRestStops = useRestStopStore((state) => state.allStops)
  const currentPosition = useRouteStore((state) => state.currentPosition)
  const drivingTimeRemaining = useTachographStore((state) => state.drivingTimeRemaining)
  const complianceStatus = useTachographStore((state) => state.complianceStatus)

  // Calculate heights based on viewport
  const heights = useMemo(() => ({
    collapsed: 110,
    half: typeof window !== "undefined" ? window.innerHeight * 0.45 : 350,
    full: typeof window !== "undefined" ? window.innerHeight * 0.85 : 550,
  }), [])

  // Get current height based on state
  const getHeightForState = useCallback((s: BottomSheetState) => {
    return heights[s]
  }, [heights])

  // Calculate suggested rest stops based on tachograph
  const suggestedRestStops = useMemo(() => {
    if (complianceStatus === "green" || !currentPosition) return []
    
    // Find stops within the remaining driving time range
    const maxDistance = (drivingTimeRemaining / 60) * 80 // Assume 80km/h average
    
    return allRestStops
      .filter((stop) => {
        const dist = calculateDistanceFromCoordinates(currentPosition, stop.coordinates)
        return dist <= maxDistance && dist > 5 // At least 5km away
      })
      .slice(0, 2) // Show max 2 suggested stops
  }, [allRestStops, currentPosition, drivingTimeRemaining, complianceStatus])

  // Build route stops list
  const routeStops = useMemo((): RouteStop[] => {
    const stops: RouteStop[] = []
    
    // Add deliveries
    deliveries.forEach((delivery) => {
      const dist = currentPosition
        ? calculateDistanceFromCoordinates(currentPosition, delivery.coordinates)
        : 0
      
      stops.push({
        id: delivery.stopId,
        type: "delivery",
        name: delivery.company,
        subtitle: `${countryFlags[delivery.country]} ${delivery.city}`,
        distance: dist,
        status: delivery.status,
        scheduledTime: formatTimeWindow(delivery.scheduledWindow.start, delivery.scheduledWindow.end),
        sequence: delivery.sequence,
        data: delivery,
      })
    })

    // Add border crossings
    upcomingCrossings.forEach((crossing) => {
      const dist = currentPosition
        ? calculateDistanceFromCoordinates(currentPosition, crossing.coordinates)
        : crossing.distanceFromCurrent
      
      stops.push({
        id: crossing.crossingId,
        type: "border",
        name: crossing.name,
        subtitle: `${countryFlags[crossing.fromCountry]} → ${countryFlags[crossing.toCountry]} • ~${crossing.currentWaitTime}min wait`,
        distance: dist,
        data: crossing,
      })
    })

    // Add suggested rest stops (if tachograph warning)
    suggestedRestStops.forEach((restStop) => {
      const dist = currentPosition
        ? calculateDistanceFromCoordinates(currentPosition, restStop.coordinates)
        : restStop.distance
      
      stops.push({
        id: restStop.restStopId,
        type: "restStop",
        name: restStop.name,
        subtitle: `${countryFlags[restStop.country]} ${restStop.city} • Suggested rest`,
        distance: dist,
        data: restStop,
      })
    })

    // Sort by distance
    return stops.sort((a, b) => a.distance - b.distance)
  }, [deliveries, upcomingCrossings, suggestedRestStops, currentPosition])

  // Get next stop (first non-completed delivery)
  const nextStop = useMemo(() => {
    return routeStops.find(
      (stop) =>
        stop.type === "delivery" &&
        (stop.status === "pending" || stop.status === "in_transit")
    )
  }, [routeStops])

  // Get selected stop details
  const selectedStop = useMemo(() => {
    if (!selectedStopId) return null
    return routeStops.find((stop) => stop.id === selectedStopId)
  }, [selectedStopId, routeStops])

  // Handle drag start
  const handleDragStart = useCallback((e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault()
    setIsDragging(true)
    
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY
    setDragStartY(clientY)
    setDragStartHeight(getHeightForState(state))
    setLastMoveTime(Date.now())
    setLastMoveY(clientY)
  }, [state, getHeightForState])

  // Handle drag move
  const handleDragMove = useCallback((e: TouchEvent | MouseEvent) => {
    if (!isDragging) return
    
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY
    const deltaY = dragStartY - clientY
    const newHeight = Math.max(
      heights.collapsed,
      Math.min(heights.full, dragStartHeight + deltaY)
    )
    
    setCurrentHeight(newHeight)
    
    // Track velocity
    const now = Date.now()
    setLastMoveTime(now)
    setLastMoveY(clientY)
  }, [isDragging, dragStartY, dragStartHeight, heights])

  // Handle drag end
  const handleDragEnd = useCallback((e: TouchEvent | MouseEvent) => {
    if (!isDragging) return
    
    setIsDragging(false)
    
    const clientY = "changedTouches" in e ? e.changedTouches[0].clientY : e.clientY
    const velocity = (lastMoveY - clientY) / Math.max(1, Date.now() - lastMoveTime) * 1000
    
    let newState: BottomSheetState = state
    
    // Velocity-based snapping
    if (Math.abs(velocity) > VELOCITY_THRESHOLD) {
      if (velocity > 0) {
        // Swiping up
        newState = state === "collapsed" ? "half" : "full"
      } else {
        // Swiping down
        newState = state === "full" ? "half" : "collapsed"
      }
    } else if (currentHeight !== null) {
      // Position-based snapping
      const midCollapsedHalf = (heights.collapsed + heights.half) / 2
      const midHalfFull = (heights.half + heights.full) / 2
      
      if (currentHeight < midCollapsedHalf) {
        newState = "collapsed"
      } else if (currentHeight < midHalfFull) {
        newState = "half"
      } else {
        newState = "full"
      }
    }
    
    setCurrentHeight(null)
    onStateChange(newState)
  }, [isDragging, lastMoveY, lastMoveTime, currentHeight, heights, state, onStateChange])

  // Add/remove event listeners for drag
  useEffect(() => {
    if (isDragging) {
      window.addEventListener("mousemove", handleDragMove)
      window.addEventListener("mouseup", handleDragEnd)
      window.addEventListener("touchmove", handleDragMove, { passive: false })
      window.addEventListener("touchend", handleDragEnd)
    }
    
    return () => {
      window.removeEventListener("mousemove", handleDragMove)
      window.removeEventListener("mouseup", handleDragEnd)
      window.removeEventListener("touchmove", handleDragMove)
      window.removeEventListener("touchend", handleDragEnd)
    }
  }, [isDragging, handleDragMove, handleDragEnd])

  // Handle tap to toggle
  const handleTap = useCallback(() => {
    if (state === "collapsed") {
      onStateChange("half")
    }
  }, [state, onStateChange])

  // Handle back button in full state
  const handleBack = useCallback(() => {
    onStopSelect(null, "delivery")
    onStateChange("half")
  }, [onStopSelect, onStateChange])

  // Get icon for stop type
  const getStopIcon = (type: RouteStop["type"]) => {
    switch (type) {
      case "delivery":
        return Truck
      case "border":
        return Flag
      case "restStop":
        return Coffee
      default:
        return MapPin
    }
  }

  // Calculate display height
  const displayHeight = currentHeight ?? getHeightForState(state)

  return (
    <>
      {/* Backdrop for half/full states */}
      {(state === "half" || state === "full") && (
        <div
          className="absolute inset-0 bg-black/20 transition-opacity duration-300"
          onClick={() => onStateChange("collapsed")}
        />
      )}

      {/* Bottom Sheet */}
      <div
        ref={sheetRef}
        className={cn(
          "absolute left-0 right-0 bottom-0 bg-card/95 backdrop-blur-md border-t border-border rounded-t-2xl shadow-2xl",
          "transition-all ease-out",
          isDragging ? "duration-0" : "duration-300"
        )}
        style={{ height: displayHeight }}
      >
        {/* Drag Handle */}
        <div
          className="w-full py-4 flex justify-center cursor-grab active:cursor-grabbing touch-none"
          onMouseDown={handleDragStart}
          onTouchStart={handleDragStart}
          onClick={handleTap}
        >
          <div className="w-12 h-1.5 rounded-full bg-muted-foreground/40" />
        </div>

        {/* Content based on state */}
        {state === "collapsed" && (
          <CollapsedContent
            nextStop={nextStop}
            onExpand={() => onStateChange("half")}
          />
        )}

        {state === "half" && !selectedStopId && (
          <HalfContent
            stops={routeStops}
            onStopSelect={onStopSelect}
            getChecklistProgress={getChecklistProgress}
          />
        )}

        {(state === "full" || selectedStopId) && selectedStop && (
          <FullContent
            stop={selectedStop}
            onBack={handleBack}
            onViewDetails={() => {
              if (selectedStop.type === "delivery") {
                onViewDeliveryDetails?.(selectedStop.data as DeliveryStop)
              } else if (selectedStop.type === "border") {
                onViewBorderDetails?.(selectedStop.data as BorderCrossing)
              }
            }}
            onNavigate={() => {
              const coords = selectedStop.type === "delivery"
                ? (selectedStop.data as DeliveryStop).coordinates
                : selectedStop.type === "border"
                ? (selectedStop.data as BorderCrossing).coordinates
                : (selectedStop.data as RestStop).coordinates
              onNavigateToStop?.(coords)
            }}
            getChecklistProgress={getChecklistProgress}
          />
        )}

        {state === "half" && selectedStopId && !selectedStop && (
          <HalfContent
            stops={routeStops}
            onStopSelect={onStopSelect}
            getChecklistProgress={getChecklistProgress}
          />
        )}
      </div>
    </>
  )
}

// Collapsed content component
function CollapsedContent({
  nextStop,
  onExpand,
}: {
  nextStop: RouteStop | undefined
  onExpand: () => void
}) {
  return (
    <div className="px-4 py-3 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 rounded-full bg-secondary/20 flex items-center justify-center shrink-0">
          <Navigation2 className="h-6 w-6 text-secondary" />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground mb-0.5">Next Stop</p>
          <p className="font-medium text-base truncate max-w-[200px]">
            {nextStop?.name ?? "En route"}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {nextStop && (
          <div className="text-right mr-2">
            <p className="text-xs text-muted-foreground">Distance</p>
            <p className="text-sm font-medium">{formatDistance(nextStop.distance)}</p>
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={onExpand}
          className="h-10 w-10"
        >
          <ChevronUp className="h-5 w-5" />
        </Button>
      </div>
    </div>
  )
}

// Half state content component
function HalfContent({
  stops,
  onStopSelect,
  getChecklistProgress,
}: {
  stops: RouteStop[]
  onStopSelect: (stopId: string | null, type: "delivery" | "border" | "restStop") => void
  getChecklistProgress: (crossingId: string) => { ready: number; total: number }
}) {
  return (
    <div className="px-4 pb-4 overflow-y-auto" style={{ height: "calc(100% - 40px)" }}>
      <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
        Route Stops ({stops.length})
      </h3>

      <div className="space-y-2">
        {stops.map((stop) => {
          const Icon = stop.type === "delivery" ? Truck : stop.type === "border" ? Flag : Coffee

          return (
            <button
              key={stop.id}
              onClick={() => onStopSelect(stop.id, stop.type)}
              className={cn(
                "w-full p-3 rounded-lg border text-left touch-target transition-colors",
                stop.status === "completed" && "bg-success/10 border-success/30",
                stop.status === "in_transit" && "bg-secondary/10 border-secondary/30",
                stop.type === "border" && "bg-muted/30 border-dashed border-border",
                stop.type === "restStop" && "bg-purple-500/5 border-purple-500/20",
                (!stop.status || stop.status === "pending") &&
                  stop.type === "delivery" &&
                  "bg-muted border-border hover:border-muted-foreground"
              )}
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold",
                    stop.status === "completed" && "bg-success text-success-foreground",
                    stop.status === "in_transit" && "bg-secondary text-secondary-foreground",
                    stop.type === "border" && "bg-primary/20 text-primary",
                    stop.type === "restStop" && "bg-purple-500/20 text-purple-400",
                    (!stop.status || stop.status === "pending") &&
                      stop.type === "delivery" &&
                      "bg-muted text-muted-foreground"
                  )}
                >
                  {stop.type === "delivery" && stop.sequence ? (
                    stop.sequence
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{stop.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{stop.subtitle}</p>
                </div>
                <div className="text-right shrink-0">
                  {stop.type === "delivery" && stop.status && (
                    <p
                      className={cn(
                        "text-xs font-medium",
                        stop.status === "completed" && "text-success",
                        stop.status === "in_transit" && "text-secondary"
                      )}
                    >
                      {stop.status === "completed"
                        ? "Done"
                        : stop.status === "in_transit"
                        ? "Active"
                        : "Pending"}
                    </p>
                  )}
                  {stop.type === "border" && (
                    <p className="text-xs text-muted-foreground">
                      {(() => {
                        const progress = getChecklistProgress(stop.id)
                        return `${progress.ready}/${progress.total} ready`
                      })()}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {formatDistance(stop.distance)}
                  </p>
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// Full state content component
function FullContent({
  stop,
  onBack,
  onViewDetails,
  onNavigate,
  getChecklistProgress,
}: {
  stop: RouteStop
  onBack: () => void
  onViewDetails: () => void
  onNavigate: () => void
  getChecklistProgress: (crossingId: string) => { ready: number; total: number }
}) {
  const Icon = stop.type === "delivery" ? Truck : stop.type === "border" ? Flag : Coffee

  return (
    <div className="px-4 pb-4 overflow-y-auto" style={{ height: "calc(100% - 40px)" }}>
      {/* Back button */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to list
      </button>

      {/* Stop header */}
      <div className="flex items-start gap-4 mb-6">
        <div
          className={cn(
            "h-12 w-12 rounded-full flex items-center justify-center text-lg font-bold",
            stop.type === "delivery" && stop.status === "completed" && "bg-success text-success-foreground",
            stop.type === "delivery" && stop.status === "in_transit" && "bg-secondary text-secondary-foreground",
            stop.type === "delivery" && (!stop.status || stop.status === "pending") && "bg-muted text-muted-foreground",
            stop.type === "border" && "bg-primary/20 text-primary",
            stop.type === "restStop" && "bg-purple-500/20 text-purple-400"
          )}
        >
          {stop.type === "delivery" && stop.sequence ? (
            stop.sequence
          ) : (
            <Icon className="h-6 w-6" />
          )}
        </div>
        <div className="flex-1">
          <h2 className="text-lg font-semibold">{stop.name}</h2>
          <p className="text-sm text-muted-foreground">{stop.subtitle}</p>
        </div>
      </div>

      {/* Stop details */}
      <div className="space-y-4 mb-6">
        {/* Distance */}
        <div className="flex items-center gap-3 text-sm">
          <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
          <span>{formatDistance(stop.distance)} from current position</span>
        </div>

        {/* Scheduled time (for deliveries) */}
        {stop.scheduledTime && (
          <div className="flex items-center gap-3 text-sm">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span>Scheduled: {stop.scheduledTime}</span>
          </div>
        )}

        {/* Border-specific info */}
        {stop.type === "border" && (
          <>
            <div className="flex items-center gap-3 text-sm">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>Wait time: ~{(stop.data as BorderCrossing).currentWaitTime} minutes</span>
            </div>
            <div className="p-3 bg-muted/30 rounded-lg">
              <p className="text-xs text-muted-foreground mb-2">Document readiness</p>
              <div className="flex items-center gap-2">
                {(() => {
                  const progress = getChecklistProgress(stop.id)
                  const percent = progress.total > 0 ? (progress.ready / progress.total) * 100 : 0
                  return (
                    <>
                      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-success rounded-full transition-all"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium">
                        {progress.ready}/{progress.total}
                      </span>
                    </>
                  )
                })()}
              </div>
            </div>
          </>
        )}

        {/* Rest stop-specific info */}
        {stop.type === "restStop" && (
          <>
            <div className="flex items-center gap-3 text-sm">
              <span className="text-yellow-500">★</span>
              <span>
                {(stop.data as RestStop).rating} ({(stop.data as RestStop).reviewCount} reviews)
              </span>
            </div>
            <div className="p-3 bg-muted/30 rounded-lg">
              <p className="text-xs text-muted-foreground mb-2">Parking availability</p>
              <div className="flex items-center gap-2">
                {(() => {
                  const parking = (stop.data as RestStop).parkingStatus
                  const percent = parking.total > 0 ? (parking.available / parking.total) * 100 : 0
                  const color = percent > 60 ? "#22C55E" : percent > 30 ? "#F59E0B" : "#DC2626"
                  return (
                    <>
                      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${percent}%`, backgroundColor: color }}
                        />
                      </div>
                      <span className="text-sm font-medium">
                        {parking.available}/{parking.total}
                      </span>
                    </>
                  )
                })()}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Action buttons */}
      <div className="flex gap-3">
        {(stop.type === "delivery" || stop.type === "border") && (
          <Button onClick={onViewDetails} className="flex-1">
            {stop.type === "delivery" ? "View Details" : "Prepare Documents"}
          </Button>
        )}
        <Button
          onClick={onNavigate}
          variant="outline"
          className={cn(stop.type === "restStop" && "flex-1")}
        >
          Navigate
        </Button>
        {stop.type === "restStop" && (
          <Button variant="outline">Save</Button>
        )}
      </div>
    </div>
  )
}
