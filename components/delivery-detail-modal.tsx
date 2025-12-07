"use client"

import { useState, useCallback, useMemo } from "react"
import { 
  X, Phone, Copy, MapPin, Clock, FileCheck, Camera, AlertTriangle, CheckCircle2,
  Navigation, ExternalLink, ChevronDown, ChevronUp, Play, Truck, AlertCircle,
  RotateCcw
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { useDeliveryStore } from "@/stores/deliveryStore"
import { useRouteStore } from "@/stores/routeStore"
import { useAlertStore } from "@/stores/alertStore"
import { cn, formatTimeWindow, countryFlags, triggerHapticFeedback } from "@/lib/utils"
import { 
  getNavigationUrl, 
  getNavigationUrls, 
  detectPlatform,
  getWindowCountdown,
  isDeliveryOverdue,
  calculateDistanceKm,
  formatDistanceDisplay,
  formatETA,
  calculateETAFromDistance,
  URGENT_KEYWORDS
} from "@/lib/delivery-utils"
import type { DeliveryStop, DeliveryStatus } from "@/types"

interface DeliveryDetailModalProps {
  delivery: DeliveryStop
  onClose: () => void
  onStatusUpdate: (status: DeliveryStatus) => void
  onOpenConfirmation?: () => void
  onOpenIssueReport?: () => void
}

export function DeliveryDetailModal({ 
  delivery, 
  onClose, 
  onStatusUpdate,
  onOpenConfirmation,
  onOpenIssueReport
}: DeliveryDetailModalProps) {
  const [checkedDocs, setCheckedDocs] = useState<Set<string>>(new Set())
  const [instructionsExpanded, setInstructionsExpanded] = useState(
    Boolean(delivery.specialInstructions)
  )
  const [showCopiedToast, setShowCopiedToast] = useState<string | null>(null)

  // Store hooks
  const startDelivery = useDeliveryStore((state) => state.startDelivery)
  const markArrived = useDeliveryStore((state) => state.markArrived)
  const retryDelivery = useDeliveryStore((state) => state.retryDelivery)
  const canStartDeliveryCheck = useDeliveryStore((state) => state.canStartDelivery)
  const currentPosition = useRouteStore((state) => state.currentPosition)
  const addAlert = useAlertStore((state) => state.addAlert)

  // Calculate distance and ETA
  const distanceInfo = useMemo(() => {
    if (!currentPosition) return null
    const distance = calculateDistanceKm(currentPosition, delivery.coordinates)
    const { eta, minutes } = calculateETAFromDistance(distance)
    return {
      distance: formatDistanceDisplay(distance),
      eta: formatETA(eta),
      minutes
    }
  }, [currentPosition, delivery.coordinates])

  // Window countdown and status
  const windowCountdown = getWindowCountdown(delivery)
  const isOverdue = isDeliveryOverdue(delivery)

  // Check if instructions contain urgent keywords
  const hasUrgentInstructions = useMemo(() => {
    if (!delivery.specialInstructions) return false
    const pattern = new RegExp(`\\b(${URGENT_KEYWORDS.join("|")})\\b`, "gi")
    return pattern.test(delivery.specialInstructions)
  }, [delivery.specialInstructions])

  // Highlight urgent keywords in instructions
  const highlightedInstructions = useMemo(() => {
    if (!delivery.specialInstructions) return null
    const pattern = new RegExp(`(${URGENT_KEYWORDS.join("|")})`, "gi")
    return delivery.specialInstructions.split(pattern).map((part, i) => {
      if (URGENT_KEYWORDS.some(kw => part.toLowerCase() === kw.toLowerCase())) {
        return <span key={i} className="font-semibold text-amber-500">{part}</span>
      }
      return part
    })
  }, [delivery.specialInstructions])

  const toggleDoc = (doc: string) => {
    const newChecked = new Set(checkedDocs)
    if (newChecked.has(doc)) {
      newChecked.delete(doc)
    } else {
      newChecked.add(doc)
    }
    setCheckedDocs(newChecked)
  }

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setShowCopiedToast(label)
      triggerHapticFeedback()
      setTimeout(() => setShowCopiedToast(null), 2000)
    } catch (err) {
      console.error("Failed to copy:", err)
    }
  }

  const copyAddress = () => {
    const fullAddress = `${delivery.address}, ${delivery.city}, ${delivery.country}`
    copyToClipboard(fullAddress, "Address")
  }

  const copyPhone = () => {
    copyToClipboard(delivery.contactPhone, "Phone")
  }

  const handleNavigate = useCallback(() => {
    triggerHapticFeedback()
    const platform = detectPlatform()
    const urls = getNavigationUrls(delivery.coordinates)
    
    if (platform === "desktop") {
      // On desktop, open Google Maps
      window.open(urls.googleMaps, "_blank")
    } else {
      // On mobile, use platform-specific URL
      window.location.href = getNavigationUrl(delivery.coordinates)
    }
  }, [delivery.coordinates])

  const handleStartDelivery = useCallback(() => {
    triggerHapticFeedback()
    const { canStart, reason } = canStartDeliveryCheck(delivery.stopId)
    
    if (!canStart) {
      addAlert({
        type: "delivery_update",
        severity: "warning",
        title: "Cannot Start Delivery",
        message: reason || "Cannot start this delivery",
      })
      return
    }

    startDelivery(delivery.stopId)
    
    addAlert({
      type: "delivery_update",
      severity: "info",
      title: "Delivery Started",
      message: `En route to ${delivery.company}`,
      relatedId: delivery.stopId,
    })
  }, [delivery, canStartDeliveryCheck, startDelivery, addAlert])

  const handleMarkArrived = useCallback(() => {
    triggerHapticFeedback()
    markArrived(delivery.stopId)
    
    addAlert({
      type: "delivery_update",
      severity: "info",
      title: "Arrived at Delivery",
      message: `Arrived at ${delivery.company} - ${delivery.city}`,
      relatedId: delivery.stopId,
    })
  }, [delivery, markArrived, addAlert])

  const handleRetry = useCallback(() => {
    triggerHapticFeedback()
    retryDelivery(delivery.stopId)
    
    addAlert({
      type: "delivery_update",
      severity: "info",
      title: "Delivery Retry",
      message: `Retrying delivery to ${delivery.company}`,
      relatedId: delivery.stopId,
    })
  }, [delivery, retryDelivery, addAlert])

  const handleComplete = useCallback(() => {
    triggerHapticFeedback()
    if (onOpenConfirmation) {
      onOpenConfirmation()
    } else {
      onStatusUpdate("completed")
    }
  }, [onOpenConfirmation, onStatusUpdate])

  const handleReportIssue = useCallback(() => {
    triggerHapticFeedback()
    if (onOpenIssueReport) {
      onOpenIssueReport()
    } else {
      onStatusUpdate("issue")
    }
  }, [onOpenIssueReport, onStatusUpdate])

  const allDocsChecked = delivery.requiredDocuments.every((doc) => checkedDocs.has(doc))
  const { canStart, reason: cannotStartReason } = canStartDeliveryCheck(delivery.stopId)

  // Get status badge
  const getStatusBadge = () => {
    switch (delivery.status) {
      case "completed":
        return (
          <Badge className="bg-success/10 text-success border-success/30">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Completed
          </Badge>
        )
      case "in_transit":
        return (
          <Badge className="bg-secondary/10 text-secondary border-secondary/30">
            <Truck className="h-3 w-3 mr-1" />
            In Transit
          </Badge>
        )
      case "arrived":
        return (
          <Badge className="bg-primary/10 text-primary border-primary/30">
            <MapPin className="h-3 w-3 mr-1" />
            Arrived
          </Badge>
        )
      case "issue":
        return (
          <Badge className="bg-destructive/10 text-destructive border-destructive/30">
            <AlertCircle className="h-3 w-3 mr-1" />
            Issue Reported
          </Badge>
        )
      default:
        return (
          <Badge variant="outline" className="text-muted-foreground">
            <Clock className="h-3 w-3 mr-1" />
            Pending
          </Badge>
        )
    }
  }

  // Render action buttons based on status
  const renderActionButtons = () => {
    switch (delivery.status) {
      case "pending":
        return (
          <>
            <Button
              className="w-full touch-target bg-secondary hover:bg-secondary/90"
              onClick={handleStartDelivery}
              disabled={!canStart}
              title={cannotStartReason}
            >
              <Play className="h-4 w-4 mr-2" />
              Start Delivery
            </Button>
            {!canStart && (
              <p className="text-xs text-muted-foreground text-center">
                {cannotStartReason}
              </p>
            )}
          </>
        )

      case "in_transit":
        return (
          <Button
            className="w-full touch-target bg-primary hover:bg-primary/90"
            onClick={handleMarkArrived}
          >
            <Navigation className="h-4 w-4 mr-2" />
            Mark as Arrived
          </Button>
        )

      case "arrived":
        return (
          <>
            <Button
              className="w-full touch-target bg-success hover:bg-success/90 text-success-foreground"
              onClick={handleComplete}
            >
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Complete Delivery
            </Button>
            <Button
              variant="outline"
              className="w-full touch-target border-destructive/50 text-destructive hover:bg-destructive/10 bg-transparent"
              onClick={handleReportIssue}
            >
              <AlertTriangle className="h-4 w-4 mr-2" />
              Report Issue
            </Button>
          </>
        )

      case "completed":
        return (
          <div className="text-center py-2">
            <div className="flex items-center justify-center gap-2 text-success mb-1">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-medium">Delivery Completed</span>
            </div>
            {delivery.completionData?.completedAt && (
              <p className="text-xs text-muted-foreground">
                Completed at {new Date(delivery.completionData.completedAt).toLocaleString()}
              </p>
            )}
          </div>
        )

      case "issue":
        return (
          <>
            {delivery.issueData && (
              <div className="p-3 bg-destructive/10 rounded-lg mb-2">
                <p className="text-sm font-medium text-destructive mb-1">
                  Issue: {delivery.issueData.issueType}
                </p>
                <p className="text-xs text-muted-foreground">
                  {delivery.issueData.description}
                </p>
              </div>
            )}
            <Button
              className="w-full touch-target bg-secondary hover:bg-secondary/90"
              onClick={handleRetry}
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Retry Delivery
            </Button>
          </>
        )

      default:
        return null
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delivery-modal-title"
    >
      {/* Copied toast */}
      {showCopiedToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] bg-card border border-border rounded-lg px-4 py-2 shadow-lg flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-success" />
          <span className="text-sm">{showCopiedToast} copied!</span>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 h-[90vh] bg-card rounded-t-2xl border-t border-border overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "h-8 w-8 rounded-full flex items-center justify-center font-bold text-sm",
                delivery.status === "completed" && "bg-success/20 text-success",
                delivery.status === "in_transit" && "bg-secondary/20 text-secondary",
                delivery.status === "arrived" && "bg-primary/20 text-primary",
                delivery.status === "pending" && "bg-muted text-muted-foreground",
                delivery.status === "issue" && "bg-destructive/20 text-destructive",
              )}
            >
              {delivery.sequence}
            </div>
            <h2 id="delivery-modal-title" className="text-lg font-semibold">
              Delivery Details
            </h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="touch-target" aria-label="Close modal">
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Company & Address */}
          <div>
            <div className="flex items-start justify-between gap-2 mb-2">
              <h3 className="font-semibold text-lg">{delivery.company}</h3>
              {getStatusBadge()}
            </div>
            <div className="flex items-start gap-2 mt-2">
              <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="text-sm">{delivery.address}</p>
                <p className="text-sm text-muted-foreground">
                  {countryFlags[delivery.country]} {delivery.city}, {delivery.country}
                </p>
                {distanceInfo && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {distanceInfo.distance} away • {distanceInfo.eta}
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={copyAddress}
                className="touch-target"
                aria-label="Copy address"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Time Window */}
          <div className={cn(
            "flex items-center gap-2 p-3 rounded-lg",
            isOverdue ? "bg-amber-500/10" : "bg-muted/50"
          )}>
            <Clock className={cn("h-5 w-5", isOverdue ? "text-amber-500" : "text-muted-foreground")} />
            <div className="flex-1">
              <p className="text-xs text-muted-foreground">Delivery Window</p>
              <p className="font-medium tabular-nums">
                {formatTimeWindow(delivery.scheduledWindow.start, delivery.scheduledWindow.end)}
              </p>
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
          </div>

          {/* Navigation Section */}
          <div>
            <h4 className="text-sm font-medium text-muted-foreground mb-2">Navigation</h4>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="default"
                className="touch-target"
                onClick={handleNavigate}
              >
                <Navigation className="h-4 w-4 mr-2" />
                Navigate
              </Button>
              <Button
                variant="outline"
                className="touch-target bg-transparent"
                onClick={copyAddress}
              >
                <Copy className="h-4 w-4 mr-2" />
                Copy Address
              </Button>
            </div>
          </div>

          {/* Contact Section */}
          <div>
            <h4 className="text-sm font-medium text-muted-foreground mb-2">Contact</h4>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                className="touch-target bg-transparent"
                onClick={() => window.open(`tel:${delivery.contactPhone}`)}
              >
                <Phone className="h-4 w-4 mr-2" />
                Call
              </Button>
              <Button
                variant="outline"
                className="touch-target bg-transparent"
                onClick={copyPhone}
              >
                <Copy className="h-4 w-4 mr-2" />
                {delivery.contactPhone}
              </Button>
            </div>
          </div>

          {/* Special Instructions */}
          {delivery.specialInstructions && (
            <div>
              <button
                className="flex items-center justify-between w-full text-left"
                onClick={() => setInstructionsExpanded(!instructionsExpanded)}
              >
                <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  Special Instructions
                  {hasUrgentInstructions && (
                    <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/30 text-xs">
                      Important
                    </Badge>
                  )}
                </h4>
                {instructionsExpanded ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </button>
              {instructionsExpanded && (
                <div className={cn(
                  "p-3 rounded-lg text-sm mt-2",
                  hasUrgentInstructions ? "bg-amber-500/10" : "bg-muted/50"
                )}>
                  {highlightedInstructions}
                </div>
              )}
            </div>
          )}

          {/* Document Checklist */}
          <div>
            <h4 className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-2">
              <FileCheck className="h-4 w-4" />
              Required Documents ({checkedDocs.size}/{delivery.requiredDocuments.length})
            </h4>
            <div className="space-y-2">
              {delivery.requiredDocuments.map((doc) => (
                <label
                  key={doc}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-lg border touch-target cursor-pointer transition-colors",
                    checkedDocs.has(doc)
                      ? "bg-success/10 border-success/30"
                      : "bg-muted/30 border-border hover:bg-muted/50",
                  )}
                >
                  <Checkbox
                    checked={checkedDocs.has(doc)}
                    onCheckedChange={() => toggleDoc(doc)}
                    aria-label={`Mark ${doc} as ready`}
                  />
                  <span className="text-sm font-medium">{doc}</span>
                  {checkedDocs.has(doc) && <CheckCircle2 className="h-4 w-4 text-success ml-auto" />}
                </label>
              ))}
            </div>
            {!allDocsChecked && delivery.status === "arrived" && (
              <p className="text-xs text-amber-500 mt-2 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />
                Not all documents marked as ready
              </p>
            )}
          </div>

          {/* Issue Data Display (if status is issue) */}
          {delivery.status === "issue" && delivery.issueData && (
            <div className="p-4 bg-destructive/10 rounded-lg border border-destructive/30">
              <h4 className="text-sm font-medium text-destructive mb-2 flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                Issue Report
              </h4>
              <div className="space-y-2 text-sm">
                <p><span className="text-muted-foreground">Type:</span> {delivery.issueData.issueType}</p>
                <p><span className="text-muted-foreground">Description:</span> {delivery.issueData.description}</p>
                {delivery.issueData.reportedAt && (
                  <p className="text-xs text-muted-foreground">
                    Reported at {new Date(delivery.issueData.reportedAt).toLocaleString()}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Completion Data Display (if status is completed) */}
          {delivery.status === "completed" && delivery.completionData && (
            <div className="p-4 bg-success/10 rounded-lg border border-success/30">
              <h4 className="text-sm font-medium text-success mb-2 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                Completion Details
              </h4>
              <div className="space-y-2 text-sm">
                {delivery.completionData.signature && (
                  <p><span className="text-muted-foreground">Signature:</span> Captured</p>
                )}
                {delivery.completionData.notes && (
                  <p><span className="text-muted-foreground">Notes:</span> {delivery.completionData.notes}</p>
                )}
                {delivery.completionData.completedAt && (
                  <p className="text-xs text-muted-foreground">
                    Completed at {new Date(delivery.completionData.completedAt).toLocaleString()}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="p-4 border-t border-border space-y-2 safe-bottom">
          {renderActionButtons()}
        </div>
      </div>
    </div>
  )
}
