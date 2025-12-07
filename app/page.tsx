"use client"

import { useState, useCallback, useMemo, Suspense, lazy } from "react"
import { Header } from "@/components/header"
import { RouteOverview } from "@/components/route-overview"
import { TachographWidget } from "@/components/tachograph-widget"
import { AlertsSection } from "@/components/alerts-section"
import { QuickActions } from "@/components/quick-actions"
import { BorderCrossingAlert } from "@/components/border-crossing-alert"
import { BorderDetailView } from "@/components/border-detail-view"
import { AppWrapper } from "@/components/app-wrapper"
import { useAppInitialization, usePositionSimulator } from "@/hooks"
import { useUIStore } from "@/stores/uiStore"
import { useDeliveryStore } from "@/stores/deliveryStore"
import { useBorderStore } from "@/stores/borderStore"
import { useRouteStore } from "@/stores/routeStore"
import { useWeatherStore } from "@/stores/weatherStore"
import { useAlertStore } from "@/stores/alertStore"
import type { DeliveryStop, BorderCrossing, Alert, DeliveryCompletionData, DeliveryIssueData } from "@/types"

// Lazy load heavy components for code splitting
const MapView = lazy(() => import("@/components/map-view").then(m => ({ default: m.MapView })))
const DeliveryList = lazy(() => import("@/components/delivery-list").then(m => ({ default: m.DeliveryList })))
const DeliveryDetailModal = lazy(() => import("@/components/delivery-detail-modal").then(m => ({ default: m.DeliveryDetailModal })))
const DeliveryConfirmationModal = lazy(() => import("@/components/delivery-confirmation-modal").then(m => ({ default: m.DeliveryConfirmationModal })))
const IssueReportModal = lazy(() => import("@/components/issue-report-modal").then(m => ({ default: m.IssueReportModal })))
const RestStopFinder = lazy(() => import("@/components/rest-stop-finder").then(m => ({ default: m.RestStopFinder })))
const WeatherConditions = lazy(() => import("@/components/weather-conditions").then(m => ({ default: m.WeatherConditions })))
const SettingsView = lazy(() => import("@/components/settings-view").then(m => ({ default: m.SettingsView })))

// Loading skeleton component
function LoadingSkeleton() {
  return (
    <div className="p-4 space-y-4 animate-pulse">
      <div className="h-32 bg-muted rounded-lg" />
      <div className="h-24 bg-muted rounded-lg" />
      <div className="h-48 bg-muted rounded-lg" />
    </div>
  )
}

// Development controls component
function DevControls() {
  const {
    isSimulating,
    speedMultiplier,
    setSpeedMultiplier,
    toggleSimulation,
    jumpToWaypoint,
    currentWaypointIndex,
    progressPercentage,
  } = usePositionSimulator()

  const routeCoordinates = useRouteStore((state) => state.routeCoordinates)

  // Only show in development
  if (process.env.NODE_ENV !== "development") return null

  return (
    <div className="fixed top-4 right-4 z-50 bg-card/95 border border-border rounded-lg p-3 shadow-lg max-w-xs">
      <h3 className="text-xs font-semibold text-muted-foreground uppercase mb-2">Dev Controls</h3>
      
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs">Position Sim</span>
          <button
            onClick={toggleSimulation}
            className={`px-2 py-1 text-xs rounded ${
              isSimulating 
                ? "bg-destructive text-destructive-foreground" 
                : "bg-secondary text-secondary-foreground"
            }`}
          >
            {isSimulating ? "Stop" : "Start"}
          </button>
        </div>
        
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs">Speed</span>
          <select
            value={speedMultiplier}
            onChange={(e) => setSpeedMultiplier(Number(e.target.value))}
            className="text-xs px-2 py-1 bg-muted rounded border-none"
          >
            <option value={1}>1x</option>
            <option value={2}>2x</option>
            <option value={5}>5x</option>
            <option value={10}>10x</option>
          </select>
        </div>
        
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs">Waypoint</span>
          <select
            value={currentWaypointIndex}
            onChange={(e) => jumpToWaypoint(Number(e.target.value))}
            className="text-xs px-2 py-1 bg-muted rounded border-none max-w-[100px]"
          >
            {routeCoordinates.map((_, idx) => (
              <option key={idx} value={idx}>
                Point {idx + 1}
              </option>
            ))}
          </select>
        </div>
        
        <div className="text-xs text-muted-foreground">
          Progress: {progressPercentage.toFixed(1)}%
        </div>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  // Initialize app data and listeners
  useAppInitialization()

  // UI Store
  const activeScreen = useUIStore((state) => state.activeScreen)
  const navigate = useUIStore((state) => state.navigate)

  // Local state for modals
  const [selectedDelivery, setSelectedDelivery] = useState<DeliveryStop | null>(null)
  const [selectedBorder, setSelectedBorder] = useState<BorderCrossing | null>(null)
  const [showConfirmationModal, setShowConfirmationModal] = useState(false)
  const [showIssueModal, setShowIssueModal] = useState(false)
  const [documentsReady, setDocumentsReady] = useState(false)
  
  // Store state
  const deliveries = useDeliveryStore((state) => state.deliveries)
  const updateDeliveryStatus = useDeliveryStore((state) => state.updateDeliveryStatus)
  const getNextStartableDelivery = useDeliveryStore((state) => state.getNextStartableDelivery)
  const upcomingCrossings = useBorderStore((state) => state.upcomingCrossings)
  const currentPosition = useRouteStore((state) => state.currentPosition)
  const setNextStop = useRouteStore((state) => state.setNextStop)
  const roadAlerts = useWeatherStore((state) => state.roadAlerts)
  const allStops = useDeliveryStore((state) => state.deliveries)
  const addAlert = useAlertStore((state) => state.addAlert)

  // Map active screen to tab id for backward compatibility
  const activeTab = useMemo(() => {
    switch (activeScreen) {
      case "route":
        return "map"
      case "rest-stops":
        return "rest"
      case "weather":
        return "conditions"
      default:
        return activeScreen
    }
  }, [activeScreen])

  // Get upcoming border if within 50km
  const upcomingBorder = useMemo(() => {
    if (!upcomingCrossings.length) return null
    const closest = upcomingCrossings[0]
    if (closest.distanceFromCurrent <= 50) {
      return closest
    }
    return null
  }, [upcomingCrossings])

  // Handle tab change
  const handleTabChange = useCallback((tab: string) => {
    switch (tab) {
      case "map":
        navigate("route")
        break
      case "rest":
        navigate("rest-stops")
        break
      case "conditions":
        navigate("weather")
        break
      case "deliveries":
        navigate("deliveries")
        break
      case "settings":
        navigate("settings")
        break
      default:
        navigate("dashboard")
    }
  }, [navigate])

  // Handle finding rest stop
  const handleFindRestStop = useCallback(() => {
    navigate("rest-stops")
  }, [navigate])

  // Handle alert click
  const handleAlertClick = useCallback((alert: Alert) => {
    // Navigate based on alert type
    switch (alert.type) {
      case "weather_warning":
        navigate("weather")
        break
      case "tachograph_warning":
        // Stay on dashboard, tachograph is visible
        break
      case "border_approaching":
        navigate("borders")
        break
      case "delivery_update":
        navigate("deliveries")
        break
      default:
        break
    }
  }, [navigate])

  // Handle stop select on map
  const handleStopSelect = useCallback((stopId: string) => {
    const delivery = deliveries.find((d) => d.stopId === stopId)
    if (delivery) {
      setSelectedDelivery(delivery)
    }
  }, [deliveries])

  // Handle delivery select from route overview
  const handleDeliverySelect = useCallback((stop: DeliveryStop) => {
    setSelectedDelivery(stop)
  }, [])

  // Handle delivery status update
  const handleDeliveryStatusUpdate = useCallback((status: DeliveryStop["status"]) => {
    if (!selectedDelivery) return
    
    // Map old status format to new
    const newStatus = status === "in-transit" ? "in_transit" : status
    updateDeliveryStatus(selectedDelivery.stopId, newStatus as DeliveryStop["status"])
    
    // Update next stop
    const nextDelivery = getNextStartableDelivery()
    setNextStop(nextDelivery || null)
    
    setSelectedDelivery(null)
  }, [selectedDelivery, updateDeliveryStatus, getNextStartableDelivery, setNextStop])

  // Handle opening confirmation modal
  const handleOpenConfirmation = useCallback((docsReady: boolean = false) => {
    setDocumentsReady(docsReady)
    setShowConfirmationModal(true)
  }, [])

  // Handle opening issue modal
  const handleOpenIssueModal = useCallback(() => {
    setShowIssueModal(true)
  }, [])

  // Handle delivery confirmation complete
  const handleConfirmationComplete = useCallback((completionData: DeliveryCompletionData) => {
    setShowConfirmationModal(false)
    setSelectedDelivery(null)
    
    // Update next stop
    const nextDelivery = getNextStartableDelivery()
    setNextStop(nextDelivery || null)
  }, [getNextStartableDelivery, setNextStop])

  // Handle issue report complete
  const handleIssueReportComplete = useCallback((issueData: DeliveryIssueData) => {
    setShowIssueModal(false)
    setSelectedDelivery(null)
  }, [])

  // Handle delivery actions from list
  const handleDeliveryStart = useCallback((delivery: DeliveryStop) => {
    // Update next stop
    const nextDelivery = getNextStartableDelivery()
    setNextStop(nextDelivery || null)
  }, [getNextStartableDelivery, setNextStop])

  const handleDeliveryArrived = useCallback((delivery: DeliveryStop) => {
    // Update next stop
    const nextDelivery = getNextStartableDelivery()
    setNextStop(nextDelivery || null)
  }, [getNextStartableDelivery, setNextStop])

  const handleDeliveryCompleteFromList = useCallback((delivery: DeliveryStop) => {
    setSelectedDelivery(delivery)
    setDocumentsReady(false) // Will be determined in detail modal
    setShowConfirmationModal(true)
  }, [])

  const handleReportIssueFromList = useCallback((delivery: DeliveryStop) => {
    setSelectedDelivery(delivery)
    setShowIssueModal(true)
  }, [])

  // Handle weather click from header
  const handleWeatherClick = useCallback(() => {
    navigate("weather")
  }, [navigate])

  // Render content based on active screen
  const renderContent = useCallback(() => {
    switch (activeTab) {
      case "map":
        return (
          <div className="fixed inset-0 w-full h-full">
            <MapView
              onStopSelect={handleStopSelect}
              onDeliveryDetails={setSelectedDelivery}
              onBorderDetails={setSelectedBorder}
            />
          </div>
        )
      case "deliveries":
        return (
          <DeliveryList 
            onDeliverySelect={setSelectedDelivery}
            onStartDelivery={handleDeliveryStart}
            onArrived={handleDeliveryArrived}
            onComplete={handleDeliveryCompleteFromList}
            onReportIssue={handleReportIssueFromList}
          />
        )
      case "rest":
        return <RestStopFinder />
      case "conditions":
        return <WeatherConditions />
      case "settings":
        return <SettingsView />
      case "dashboard":
      default:
        return (
          <>
            <Header onWeatherClick={handleWeatherClick} />
            <main className="py-4 space-y-4">
              <RouteOverview onStopSelect={handleDeliverySelect} />
              <TachographWidget onFindRestStop={handleFindRestStop} />

              {upcomingBorder && (
                <div className="px-4">
                  <BorderCrossingAlert
                    crossing={upcomingBorder}
                    distanceAway={upcomingBorder.distanceFromCurrent}
                    onPrepareDocuments={() => setSelectedBorder(upcomingBorder)}
                  />
                </div>
              )}

              <AlertsSection onAlertClick={handleAlertClick} />
            </main>
          </>
        )
    }
  }, [
    activeTab,
    handleStopSelect,
    handleWeatherClick,
    handleDeliverySelect,
    handleFindRestStop,
    upcomingBorder,
    handleAlertClick,
    handleDeliveryStart,
    handleDeliveryArrived,
    handleDeliveryCompleteFromList,
    handleReportIssueFromList,
  ])

  return (
    <AppWrapper>
    <div className="min-h-screen bg-background pb-20">
        <Suspense fallback={<LoadingSkeleton />}>
      {renderContent()}
        </Suspense>

      <QuickActions activeTab={activeTab} onTabChange={handleTabChange} />

      {/* Dev Controls - only in development */}
      <DevControls />

        <Suspense fallback={null}>
      {selectedDelivery && !showConfirmationModal && !showIssueModal && (
        <DeliveryDetailModal
          delivery={selectedDelivery}
          onClose={() => setSelectedDelivery(null)}
          onStatusUpdate={handleDeliveryStatusUpdate}
          onOpenConfirmation={() => handleOpenConfirmation(false)}
          onOpenIssueReport={handleOpenIssueModal}
        />
      )}

      {selectedDelivery && showConfirmationModal && (
        <DeliveryConfirmationModal
          delivery={selectedDelivery}
          documentsReady={documentsReady}
          onClose={() => {
            setShowConfirmationModal(false)
          }}
          onConfirm={handleConfirmationComplete}
        />
      )}

      {selectedDelivery && showIssueModal && (
        <IssueReportModal
          delivery={selectedDelivery}
          onClose={() => {
            setShowIssueModal(false)
          }}
          onSubmit={handleIssueReportComplete}
        />
      )}
        </Suspense>

      {selectedBorder && (
        <BorderDetailView 
          crossing={selectedBorder} 
          onClose={() => setSelectedBorder(null)} 
        />
      )}
    </div>
    </AppWrapper>
  )
}
