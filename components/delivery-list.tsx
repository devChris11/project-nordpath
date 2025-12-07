"use client"
import { useMemo, useState, useCallback, useRef, useEffect } from "react"
import { 
  Phone, MapPin, Clock, FileText, ChevronRight, CheckCircle2, AlertCircle, 
  Truck, Play, Navigation, RotateCcw, AlertTriangle, RefreshCw, PackageCheck,
  Eye, WifiOff
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useDeliveryStore } from "@/stores/deliveryStore"
import { useRouteStore } from "@/stores/routeStore"
import { useAlertStore } from "@/stores/alertStore"
import { useOfflineStore } from "@/stores/offlineStore"
import { cn, formatTimeWindow, countryFlags, triggerHapticFeedback } from "@/lib/utils"
import { 
  calculateDistanceKm, 
  formatDistanceDisplay, 
  formatETA, 
  calculateETAFromDistance,
  getWindowCountdown,
  isDeliveryOverdue
} from "@/lib/delivery-utils"
import type { DeliveryStop, DeliveryStatus, Coordinates } from "@/types"

interface DeliveryListProps {
  deliveries?: DeliveryStop[]
  onDeliverySelect?: (delivery: DeliveryStop) => void
  onStartDelivery?: (delivery: DeliveryStop) => void
  onArrived?: (delivery: DeliveryStop) => void
  onComplete?: (delivery: DeliveryStop) => void
  onReportIssue?: (delivery: DeliveryStop) => void
}

export function DeliveryList({ 
  deliveries: propDeliveries, 
  onDeliverySelect,
  onStartDelivery,
  onArrived,
  onComplete,
  onReportIssue
}: DeliveryListProps) {
  // Store state
  const storeDeliveries = useDeliveryStore((state) => state.deliveries)
  const isRefreshing = useDeliveryStore((state) => state.isRefreshing)
  const refreshDeliveries = useDeliveryStore((state) => state.refreshDeliveries)
  const startDelivery = useDeliveryStore((state) => state.startDelivery)
  const markArrived = useDeliveryStore((state) => state.markArrived)
  const retryDelivery = useDeliveryStore((state) => state.retryDelivery)
  const canStartDeliveryCheck = useDeliveryStore((state) => state.canStartDelivery)
  const markAsViewed = useDeliveryStore((state) => state.markAsViewed)
  const isDeliveryViewed = useDeliveryStore((state) => state.isDeliveryViewed)
  const setActiveDelivery = useDeliveryStore((state) => state.setActiveDelivery)
  
  const currentPosition = useRouteStore((state) => state.currentPosition)
  const addAlert = useAlertStore((state) => state.addAlert)
  
  // Offline store
  const isOnline = useOfflineStore((state) => state.isOnline)
  const addToSyncQueue = useOfflineStore((state) => state.addToSyncQueue)
  
  const deliveries = propDeliveries || storeDeliveries

  // Pull to refresh state
  const [pullDistance, setPullDistance] = useState(0)
  const [isPulling, setIsPulling] = useState(false)
  const touchStartY = useRef(0)
  const listRef = useRef<HTMLDivElement>(null)
  const PULL_THRESHOLD = 80

  // Sort deliveries by sequence
  const sortedDeliveries = useMemo(() => {
    return [...deliveries].sort((a, b) => a.sequence - b.sequence)
  }, [deliveries])

  // Group deliveries by status category
  const groupedDeliveries = useMemo(() => {
    const inProgress = sortedDeliveries.filter(
      d => d.status === "in_transit" || d.status === "arrived"
    )
    const upcoming = sortedDeliveries.filter(d => d.status === "pending")
    const completed = sortedDeliveries.filter(
      d => d.status === "completed" || d.status === "issue"
    )
    
    return { inProgress, upcoming, completed }
  }, [sortedDeliveries])

  // Calculate distance from current position
  const getDistanceFromCurrent = useCallback((coordinates: Coordinates): string | null => {
    if (!currentPosition) return null
    const distance = calculateDistanceKm(currentPosition, coordinates)
    return formatDistanceDisplay(distance)
  }, [currentPosition])

  // Calculate ETA for delivery
  const getDeliveryETA = useCallback((coordinates: Coordinates): string | null => {
    if (!currentPosition) return null
    const distance = calculateDistanceKm(currentPosition, coordinates)
    const { eta } = calculateETAFromDistance(distance)
    return formatETA(eta)
  }, [currentPosition])

  // Pull to refresh handlers
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (listRef.current && listRef.current.scrollTop === 0) {
      touchStartY.current = e.touches[0].clientY
      setIsPulling(true)
    }
  }, [])

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isPulling) return
    const deltaY = e.touches[0].clientY - touchStartY.current
    if (deltaY > 0) {
      setPullDistance(Math.min(deltaY * 0.5, PULL_THRESHOLD * 1.5))
    }
  }, [isPulling])

  const handleTouchEnd = useCallback(async () => {
    if (pullDistance >= PULL_THRESHOLD && !isRefreshing) {
      await refreshDeliveries()
    }
    setPullDistance(0)
    setIsPulling(false)
  }, [pullDistance, isRefreshing, refreshDeliveries])

  // Status badge renderer
  const getStatusBadge = (status: DeliveryStatus) => {
    switch (status) {
      case "completed":
        return (
          <Badge variant="outline" className="bg-success/10 text-success border-success/30">
            Completed
          </Badge>
        )
      case "in_transit":
        return (
          <Badge variant="outline" className="bg-secondary/10 text-secondary border-secondary/30">
            In Transit
          </Badge>
        )
      case "arrived":
        return (
          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30">
            Arrived
          </Badge>
        )
      case "issue":
        return (
          <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/30">
            Issue
          </Badge>
        )
      default:
        return (
          <Badge variant="outline" className="bg-muted text-muted-foreground">
            Pending
          </Badge>
        )
    }
  }

  // Handle card tap
  const handleDeliveryClick = useCallback((delivery: DeliveryStop) => {
    triggerHapticFeedback()
    markAsViewed(delivery.stopId)
    setActiveDelivery(delivery.stopId)
    if (onDeliverySelect) {
      onDeliverySelect(delivery)
    }
  }, [markAsViewed, setActiveDelivery, onDeliverySelect])

  // Handle start delivery
  const handleStartDelivery = useCallback((delivery: DeliveryStop, e: React.MouseEvent) => {
    e.stopPropagation()
    triggerHapticFeedback()
    
    const { canStart, reason } = canStartDeliveryCheck(delivery.stopId)
    if (!canStart) {
      // Show tooltip/alert about why can't start
      addAlert({
        type: "delivery_update",
        severity: "warning",
        title: "Cannot Start Delivery",
        message: reason || "Cannot start this delivery",
      })
      return
    }

    startDelivery(delivery.stopId)
    
    // Generate alert
    addAlert({
      type: "delivery_update",
      severity: "info",
      title: "Delivery Started",
      message: `En route to ${delivery.company}`,
      relatedId: delivery.stopId,
    })

    if (onStartDelivery) {
      onStartDelivery(delivery)
    }
  }, [canStartDeliveryCheck, startDelivery, addAlert, onStartDelivery])

  // Handle mark arrived
  const handleMarkArrived = useCallback((delivery: DeliveryStop, e: React.MouseEvent) => {
    e.stopPropagation()
    triggerHapticFeedback()
    
    markArrived(delivery.stopId)
    
    // Generate alert
    addAlert({
      type: "delivery_update",
      severity: "info",
      title: "Arrived at Delivery",
      message: `Arrived at ${delivery.company} - ${delivery.city}`,
      relatedId: delivery.stopId,
    })

    if (onArrived) {
      onArrived(delivery)
    }
  }, [markArrived, addAlert, onArrived])

  // Handle complete button (opens modal)
  const handleComplete = useCallback((delivery: DeliveryStop, e: React.MouseEvent) => {
    e.stopPropagation()
    triggerHapticFeedback()
    if (onComplete) {
      onComplete(delivery)
    }
  }, [onComplete])

  // Handle report issue button (opens modal)
  const handleReportIssue = useCallback((delivery: DeliveryStop, e: React.MouseEvent) => {
    e.stopPropagation()
    triggerHapticFeedback()
    if (onReportIssue) {
      onReportIssue(delivery)
    }
  }, [onReportIssue])

  // Handle retry delivery
  const handleRetryDelivery = useCallback((delivery: DeliveryStop, e: React.MouseEvent) => {
    e.stopPropagation()
    triggerHapticFeedback()
    
    retryDelivery(delivery.stopId)
    
    addAlert({
      type: "delivery_update",
      severity: "info",
      title: "Delivery Retry",
      message: `Retrying delivery to ${delivery.company}`,
      relatedId: delivery.stopId,
    })
  }, [retryDelivery, addAlert])

  // Render quick action buttons based on status
  const renderQuickActions = (delivery: DeliveryStop) => {
    const { canStart, reason } = canStartDeliveryCheck(delivery.stopId)

    switch (delivery.status) {
      case "pending":
        return (
          <Button
            variant="default"
            size="sm"
            className="touch-target bg-secondary hover:bg-secondary/90"
            onClick={(e) => handleStartDelivery(delivery, e)}
            disabled={!canStart}
            title={reason}
          >
            <Play className="h-4 w-4 mr-1" />
            Start
          </Button>
        )

      case "in_transit":
        return (
          <Button
            variant="default"
            size="sm"
            className="touch-target bg-primary hover:bg-primary/90"
            onClick={(e) => handleMarkArrived(delivery, e)}
          >
            <Navigation className="h-4 w-4 mr-1" />
            Arrived
          </Button>
        )

      case "arrived":
        return (
          <div className="flex gap-2">
            <Button
              variant="default"
              size="sm"
              className="touch-target bg-success hover:bg-success/90 text-success-foreground"
              onClick={(e) => handleComplete(delivery, e)}
            >
              <CheckCircle2 className="h-4 w-4 mr-1" />
              Complete
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="touch-target border-destructive/50 text-destructive hover:bg-destructive/10 bg-transparent"
              onClick={(e) => handleReportIssue(delivery, e)}
            >
              <AlertTriangle className="h-4 w-4" />
            </Button>
          </div>
        )

      case "completed":
        return (
          <div className="flex items-center gap-2 text-success">
            <CheckCircle2 className="h-4 w-4" />
            <span className="text-xs">
              {delivery.completionData?.completedAt 
                ? new Date(delivery.completionData.completedAt).toLocaleTimeString("en-GB", { 
                    hour: "2-digit", 
                    minute: "2-digit" 
                  })
                : "Completed"
              }
            </span>
          </div>
        )

      case "issue":
        return (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="touch-target bg-transparent"
              onClick={(e) => {
                e.stopPropagation()
                handleDeliveryClick(delivery)
              }}
            >
              <Eye className="h-4 w-4 mr-1" />
              View Issue
            </Button>
            <Button
              variant="default"
              size="sm"
              className="touch-target bg-secondary hover:bg-secondary/90"
              onClick={(e) => handleRetryDelivery(delivery, e)}
            >
              <RotateCcw className="h-4 w-4 mr-1" />
              Retry
            </Button>
          </div>
        )

      default:
        return null
    }
  }

  // Render a single delivery card
  const renderDeliveryCard = (delivery: DeliveryStop) => {
    const distance = getDistanceFromCurrent(delivery.coordinates)
    const eta = getDeliveryETA(delivery.coordinates)
    const windowCountdown = getWindowCountdown(delivery)
    const isOverdue = isDeliveryOverdue(delivery)
    const isViewed = isDeliveryViewed(delivery.stopId)

    return (
      <Card
        key={delivery.stopId}
        className={cn(
          "border transition-colors cursor-pointer",
          delivery.status === "in_transit" && "border-secondary/50 bg-secondary/5",
          delivery.status === "arrived" && "border-primary/50 bg-primary/5",
          delivery.status === "issue" && "border-destructive/50",
          isOverdue && delivery.status !== "completed" && "border-amber-500/50",
          !isViewed && "ring-1 ring-primary/20"
        )}
        onClick={() => handleDeliveryClick(delivery)}
      >
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            {/* Sequence Number */}
            <div
              className={cn(
                "h-10 w-10 rounded-full flex items-center justify-center shrink-0 font-bold",
                delivery.status === "completed" && "bg-success/20 text-success",
                delivery.status === "in_transit" && "bg-secondary/20 text-secondary",
                delivery.status === "arrived" && "bg-primary/20 text-primary",
                delivery.status === "pending" && "bg-muted text-muted-foreground",
                delivery.status === "issue" && "bg-destructive/20 text-destructive",
              )}
            >
              {delivery.status === "completed" ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : delivery.status === "issue" ? (
                <AlertCircle className="h-5 w-5" />
              ) : (
                delivery.sequence
              )}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <h3 className="font-medium line-clamp-1">{delivery.company}</h3>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="h-3 w-3" />
                    <span>
                      {countryFlags[delivery.country]} {delivery.city}
                    </span>
                    {distance && (
                      <span className="text-xs ml-1">• {distance}</span>
                    )}
                  </div>
                </div>
                {getStatusBadge(delivery.status)}
              </div>

              {/* Address */}
              <p className="text-sm text-muted-foreground mb-2">{delivery.address}</p>

              {/* Time Window & ETA */}
              <div className="flex items-center gap-2 text-sm mb-3 flex-wrap">
                <div className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="tabular-nums">
                    {formatTimeWindow(delivery.scheduledWindow.start, delivery.scheduledWindow.end)}
                  </span>
                </div>
                {windowCountdown && delivery.status !== "completed" && (
                  <Badge 
                    variant="outline" 
                    className={cn(
                      "text-xs",
                      isOverdue && "bg-amber-500/10 text-amber-500 border-amber-500/30"
                    )}
                  >
                    {windowCountdown}
                  </Badge>
                )}
                {eta && delivery.status === "pending" && (
                  <span className="text-xs text-muted-foreground">{eta}</span>
                )}
              </div>

              {/* Special Instructions Preview */}
              {delivery.specialInstructions && (
                <div className="p-2 bg-muted/50 rounded text-xs text-muted-foreground mb-3 line-clamp-2">
                  {delivery.specialInstructions}
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  className="touch-target bg-transparent"
                  onClick={(e) => {
                    e.stopPropagation()
                    window.open(`tel:${delivery.contactPhone}`)
                  }}
                >
                  <Phone className="h-4 w-4 mr-1" />
                  Call
                </Button>
                
                {renderQuickActions(delivery)}
                
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto touch-target"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleDeliveryClick(delivery)
                  }}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Render section header
  const renderSectionHeader = (title: string, count: number) => (
    <div className="flex items-center gap-2 py-2">
      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
        {title}
      </h3>
      <Badge variant="outline" className="text-xs">
        {count}
      </Badge>
    </div>
  )

  // Check if all deliveries are completed
  const allCompleted = deliveries.every(d => d.status === "completed" || d.status === "issue")
  const hasDeliveries = deliveries.length > 0

  return (
    <div 
      ref={listRef}
      className="relative overflow-auto h-full"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Pull to refresh indicator */}
      <div 
        className={cn(
          "absolute left-0 right-0 flex items-center justify-center transition-all",
          pullDistance > 0 ? "opacity-100" : "opacity-0"
        )}
        style={{ 
          top: 0, 
          height: pullDistance,
          transform: `translateY(${Math.max(0, pullDistance - 40)}px)`
        }}
      >
        <RefreshCw 
          className={cn(
            "h-5 w-5 text-muted-foreground transition-transform",
            isRefreshing && "animate-spin",
            pullDistance >= PULL_THRESHOLD && "text-primary"
          )}
          style={{ 
            transform: `rotate(${pullDistance * 2}deg)` 
          }}
        />
      </div>

      <div 
        className="p-4 space-y-3 pb-24 transition-transform"
        style={{ transform: `translateY(${isRefreshing ? 40 : pullDistance}px)` }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-lg font-semibold">Deliveries</h2>
          <span className="text-sm text-muted-foreground">
            {deliveries.filter((d) => d.status === "completed").length}/{deliveries.length} complete
          </span>
        </div>

        {/* Loading indicator */}
        {isRefreshing && (
          <div className="flex items-center justify-center py-2">
            <RefreshCw className="h-4 w-4 animate-spin text-muted-foreground mr-2" />
            <span className="text-sm text-muted-foreground">Refreshing...</span>
          </div>
        )}

        {/* Empty state - no deliveries */}
        {!hasDeliveries && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Truck className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="font-medium text-lg mb-1">No deliveries scheduled</h3>
            <p className="text-sm text-muted-foreground">
              Your delivery list is empty. New deliveries will appear here.
            </p>
          </div>
        )}

        {/* Empty state - all completed */}
        {hasDeliveries && allCompleted && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="h-16 w-16 rounded-full bg-success/20 flex items-center justify-center mb-4">
              <PackageCheck className="h-8 w-8 text-success" />
            </div>
            <h3 className="font-medium text-lg mb-1">All deliveries completed!</h3>
            <p className="text-sm text-muted-foreground">
              Great job! You&apos;ve completed all scheduled deliveries.
            </p>
          </div>
        )}

        {/* Grouped delivery list */}
        {hasDeliveries && !allCompleted && (
          <>
            {/* In Progress */}
            {groupedDeliveries.inProgress.length > 0 && (
              <div className="space-y-2">
                {renderSectionHeader("In Progress", groupedDeliveries.inProgress.length)}
                {groupedDeliveries.inProgress.map(renderDeliveryCard)}
              </div>
            )}

            {/* Upcoming */}
            {groupedDeliveries.upcoming.length > 0 && (
              <div className="space-y-2">
                {renderSectionHeader("Upcoming", groupedDeliveries.upcoming.length)}
                {groupedDeliveries.upcoming.map(renderDeliveryCard)}
              </div>
            )}

            {/* Completed */}
            {groupedDeliveries.completed.length > 0 && (
              <div className="space-y-2">
                {renderSectionHeader("Completed", groupedDeliveries.completed.length)}
                {groupedDeliveries.completed.map(renderDeliveryCard)}
              </div>
            )}
          </>
        )}

        {/* Show all when completed */}
        {hasDeliveries && allCompleted && (
          <div className="space-y-2 mt-4">
            {renderSectionHeader("Completed", deliveries.length)}
            {sortedDeliveries.map(renderDeliveryCard)}
          </div>
        )}
      </div>
    </div>
  )
}
