"use client"

import { useCallback, useMemo } from "react"
import { Map, Coffee, ClipboardList, CloudSnow, Settings, Home } from "lucide-react"
import { useUIStore } from "@/stores/uiStore"
import { useDeliveryStore } from "@/stores/deliveryStore"
import { useWeatherStore } from "@/stores/weatherStore"
import { useTachographStore } from "@/stores/tachographStore"
import { cn, triggerHapticFeedback } from "@/lib/utils"
import type { ActiveScreen } from "@/types"

interface QuickActionsProps {
  activeTab?: string
  onTabChange?: (tab: string) => void
}

interface NavAction {
  id: string
  screen: ActiveScreen | "map" | "rest" | "conditions"
  label: string
  icon: typeof Map
}

const actions: NavAction[] = [
  { id: "dashboard", screen: "dashboard", label: "Home", icon: Home },
  { id: "map", screen: "route", label: "Map", icon: Map },
  { id: "rest", screen: "rest-stops", label: "Rest Stops", icon: Coffee },
  { id: "deliveries", screen: "deliveries", label: "Deliveries", icon: ClipboardList },
  { id: "conditions", screen: "weather", label: "Weather", icon: CloudSnow },
  { id: "settings", screen: "settings", label: "Settings", icon: Settings },
]

export function QuickActions({ activeTab, onTabChange }: QuickActionsProps) {
  // Store state
  const activeScreen = useUIStore((state) => state.activeScreen)
  const navigate = useUIStore((state) => state.navigate)
  
  const deliveries = useDeliveryStore((state) => state.deliveries)
  const roadAlerts = useWeatherStore((state) => state.roadAlerts)
  const complianceStatus = useTachographStore((state) => state.complianceStatus)

  // Calculate pending deliveries count
  const pendingDeliveriesCount = useMemo(() => {
    return deliveries.filter(
      (d) => d.status === "pending" || d.status === "in_transit"
    ).length
  }, [deliveries])

  // Check if there are any road alerts with severity >= warning
  const hasRoadWarnings = useMemo(() => {
    return roadAlerts.some(
      (alert) => alert.severity === "warning" || alert.severity === "critical"
    )
  }, [roadAlerts])

  // Check if tachograph status needs attention
  const needsRestStop = useMemo(() => {
    return complianceStatus === "amber" || complianceStatus === "red"
  }, [complianceStatus])

  // Get the current active tab/screen
  const currentActive = useMemo(() => {
    // If controlled via props, use that
    if (activeTab) return activeTab
    
    // Map activeScreen to tab id
    switch (activeScreen) {
      case "route":
        return "map"
      case "rest-stops":
        return "rest"
      case "weather":
        return "conditions"
      case "dashboard":
        return "dashboard"
      default:
        return activeScreen
    }
  }, [activeTab, activeScreen])

  // Handle tab change
  const handleTabChange = useCallback((action: NavAction) => {
    triggerHapticFeedback(10)
    
    // If controlled via props
    if (onTabChange) {
      onTabChange(action.id)
      return
    }
    
    // Map tab ids to screens
    let screen: ActiveScreen = "dashboard"
    switch (action.id) {
      case "dashboard":
        screen = "dashboard"
        break
      case "map":
        screen = "route"
        break
      case "rest":
        screen = "rest-stops"
        break
      case "deliveries":
        screen = "deliveries"
        break
      case "conditions":
        screen = "weather"
        break
      case "settings":
        screen = "settings"
        break
    }
    navigate(screen)
  }, [onTabChange, navigate])

  // Get badge content for each action
  const getBadge = useCallback((actionId: string) => {
    switch (actionId) {
      case "deliveries":
        if (pendingDeliveriesCount > 0) {
          return (
            <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-4 h-4 px-1 text-[10px] font-semibold bg-secondary text-secondary-foreground rounded-full">
              {pendingDeliveriesCount > 9 ? "9+" : pendingDeliveriesCount}
            </span>
          )
        }
        return null
      case "conditions":
        if (hasRoadWarnings) {
          return (
            <span className="absolute top-0 right-0 h-2 w-2 bg-warning rounded-full animate-pulse" />
          )
        }
        return null
      case "rest":
        if (needsRestStop) {
          return (
            <span className={cn(
              "absolute top-0 right-0 h-2 w-2 rounded-full animate-pulse",
              complianceStatus === "red" ? "bg-destructive" : "bg-warning"
            )} />
          )
        }
        return null
      default:
        return null
    }
  }, [pendingDeliveriesCount, hasRoadWarnings, needsRestStop, complianceStatus])

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 bg-card border-t border-border safe-bottom z-40"
      role="navigation"
      aria-label="Main navigation"
    >
      <div className="flex items-center justify-around py-2 px-2 max-w-lg mx-auto">
        {actions.map((action) => {
          const Icon = action.icon
          const isActive = currentActive === action.id

          return (
            <button
              key={action.id}
              onClick={() => handleTabChange(action)}
              className={cn(
                "relative flex flex-col items-center gap-1 px-3 py-2 rounded-lg touch-target transition-colors",
                "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background",
                isActive
                  ? "text-secondary bg-secondary/10"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted",
              )}
              aria-current={isActive ? "page" : undefined}
              aria-label={action.label}
            >
              <div className="relative">
                <Icon 
                  className={cn(
                    "h-5 w-5 transition-all",
                    isActive && "scale-110"
                  )} 
                  aria-hidden="true" 
                  fill={isActive ? "currentColor" : "none"}
                  strokeWidth={isActive ? 2.5 : 2}
                />
                {getBadge(action.id)}
              </div>
              <span className={cn(
                "text-[10px] font-medium transition-all",
                isActive && "font-semibold"
              )}>
                {action.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
