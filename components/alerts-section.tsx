"use client"

import { useCallback, useMemo, useState } from "react"
import { AlertTriangle, Info, AlertCircle, ChevronRight, X, Bell } from "lucide-react"
import { useAlertStore } from "@/stores/alertStore"
import { useUIStore } from "@/stores/uiStore"
import { cn, getRelativeTime, severityColors, triggerHapticFeedback } from "@/lib/utils"
import type { Alert, AlertSeverity, AlertType } from "@/types"

// Alert type icon mapping
const alertTypeIcons: Record<AlertType, string> = {
  weather_warning: "🌨️",
  border_approaching: "🛂",
  tachograph_warning: "⏱️",
  delivery_update: "📦",
  route_change: "🛣️",
  system: "ℹ️",
}

interface AlertsSectionProps {
  onAlertClick?: (alert: Alert) => void
  maxAlerts?: number
}

export function AlertsSection({ onAlertClick, maxAlerts = 5 }: AlertsSectionProps) {
  const [confirmDismissId, setConfirmDismissId] = useState<string | null>(null)
  
  // Store state
  const alerts = useAlertStore((state) => state.alerts)
  const unreadCount = useAlertStore((state) => state.unreadCount)
  const getActiveAlerts = useAlertStore((state) => state.getActiveAlerts)
  const markAsRead = useAlertStore((state) => state.markAsRead)
  const dismissAlert = useAlertStore((state) => state.dismissAlert)
  
  const navigate = useUIStore((state) => state.navigate)

  // Get sorted and filtered alerts
  const displayAlerts = useMemo(() => {
    const active = getActiveAlerts()
    
    // Sort by timestamp (newest first), then by severity
    const severityOrder: Record<AlertSeverity, number> = {
      critical: 0,
      warning: 1,
      caution: 2,
      info: 3,
    }
    
    return active
      .sort((a, b) => {
        // First by severity
        const severityDiff = severityOrder[a.severity] - severityOrder[b.severity]
        if (severityDiff !== 0) return severityDiff
        // Then by timestamp (newest first)
        return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      })
      .slice(0, maxAlerts)
  }, [getActiveAlerts, maxAlerts])

  // Get severity styles
  const getSeverityStyles = useCallback((severity: AlertSeverity) => {
    const colors = severityColors[severity] || severityColors.info
    return `${colors.border} ${colors.bg}`
  }, [])

  // Get severity icon
  const getSeverityIcon = useCallback((severity: AlertSeverity) => {
    switch (severity) {
      case "critical":
        return <AlertCircle className="h-4 w-4 text-red-500" aria-hidden="true" />
      case "warning":
        return <AlertTriangle className="h-4 w-4 text-orange-500" aria-hidden="true" />
      case "caution":
        return <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
      default:
        return <Info className="h-4 w-4 text-blue-500" aria-hidden="true" />
    }
  }, [])

  // Handle alert click
  const handleAlertClick = useCallback((alert: Alert) => {
    triggerHapticFeedback()
    markAsRead(alert.id)
    if (onAlertClick) {
      onAlertClick(alert)
    }
  }, [markAsRead, onAlertClick])

  // Handle dismiss
  const handleDismiss = useCallback((e: React.MouseEvent, alert: Alert) => {
    e.stopPropagation()
    triggerHapticFeedback()
    
    if (alert.severity === "critical") {
      // Show confirmation for critical alerts
      setConfirmDismissId(alert.id)
    } else {
      dismissAlert(alert.id)
    }
  }, [dismissAlert])

  // Confirm dismiss critical alert
  const handleConfirmDismiss = useCallback((alertId: string) => {
    triggerHapticFeedback()
    dismissAlert(alertId)
    setConfirmDismissId(null)
  }, [dismissAlert])

  // Cancel dismiss
  const handleCancelDismiss = useCallback(() => {
    setConfirmDismissId(null)
  }, [])

  // Handle View All click
  const handleViewAll = useCallback(() => {
    triggerHapticFeedback()
    navigate("alerts")
  }, [navigate])

  if (displayAlerts.length === 0) {
    return null
  }

  return (
    <section className="px-4" aria-labelledby="alerts-heading">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <h2 id="alerts-heading" className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Active Alerts
          </h2>
          {unreadCount > 0 && (
            <span className="flex items-center justify-center min-w-5 h-5 px-1.5 text-xs font-semibold bg-destructive text-destructive-foreground rounded-full animate-pulse">
              {unreadCount}
            </span>
          )}
        </div>
        <button
          onClick={handleViewAll}
          className="text-xs text-secondary hover:underline touch-target"
          aria-label="View all alerts"
        >
          View All
        </button>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-hide" role="list" aria-label="Route alerts">
        {displayAlerts.map((alert) => (
          <div key={alert.id} className="relative shrink-0 w-64">
            {/* Confirmation Dialog for Critical Alerts */}
            {confirmDismissId === alert.id && (
              <div className="absolute inset-0 z-10 bg-background/95 rounded-lg p-3 flex flex-col items-center justify-center gap-2 border border-border">
                <p className="text-sm font-medium text-center">Dismiss critical alert?</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleConfirmDismiss(alert.id)}
                    className="px-3 py-1.5 text-xs bg-destructive text-destructive-foreground rounded-md hover:bg-destructive/90"
                  >
                    Dismiss
                  </button>
                  <button
                    onClick={handleCancelDismiss}
                    className="px-3 py-1.5 text-xs bg-muted text-muted-foreground rounded-md hover:bg-muted/80"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div
              className={cn(
                "relative w-full p-3 rounded-lg border-l-4 cursor-pointer transition-colors hover:opacity-90",
                getSeverityStyles(alert.severity),
                alert.severity === "critical" && "animate-pulse",
                !alert.read && "ring-1 ring-secondary/50",
              )}
              role="listitem"
              aria-label={`${alert.severity} alert: ${alert.title}`}
              onClick={() => handleAlertClick(alert)}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {getSeverityIcon(alert.severity)}
                  <span className="text-lg" role="img" aria-label={alert.type}>
                    {alertTypeIcons[alert.type] || "📢"}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {!alert.read && (
                    <span className="h-2 w-2 rounded-full bg-secondary" aria-label="Unread" />
                  )}
                  <button
                    onClick={(e) => handleDismiss(e, alert)}
                    className="p-1 hover:bg-background/50 rounded-full transition-colors z-10 relative"
                    aria-label="Dismiss alert"
                  >
                    <X className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <h3 className="font-medium text-sm mt-2 line-clamp-1">{alert.title}</h3>
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{alert.message}</p>
              <p className="text-[10px] text-muted-foreground mt-2">
                {getRelativeTime(alert.timestamp)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
