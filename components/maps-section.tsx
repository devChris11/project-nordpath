"use client"

import { useState, useCallback, Suspense, lazy } from "react"
import { Map, Coffee } from "lucide-react"
import { cn, triggerHapticFeedback } from "@/lib/utils"

// Lazy load the heavy components
const MapView = lazy(() => import("@/components/map-view").then(m => ({ default: m.MapView })))
const RestStopFinder = lazy(() => import("@/components/rest-stop-finder").then(m => ({ default: m.RestStopFinder })))

type MapsTab = "navigation" | "rest-stops"

interface MapsSectionProps {
  defaultTab?: MapsTab
  onStopSelect?: (stopId: string) => void
  onDeliveryDetails?: (delivery: any) => void
  onBorderDetails?: (border: any) => void
}

// Loading skeleton for the map
function MapLoadingSkeleton() {
  return (
    <div className="w-full h-full bg-muted animate-pulse flex items-center justify-center">
      <div className="text-muted-foreground">Loading map...</div>
    </div>
  )
}

// Loading skeleton for rest stops
function RestStopsLoadingSkeleton() {
  return (
    <div className="p-4 space-y-4 animate-pulse">
      <div className="h-8 bg-muted rounded w-1/3" />
      <div className="h-10 bg-muted rounded" />
      <div className="h-32 bg-muted rounded" />
      <div className="h-32 bg-muted rounded" />
    </div>
  )
}

export function MapsSection({ 
  defaultTab = "navigation",
  onStopSelect,
  onDeliveryDetails,
  onBorderDetails
}: MapsSectionProps) {
  const [activeTab, setActiveTab] = useState<MapsTab>(defaultTab)

  const handleTabChange = useCallback((tab: MapsTab) => {
    triggerHapticFeedback()
    setActiveTab(tab)
  }, [])

  return (
    <div className="fixed inset-0 flex flex-col">
      {/* Tab Header */}
      <div className="bg-card border-b border-border px-4 pt-4 pb-2 z-10">
        <h1 className="text-lg font-semibold mb-3">Maps</h1>
        <div className="flex gap-1 p-1 bg-muted rounded-lg">
          <button
            onClick={() => handleTabChange("navigation")}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-md text-sm font-medium transition-all",
              activeTab === "navigation"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
            aria-selected={activeTab === "navigation"}
            role="tab"
          >
            <Map className="h-4 w-4" />
            Navigation
          </button>
          <button
            onClick={() => handleTabChange("rest-stops")}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-md text-sm font-medium transition-all",
              activeTab === "rest-stops"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
            aria-selected={activeTab === "rest-stops"}
            role="tab"
          >
            <Coffee className="h-4 w-4" />
            Rest Stops
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === "navigation" ? (
          <Suspense fallback={<MapLoadingSkeleton />}>
            <div className="w-full h-full">
              <MapView
                onStopSelect={onStopSelect}
                onDeliveryDetails={onDeliveryDetails}
                onBorderDetails={onBorderDetails}
              />
            </div>
          </Suspense>
        ) : (
          <Suspense fallback={<RestStopsLoadingSkeleton />}>
            <div className="h-full overflow-auto">
              <RestStopFinder />
            </div>
          </Suspense>
        )}
      </div>
    </div>
  )
}
