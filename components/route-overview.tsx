"use client"

import { useCallback, useMemo } from "react"
import { MapPin, Navigation, Clock, ChevronRight, Package, Flag, Coffee } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { useRouteStore } from "@/stores/routeStore"
import { useDeliveryStore } from "@/stores/deliveryStore"
import { useWeatherStore } from "@/stores/weatherStore"
import { useBorderStore } from "@/stores/borderStore"
import { useUIStore } from "@/stores/uiStore"
import { useSettingsStore } from "@/stores/settingsStore"
import { 
  formatDistance, 
  countryFlags, 
  calculateDistance, 
  calculateETA, 
  formatTime,
  triggerHapticFeedback 
} from "@/lib/utils"
import type { DeliveryStop } from "@/types"

interface RouteOverviewProps {
  onStopSelect?: (stop: DeliveryStop) => void
}

export function RouteOverview({ onStopSelect }: RouteOverviewProps) {
  // Store state
  const currentRoute = useRouteStore((state) => state.currentRoute)
  const currentPosition = useRouteStore((state) => state.currentPosition)
  const nextStop = useRouteStore((state) => state.nextStop)
  
  const deliveries = useDeliveryStore((state) => state.deliveries)
  const getNextPendingDelivery = useDeliveryStore((state) => state.getNextPendingDelivery)
  
  const roadAlerts = useWeatherStore((state) => state.roadAlerts)
  const upcomingCrossings = useBorderStore((state) => state.upcomingCrossings)
  
  const navigate = useUIStore((state) => state.navigate)
  const timeFormat = useSettingsStore((state) => state.timeFormat)

  // Calculate progress from deliveries
  const progress = useMemo(() => {
    if (!deliveries.length) return currentRoute?.currentProgress || 0
    const completed = deliveries.filter((d) => d.status === "completed").length
    return Math.round((completed / deliveries.length) * 100)
  }, [deliveries, currentRoute?.currentProgress])

  // Calculate remaining distance
  const remainingDistance = useMemo(() => {
    if (!currentRoute) return 0
    return Math.round(currentRoute.totalDistance * (1 - progress / 100))
  }, [currentRoute, progress])

  // Calculate distance to next stop
  const distanceToNextStop = useMemo(() => {
    if (!currentPosition || !nextStop) return null
    return Math.round(calculateDistance(currentPosition, nextStop.coordinates))
  }, [currentPosition, nextStop])

  // Calculate ETA with delays
  const eta = useMemo(() => {
    if (!currentRoute) return null
    
    // Calculate weather delays (sum of affected segments)
    const weatherDelays = roadAlerts
      .filter((alert) => alert.severity === "warning" || alert.severity === "critical")
      .reduce((acc, alert) => acc + 15, 0) // Add 15 min per significant alert
    
    // Calculate border wait times
    const borderDelays = upcomingCrossings
      .filter((crossing) => crossing.distanceFromCurrent < remainingDistance)
      .reduce((acc, crossing) => acc + crossing.currentWaitTime, 0)
    
    const totalDelays = weatherDelays + borderDelays
    
    return calculateETA(
      currentRoute.departureTime,
      currentRoute.estimatedDuration,
      progress,
      totalDelays
    )
  }, [currentRoute, progress, roadAlerts, upcomingCrossings, remainingDistance])

  // Get the next delivery stop
  const nextDelivery = useMemo(() => {
    return nextStop || getNextPendingDelivery()
  }, [nextStop, getNextPendingDelivery])

  // Handle card click - navigate to map
  const handleCardClick = useCallback(() => {
    triggerHapticFeedback()
    navigate("route")
  }, [navigate])

  // Handle next stop click
  const handleNextStopClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    triggerHapticFeedback()
    if (nextDelivery && onStopSelect) {
      onStopSelect(nextDelivery)
    }
  }, [nextDelivery, onStopSelect])

  // Get stop type icon
  const getStopTypeIcon = useCallback((stop: DeliveryStop | null) => {
    if (!stop) return <Clock className="h-4 w-4 text-secondary" aria-hidden="true" />
    // Could be extended to show different icons for different stop types
    return <Package className="h-4 w-4 text-secondary" aria-hidden="true" />
  }, [])

  if (!currentRoute) {
    return (
      <Card className="mx-4 bg-card border-border">
        <CardContent className="p-4">
          <p className="text-sm text-muted-foreground text-center">No active route</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card 
      className="mx-4 bg-card border-border cursor-pointer hover:bg-card/80 transition-colors active:scale-[0.99]"
      onClick={handleCardClick}
      role="button"
      aria-label="View route details"
    >
      <CardContent className="p-4">
        {/* Route ID */}
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Route {currentRoute.routeId}
          </span>
          <span className="text-xs font-medium text-secondary tabular-nums">{progress}% complete</span>
        </div>

        {/* Progress Bar */}
        <div className="relative mb-4">
          <Progress value={progress} className="h-2 transition-all duration-500" />
        </div>

        {/* Origin to Destination */}
        <div className="flex items-center gap-3 mb-4">
          <div className="flex items-center gap-2 flex-1">
            <MapPin className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">
                {countryFlags[currentRoute.origin.country]} {currentRoute.origin.city}
              </p>
            </div>
          </div>

          <Navigation className="h-4 w-4 text-secondary shrink-0" aria-hidden="true" />

          <div className="flex items-center gap-2 flex-1 justify-end">
            <div className="min-w-0 text-right">
              <p className="text-sm font-medium truncate">
                {countryFlags[currentRoute.destination.country]} {currentRoute.destination.city}
              </p>
            </div>
            <MapPin className="h-4 w-4 text-secondary shrink-0" aria-hidden="true" />
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 gap-4 mb-4 p-3 bg-muted/50 rounded-lg">
          <div>
            <p className="text-xs text-muted-foreground mb-0.5">Distance Remaining</p>
            <p className="text-lg font-semibold tabular-nums">{formatDistance(remainingDistance)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-0.5">ETA</p>
            <p className="text-lg font-semibold tabular-nums">
              {eta ? formatTime(eta, timeFormat === "24h") : "--:--"}
            </p>
          </div>
        </div>

        {/* Next Stop Preview */}
        {nextDelivery && (
          <button
            onClick={handleNextStopClick}
            className="w-full flex items-center justify-between p-3 bg-primary/10 rounded-lg touch-target hover:bg-primary/20 transition-colors"
            aria-label={`Next stop: ${nextDelivery.company} in ${nextDelivery.city}`}
          >
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-full bg-secondary/20 flex items-center justify-center">
                {getStopTypeIcon(nextDelivery)}
              </div>
              <div className="text-left">
                <p className="text-xs text-muted-foreground">Next Stop</p>
                <p className="text-sm font-medium truncate max-w-[140px]">{nextDelivery.company}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="text-right">
                <span className="text-sm text-muted-foreground block">
                  {countryFlags[nextDelivery.country]} {nextDelivery.city}
                </span>
                {distanceToNextStop !== null && (
                  <span className="text-xs text-muted-foreground">
                    {formatDistance(distanceToNextStop)}
                  </span>
                )}
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </div>
          </button>
        )}
      </CardContent>
    </Card>
  )
}
