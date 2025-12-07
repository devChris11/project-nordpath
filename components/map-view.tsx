"use client"

import { useState, useCallback, useMemo, useRef, useEffect, lazy, Suspense } from "react"
import { Layers, Navigation2, ZoomIn, ZoomOut, Locate, ChevronUp, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useRouteStore } from "@/stores/routeStore"
import { useDeliveryStore } from "@/stores/deliveryStore"
import { useBorderStore } from "@/stores/borderStore"
import { useRestStopStore } from "@/stores/restStopStore"
import { useWeatherStore } from "@/stores/weatherStore"
import { useUIStore } from "@/stores/uiStore"
import { useSettingsStore } from "@/stores/settingsStore"
import { useMap } from "@/hooks"
import { cn, formatDistance, countryFlags, weatherIcons, triggerHapticFeedback } from "@/lib/utils"
import {
  injectPopupStyles,
  createDeliveryPopupContent,
  createBorderPopupContent,
  createRestStopPopupContent,
  calculateDistanceFromCoordinates,
} from "@/lib/map-utils"
import { MapSearchModal, type SearchResult } from "./map-search-modal"
import { MapBottomSheet } from "./map-bottom-sheet"
import type { Coordinates, DeliveryStop, BorderCrossing } from "@/types"

interface MapViewProps {
  onStopSelect?: (stopId: string) => void
  onDeliveryDetails?: (delivery: DeliveryStop) => void
  onBorderDetails?: (border: BorderCrossing) => void
}

type LayerType = "weather" | "traffic" | "rest" | "borders"

export function MapView({ onStopSelect, onDeliveryDetails, onBorderDetails }: MapViewProps) {
  // Refs
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const markersInitialized = useRef(false)
  const [mapContainer, setMapContainer] = useState<HTMLDivElement | null>(null)
  
  // Callback ref to capture the container element
  const containerRefCallback = useCallback((node: HTMLDivElement | null) => {
    if (node) {
      mapContainerRef.current = node
      setMapContainer(node)
    }
  }, [])

  // Store state
  const currentRoute = useRouteStore((state) => state.currentRoute)
  const currentPosition = useRouteStore((state) => state.currentPosition)
  const routeCoordinates = useRouteStore((state) => state.routeCoordinates)
  
  const deliveries = useDeliveryStore((state) => state.deliveries)
  
  const upcomingCrossings = useBorderStore((state) => state.upcomingCrossings)
  const getChecklistProgress = useBorderStore((state) => state.getChecklistProgress)
  const setActiveCrossing = useBorderStore((state) => state.setActiveCrossing)
  
  const allRestStops = useRestStopStore((state) => state.allStops)
  const savedStopIds = useRestStopStore((state) => state.savedStopIds)
  const saveStop = useRestStopStore((state) => state.saveStop)
  const unsaveStop = useRestStopStore((state) => state.unsaveStop)
  
  const roadAlerts = useWeatherStore((state) => state.roadAlerts)
  
  const isMapLayerVisible = useUIStore((state) => state.isMapLayerVisible)
  const bottomSheetState = useUIStore((state) => state.bottomSheetState)
  const setBottomSheet = useUIStore((state) => state.setBottomSheet)
  const toggleMapLayer = useUIStore((state) => state.toggleMapLayer)
  const selectedStopId = useUIStore((state) => state.selectedStopId)
  const setSelectedStop = useUIStore((state) => state.setSelectedStop)
  const isSearchOpen = useUIStore((state) => state.isSearchOpen)
  const setSearchOpen = useUIStore((state) => state.setSearchOpen)
  const followCurrentPosition = useUIStore((state) => state.followCurrentPosition)
  const setFollowCurrentPosition = useUIStore((state) => state.setFollowCurrentPosition)
  
  const theme = useSettingsStore((state) => state.theme)

  // Local state
  const [zoom, setZoom] = useState(7)
  const [isMapLoaded, setIsMapLoaded] = useState(false)

  // Dynamically load Mapbox CSS
  useEffect(() => {
    const cssId = "mapbox-gl-css"
    if (!document.getElementById(cssId)) {
      const link = document.createElement("link")
      link.id = cssId
      link.rel = "stylesheet"
      link.href = "https://api.mapbox.com/mapbox-gl-js/v3.17.0/mapbox-gl.css"
      document.head.appendChild(link)
    }
  }, [])

  // Determine effective theme
  const effectiveTheme = useMemo(() => {
    if (theme === "auto") {
      if (typeof window !== "undefined") {
        return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
      }
      return "dark"
    }
    return theme
  }, [theme])

  // Initialize map
  const {
    isMapReady,
    isStyleLoaded,
    addRouteLine,
    createDeliveryMarkerElement,
    createBorderMarkerElement,
    createRestStopMarkerElement,
    createTruckMarkerElement,
    setMarker,
    removeMarker,
    updateMarkerPosition,
    showPopup,
    hidePopup,
    flyTo,
    fitBounds,
    zoomIn: mapZoomIn,
    zoomOut: mapZoomOut,
    setMarkersVisibility,
    getZoom,
  } = useMap({
    container: mapContainer,
    theme: effectiveTheme,
    initialCenter: currentPosition || routeCoordinates[0] || [18.0686, 59.3293],
    initialZoom: zoom,
    onMapLoad: () => {
      setIsMapLoaded(true)
      injectPopupStyles()
    },
  })

  // Convert isMapLayerVisible to Set format for compatibility with existing UI
  const activeLayers = useMemo(() => {
    const layers = new Set<LayerType>()
    if (isMapLayerVisible.weather) layers.add("weather")
    if (isMapLayerVisible.traffic) layers.add("traffic")
    if (isMapLayerVisible.restStops) layers.add("rest")
    if (isMapLayerVisible.borders) layers.add("borders")
    return layers
  }, [isMapLayerVisible])

  // Handle layer toggle
  const toggleLayer = useCallback((layer: LayerType) => {
    triggerHapticFeedback()
    const layerMap: Record<LayerType, keyof typeof isMapLayerVisible> = {
      weather: "weather",
      traffic: "traffic",
      rest: "restStops",
      borders: "borders",
    }
    toggleMapLayer(layerMap[layer])
  }, [toggleMapLayer])

  // Add route line when coordinates change
  useEffect(() => {
    if (!isStyleLoaded || routeCoordinates.length < 2) return
    addRouteLine(routeCoordinates, roadAlerts)
  }, [isStyleLoaded, routeCoordinates, roadAlerts, addRouteLine])

  // Add delivery markers
  useEffect(() => {
    if (!isMapReady || !isStyleLoaded) return

    deliveries.forEach((delivery) => {
      const markerId = `delivery-${delivery.stopId}`
      const element = createDeliveryMarkerElement(delivery.sequence, delivery.status)
      
      setMarker(markerId, delivery.coordinates, element, () => {
        triggerHapticFeedback()
        hidePopup()
        
        const distanceFromCurrent = currentPosition
          ? calculateDistanceFromCoordinates(currentPosition, delivery.coordinates)
          : 0

        const popupContent = createDeliveryPopupContent(
          delivery,
          distanceFromCurrent,
          () => {
            hidePopup()
            onDeliveryDetails?.(delivery)
          },
          () => {
            hidePopup()
            // Open external navigation
            window.open(
              `https://www.google.com/maps/dir/?api=1&destination=${delivery.coordinates[1]},${delivery.coordinates[0]}`,
              "_blank"
            )
          }
        )

        showPopup(delivery.coordinates, popupContent)
      })
    })

    return () => {
      deliveries.forEach((delivery) => {
        removeMarker(`delivery-${delivery.stopId}`)
      })
    }
  }, [
    isMapReady,
    isStyleLoaded,
    deliveries,
    currentPosition,
    createDeliveryMarkerElement,
    setMarker,
    removeMarker,
    showPopup,
    hidePopup,
    onDeliveryDetails,
  ])

  // Add border crossing markers
  useEffect(() => {
    if (!isMapReady || !isStyleLoaded) return

    upcomingCrossings.forEach((crossing) => {
      const markerId = `border-${crossing.crossingId}`
      const element = createBorderMarkerElement(crossing.fromCountry, crossing.toCountry)
      
      // Check if within 50km for highlighting
      const distanceFromCurrent = currentPosition
        ? calculateDistanceFromCoordinates(currentPosition, crossing.coordinates)
        : crossing.distanceFromCurrent

      if (distanceFromCurrent < 50) {
        element.style.borderColor = "#2DD4BF"
        element.style.boxShadow = "0 0 12px rgba(45, 212, 191, 0.4)"
        setActiveCrossing(crossing.crossingId)
      }

      setMarker(markerId, crossing.coordinates, element, () => {
        triggerHapticFeedback()
        hidePopup()
        
        const progress = getChecklistProgress(crossing.crossingId)

        const popupContent = createBorderPopupContent(
          crossing,
          progress,
          () => {
            hidePopup()
            onBorderDetails?.(crossing)
          }
        )

        showPopup(crossing.coordinates, popupContent)
      })
    })

    // Update visibility based on layer toggle
    setMarkersVisibility("border", isMapLayerVisible.borders)

    return () => {
      upcomingCrossings.forEach((crossing) => {
        removeMarker(`border-${crossing.crossingId}`)
      })
    }
  }, [
    isMapReady,
    isStyleLoaded,
    upcomingCrossings,
    currentPosition,
    isMapLayerVisible.borders,
    createBorderMarkerElement,
    setMarker,
    removeMarker,
    showPopup,
    hidePopup,
    setMarkersVisibility,
    getChecklistProgress,
    setActiveCrossing,
    onBorderDetails,
  ])

  // Add rest stop markers
  useEffect(() => {
    if (!isMapReady || !isStyleLoaded) return

    allRestStops.forEach((restStop) => {
      const markerId = `restStop-${restStop.restStopId}`
      const element = createRestStopMarkerElement()
      const isSaved = savedStopIds.includes(restStop.restStopId)
      
      setMarker(markerId, restStop.coordinates, element, () => {
        triggerHapticFeedback()
        hidePopup()
        
        const distanceFromCurrent = currentPosition
          ? calculateDistanceFromCoordinates(currentPosition, restStop.coordinates)
          : restStop.distance

        const popupContent = createRestStopPopupContent(
          restStop,
          distanceFromCurrent,
          () => {
            hidePopup()
            // Open external navigation
            window.open(
              `https://www.google.com/maps/dir/?api=1&destination=${restStop.coordinates[1]},${restStop.coordinates[0]}`,
              "_blank"
            )
          },
          () => {
            if (isSaved) {
              unsaveStop(restStop.restStopId)
            } else {
              saveStop(restStop.restStopId)
            }
          },
          isSaved
        )

        showPopup(restStop.coordinates, popupContent)
      })
    })

    // Update visibility based on layer toggle
    setMarkersVisibility("restStop", isMapLayerVisible.restStops)

    return () => {
      allRestStops.forEach((restStop) => {
        removeMarker(`restStop-${restStop.restStopId}`)
      })
    }
  }, [
    isMapReady,
    isStyleLoaded,
    allRestStops,
    savedStopIds,
    currentPosition,
    isMapLayerVisible.restStops,
    createRestStopMarkerElement,
    setMarker,
    removeMarker,
    showPopup,
    hidePopup,
    setMarkersVisibility,
    saveStop,
    unsaveStop,
  ])

  // Add/update current position marker
  useEffect(() => {
    if (!isMapReady || !isStyleLoaded || !currentPosition) return

    const markerId = "currentPosition"
    const existingElement = document.querySelector(".truck-marker")
    
    if (existingElement) {
      updateMarkerPosition(markerId, currentPosition, true)
    } else {
      const element = createTruckMarkerElement()
      setMarker(markerId, currentPosition, element)
    }

    // Follow current position if enabled
    if (followCurrentPosition) {
      flyTo(currentPosition, undefined, { duration: 500 })
    }

    return () => {
      // Don't remove truck marker on cleanup, just update
    }
  }, [
    isMapReady,
    isStyleLoaded,
    currentPosition,
    followCurrentPosition,
    createTruckMarkerElement,
    setMarker,
    updateMarkerPosition,
    flyTo,
  ])

  // Handle zoom controls
  const handleZoomIn = useCallback(() => {
    triggerHapticFeedback()
    mapZoomIn()
    setZoom((prev) => Math.min(prev + 1, 18))
  }, [mapZoomIn])

  const handleZoomOut = useCallback(() => {
    triggerHapticFeedback()
    mapZoomOut()
    setZoom((prev) => Math.max(prev - 1, 3))
  }, [mapZoomOut])

  // Handle re-center button
  const handleRecenter = useCallback(() => {
    triggerHapticFeedback()
    if (routeCoordinates.length > 0) {
      const coordsToFit = currentPosition
        ? [...routeCoordinates, currentPosition]
        : routeCoordinates
      fitBounds(coordsToFit, 60)
    }
  }, [routeCoordinates, currentPosition, fitBounds])

  // Handle current location button
  const handleCurrentLocation = useCallback(() => {
    triggerHapticFeedback()
    if (currentPosition) {
      flyTo(currentPosition, 14)
      setFollowCurrentPosition(true)
    }
  }, [currentPosition, flyTo, setFollowCurrentPosition])

  // Handle search
  const handleSearchOpen = useCallback(() => {
    triggerHapticFeedback()
    setSearchOpen(true)
  }, [setSearchOpen])

  const handleSearchClose = useCallback(() => {
    setSearchOpen(false)
  }, [setSearchOpen])

  const handleSearchResultSelect = useCallback((result: SearchResult) => {
    flyTo(result.coordinates, 14)
    hidePopup()
    
    // If it's a delivery or rest stop, select it
    if (result.type === "delivery" && result.data) {
      setSelectedStop(result.id.replace("delivery-", ""), "delivery")
    } else if (result.type === "restStop" && result.data) {
      setSelectedStop(result.id.replace("restStop-", ""), "restStop")
    }
  }, [flyTo, hidePopup, setSelectedStop])

  // Handle stop select from bottom sheet
  const handleStopSelect = useCallback((stopId: string | null, type: "delivery" | "border" | "restStop") => {
    setSelectedStop(stopId, type)
    
    if (stopId) {
      onStopSelect?.(stopId)
      
      // Fly to stop location
      let coordinates: Coordinates | null = null
      if (type === "delivery") {
        const delivery = deliveries.find((d) => d.stopId === stopId)
        if (delivery) coordinates = delivery.coordinates
      } else if (type === "border") {
        const border = upcomingCrossings.find((b) => b.crossingId === stopId)
        if (border) coordinates = border.coordinates
      } else if (type === "restStop") {
        const restStop = allRestStops.find((r) => r.restStopId === stopId)
        if (restStop) coordinates = restStop.coordinates
      }
      
      if (coordinates) {
        flyTo(coordinates, 12)
      }
    }
  }, [setSelectedStop, onStopSelect, deliveries, upcomingCrossings, allRestStops, flyTo])

  // Handle navigate to stop
  const handleNavigateToStop = useCallback((coordinates: Coordinates) => {
    window.open(
      `https://www.google.com/maps/dir/?api=1&destination=${coordinates[1]},${coordinates[0]}`,
      "_blank"
    )
  }, [])

  return (
    <div className="relative w-full h-full min-h-screen bg-background">
      {/* Map Container */}
      <div
        ref={containerRefCallback}
        className="absolute inset-0 z-0 w-full h-full"
      />

      {/* Loading state */}
      {!isMapLoaded && (
        <div className="absolute inset-0 z-[5] flex items-center justify-center bg-[#1a2332]">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 border-2 border-secondary border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-muted-foreground">Loading map...</p>
          </div>
        </div>
      )}

      {/* Weather alerts overlay indicator */}
      {activeLayers.has("weather") && roadAlerts.length > 0 && (
        <div className="absolute top-20 left-4 right-4 z-10">
          <div className="bg-warning/20 backdrop-blur-sm border border-warning/40 rounded-lg px-3 py-2 text-sm">
            <span className="mr-2">{weatherIcons[roadAlerts[0].type] || "⚠️"}</span>
            <span className="text-warning">{roadAlerts[0].title}</span>
          </div>
        </div>
      )}

      {/* Top Search/Filter Pill */}
      <div className="absolute top-4 left-4 right-4 z-10">
        <div className="bg-card/90 backdrop-blur-sm border border-border rounded-full px-4 py-2 flex items-center justify-between">
          <button
            onClick={handleSearchOpen}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <Search className="h-4 w-4" />
            <span>Search route...</span>
          </button>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className={cn("h-7 px-2 rounded-full", activeLayers.has("weather") && "bg-secondary/20 text-secondary")}
              onClick={() => toggleLayer("weather")}
              aria-pressed={activeLayers.has("weather")}
              aria-label="Toggle weather layer"
            >
              Weather
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={cn("h-7 px-2 rounded-full", activeLayers.has("traffic") && "bg-secondary/20 text-secondary")}
              onClick={() => toggleLayer("traffic")}
              aria-pressed={activeLayers.has("traffic")}
              aria-label="Toggle traffic layer"
            >
              Traffic
            </Button>
          </div>
        </div>
      </div>

      {/* Right side controls */}
      <div className="absolute right-4 top-1/2 -translate-y-1/2 flex flex-col gap-2 z-10">
        <Button
          variant="outline"
          size="icon"
          className="h-10 w-10 bg-card/90 backdrop-blur-sm"
          onClick={handleZoomIn}
          aria-label="Zoom in"
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-10 w-10 bg-card/90 backdrop-blur-sm"
          onClick={handleZoomOut}
          aria-label="Zoom out"
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-10 w-10 bg-card/90 backdrop-blur-sm mt-2"
          onClick={handleRecenter}
          aria-label="Center on route"
        >
          <Navigation2 className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className={cn(
            "h-10 w-10 bg-card/90 backdrop-blur-sm",
            followCurrentPosition && "border-secondary text-secondary"
          )}
          onClick={handleCurrentLocation}
          aria-label="Current location"
        >
          <Locate className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className={cn(
            "h-10 w-10 bg-card/90 backdrop-blur-sm",
            activeLayers.size > 2 && "border-secondary"
          )}
          onClick={() => {
            // Toggle rest stops and borders layers together
            toggleLayer("rest")
            toggleLayer("borders")
          }}
          aria-label="Layer options"
        >
          <Layers className="h-4 w-4" />
        </Button>
      </div>

      {/* Bottom Sheet */}
      <MapBottomSheet
        state={bottomSheetState}
        onStateChange={setBottomSheet}
        selectedStopId={selectedStopId}
        onStopSelect={handleStopSelect}
        onViewDeliveryDetails={onDeliveryDetails}
        onViewBorderDetails={onBorderDetails}
        onNavigateToStop={handleNavigateToStop}
      />

      {/* Search Modal */}
      <MapSearchModal
        isOpen={isSearchOpen}
        onClose={handleSearchClose}
        onResultSelect={handleSearchResultSelect}
      />
    </div>
  )
}
