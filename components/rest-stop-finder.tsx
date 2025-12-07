"use client"

import { useCallback, useMemo, useState, useEffect, useRef } from "react"
import { Star, MapPin, Clock, Navigation, Bookmark, Coffee, Search, X, Phone, Info, AlertTriangle, WifiOff } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useRestStopStore } from "@/stores/restStopStore"
import { useRouteStore } from "@/stores/routeStore"
import { useSettingsStore } from "@/stores/settingsStore"
import { useTachographStore } from "@/stores/tachographStore"
import { useOfflineStore } from "@/stores/offlineStore"
import { cn, formatDistance, getRelativeTime, triggerHapticFeedback, calculateDistance } from "@/lib/utils"
import type { Amenity, RestStop, Coordinates } from "@/types"

interface RestStopFinderProps {
  restStops?: RestStop[]
}

// Amenity icons mapping
const amenityIcons: Record<string, string> = {
  truck_parking: "🅿️",
  hot_meals: "🍽️",
  showers: "🚿",
  wifi: "📶",
  fuel: "⛽",
  sleeping: "🛏️",
  electric_hookup: "🔌",
  fika_quality: "☕",
}

const filterOptions = [
  { id: "truck_parking" as Amenity, label: "Truck Parking", icon: "🅿️" },
  { id: "hot_meals" as Amenity, label: "Hot Meals", icon: "🍽️" },
  { id: "showers" as Amenity, label: "Showers", icon: "🚿" },
  { id: "sleeping" as Amenity, label: "Sleeping", icon: "🛏️" },
  { id: "fika_quality" as Amenity, label: "Fika Quality", icon: "☕" },
  { id: "fuel" as Amenity, label: "Fuel Station", icon: "⛽" },
  { id: "electric_hookup" as Amenity, label: "Electric Hookup", icon: "🔌" },
  { id: "wifi" as Amenity, label: "WiFi", icon: "📶" },
]

// Sort options
type SortOption = 'distance' | 'rating' | 'availability'
const sortOptions: { id: SortOption; label: string }[] = [
  { id: 'distance', label: 'Nearest' },
  { id: 'rating', label: 'Top Rated' },
  { id: 'availability', label: 'Most Spots' },
]

// Toast notification component
function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000)
    return () => clearTimeout(timer)
  }, [onClose])

  return (
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-foreground text-background px-4 py-2 rounded-lg shadow-lg text-sm animate-in fade-in slide-in-from-bottom-4">
      {message}
    </div>
  )
}

export function RestStopFinder({ restStops: propRestStops }: RestStopFinderProps) {
  // Store state
  const allStops = useRestStopStore((state) => state.allStops)
  const activeFilters = useRestStopStore((state) => state.activeFilters)
  const savedStopIds = useRestStopStore((state) => state.savedStopIds)
  const searchQuery = useRestStopStore((state) => state.searchQuery)
  const sortBy = useRestStopStore((state) => state.sortBy)
  const getFilteredStops = useRestStopStore((state) => state.getFilteredStops)
  const getSavedStops = useRestStopStore((state) => state.getSavedStops)
  const toggleFilter = useRestStopStore((state) => state.toggleFilter)
  const saveStop = useRestStopStore((state) => state.saveStop)
  const unsaveStop = useRestStopStore((state) => state.unsaveStop)
  const clearFilters = useRestStopStore((state) => state.clearFilters)
  const setSearchQuery = useRestStopStore((state) => state.setSearchQuery)
  const setSortBy = useRestStopStore((state) => state.setSortBy)
  const setFilters = useRestStopStore((state) => state.setFilters)

  // Route store for current position
  const currentPosition = useRouteStore((state) => state.currentPosition)

  // Settings store for default filters
  const defaultRestFilters = useSettingsStore((state) => state.defaultRestFilters)

  // Tachograph store for compliance warnings
  const complianceStatus = useTachographStore((state) => state.complianceStatus)
  const drivingTimeRemaining = useTachographStore((state) => state.drivingTimeRemaining)

  // Offline store
  const isOnline = useOfflineStore((state) => state.isOnline)

  // Local state
  const [activeTab, setActiveTab] = useState<'all' | 'saved'>('all')
  const [localSearchQuery, setLocalSearchQuery] = useState(searchQuery)
  const [toast, setToast] = useState<string | null>(null)
  const [showFikaInfo, setShowFikaInfo] = useState(false)
  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null)

  // Use prop data or store data
  const restStops = propRestStops || allStops

  // Apply default filters on mount
  useEffect(() => {
    if (defaultRestFilters.length > 0 && activeFilters.length === 0) {
      setFilters(defaultRestFilters)
    }
  }, [defaultRestFilters, activeFilters.length, setFilters])

  // Debounced search
  useEffect(() => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current)
    }
    searchDebounceRef.current = setTimeout(() => {
      setSearchQuery(localSearchQuery)
    }, 300)

    return () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current)
      }
    }
  }, [localSearchQuery, setSearchQuery])

  // Handle filter toggle
  const handleToggleFilter = useCallback((filterId: Amenity) => {
    triggerHapticFeedback()
    toggleFilter(filterId)
  }, [toggleFilter])

  // Handle save toggle with toast
  const toggleSaved = useCallback((stopId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    triggerHapticFeedback()
    if (savedStopIds.includes(stopId)) {
      unsaveStop(stopId)
      setToast("Rest stop removed")
    } else {
      saveStop(stopId)
      setToast("Rest stop saved")
    }
  }, [savedStopIds, saveStop, unsaveStop])

  // Handle clear filters
  const handleClearFilters = useCallback(() => {
    triggerHapticFeedback()
    clearFilters()
    setLocalSearchQuery('')
  }, [clearFilters])

  // Handle search clear
  const handleClearSearch = useCallback(() => {
    setLocalSearchQuery('')
    setSearchQuery('')
  }, [setSearchQuery])

  // Handle sort change
  const handleSortChange = useCallback((newSort: SortOption) => {
    triggerHapticFeedback()
    setSortBy(newSort)
  }, [setSortBy])

  // Handle navigate to rest stop
  const handleNavigate = useCallback((stop: RestStop, e: React.MouseEvent) => {
    e.stopPropagation()
    triggerHapticFeedback()
    const [lon, lat] = stop.coordinates
    // Open in external maps app
    const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`
    window.open(url, '_blank')
  }, [])

  // Handle call
  const handleCall = useCallback((phone: string, e: React.MouseEvent) => {
    e.stopPropagation()
    triggerHapticFeedback()
    window.location.href = `tel:${phone}`
  }, [])

  // Calculate distance from current position
  const getDistanceFromCurrent = useCallback((stop: RestStop): number => {
    if (!currentPosition) return stop.distance
    return calculateDistance(currentPosition, stop.coordinates)
  }, [currentPosition])

  // Check if rest stop is currently open
  const getOpenStatus = useCallback((stop: RestStop): { isOpen: boolean; text: string } => {
    if (stop.hours.is24h) {
      return { isOpen: true, text: "Open 24h" }
    }

    const now = new Date()
    const currentTime = now.getHours() * 60 + now.getMinutes()
    
    const [openHour, openMin] = stop.hours.open.split(':').map(Number)
    const [closeHour, closeMin] = stop.hours.close.split(':').map(Number)
    
    const openTime = openHour * 60 + openMin
    const closeTime = closeHour * 60 + closeMin

    if (currentTime >= openTime && currentTime < closeTime) {
      return { isOpen: true, text: `Open until ${stop.hours.close}` }
    } else {
      return { isOpen: false, text: `Closed - Opens ${stop.hours.open}` }
    }
  }, [])

  // Calculate max reachable distance based on remaining driving time
  const maxReachableDistance = useMemo(() => {
    // Average speed 80 km/h
    return (drivingTimeRemaining / 60) * 80
  }, [drivingTimeRemaining])

  // Filter rest stops - use store method if no props, otherwise filter manually
  const filteredStops = useMemo(() => {
    let stops: RestStop[]
    
    if (activeTab === 'saved') {
      stops = getSavedStops()
    } else if (propRestStops) {
      // Manual filtering for prop data
      stops = propRestStops.filter((stop) => {
        // Apply search filter
        if (localSearchQuery.trim()) {
          const query = localSearchQuery.toLowerCase()
          if (!stop.name.toLowerCase().includes(query) && 
              !stop.city.toLowerCase().includes(query)) {
            return false
          }
        }
        
        if (activeFilters.length === 0) return true
        
        // Handle fika_quality filter specially
        if (activeFilters.includes("fika_quality" as Amenity) && !stop.fikaQuality) return false
        
        const amenityFilters = activeFilters.filter((f) => f !== "fika_quality")
        return amenityFilters.every((filter) => stop.amenities.includes(filter))
      })
    } else {
      stops = getFilteredStops()
    }

    // Add calculated distance from current position
    return stops.map(stop => ({
      ...stop,
      calculatedDistance: getDistanceFromCurrent(stop)
    }))
  }, [propRestStops, activeFilters, getFilteredStops, getSavedStops, activeTab, localSearchQuery, getDistanceFromCurrent])

  const getParkingStatusColor = (available: number) => {
    if (available > 5) return "text-success bg-success/10"
    if (available > 0) return "text-warning bg-warning/10"
    return "text-destructive bg-destructive/10"
  }

  const getParkingStatusText = (available: number) => {
    if (available > 5) return `${available} spots available`
    if (available > 0) return `${available} spots left`
    return "Full"
  }

  return (
    <div className="p-4 pb-24">
      {/* Toast notification */}
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}

      {/* Fika Info Modal */}
      {showFikaInfo && (
        <div 
          className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowFikaInfo(false)}
        >
          <div className="bg-card border border-border rounded-lg p-4 max-w-sm" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-2">
              <Coffee className="h-5 w-5 text-warning" />
              <h3 className="font-semibold">Fika Recommended</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              This stop meets Nordic fika standards: quality coffee, quiet seating area, truck-friendly parking, and clean facilities.
            </p>
            <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => setShowFikaInfo(false)}>
              Got it
            </Button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="mb-4">
        <h2 className="text-lg font-semibold">Rest Stops</h2>
        <p className="text-sm text-muted-foreground">Find truck-friendly rest areas along your route</p>
      </div>

      {/* Offline Data Warning */}
      {!isOnline && (
        <div className="mb-4 p-3 rounded-lg bg-warning/10 border border-warning/30 flex items-start gap-3">
          <WifiOff className="h-4 w-4 text-warning shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-warning">Showing cached data</p>
            <p className="text-xs text-muted-foreground">
              Parking availability may have changed. Data will refresh when online.
            </p>
          </div>
        </div>
      )}

      {/* Tachograph Warning Banner */}
      {(complianceStatus === 'amber' || complianceStatus === 'red') && (
        <div className={cn(
          "mb-4 p-3 rounded-lg border-l-4 flex items-start gap-3",
          complianceStatus === 'red' ? "bg-destructive/10 border-destructive" : "bg-warning/10 border-warning"
        )}>
          <AlertTriangle className={cn(
            "h-5 w-5 shrink-0 mt-0.5",
            complianceStatus === 'red' ? "text-destructive" : "text-warning"
          )} />
          <div>
            <p className="font-medium text-sm">
              {complianceStatus === 'red' ? 'Break required now!' : 'Break required soon'}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Find a rest stop within {Math.round(maxReachableDistance)} km
            </p>
          </div>
        </div>
      )}

      {/* Search Input */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search by name or city..."
          value={localSearchQuery}
          onChange={(e) => setLocalSearchQuery(e.target.value)}
          className="w-full pl-10 pr-10 py-2 bg-muted rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary"
        />
        {localSearchQuery && (
          <button
            onClick={handleClearSearch}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1 mb-4 p-1 bg-muted rounded-lg">
        <button
          onClick={() => setActiveTab('all')}
          className={cn(
            "flex-1 py-2 text-sm font-medium rounded-md transition-colors",
            activeTab === 'all' ? "bg-background shadow-sm" : "text-muted-foreground"
          )}
        >
          All Stops
        </button>
        <button
          onClick={() => setActiveTab('saved')}
          className={cn(
            "flex-1 py-2 text-sm font-medium rounded-md transition-colors",
            activeTab === 'saved' ? "bg-background shadow-sm" : "text-muted-foreground"
          )}
        >
          Saved ({savedStopIds.length})
        </button>
      </div>

      {/* Filter Bar */}
      <div className="mb-4 -mx-4 px-4 overflow-x-auto">
        <div className="flex gap-2 pb-2">
          {filterOptions.map((filter) => (
            <Button
              key={filter.id}
              variant="outline"
              size="sm"
              onClick={() => handleToggleFilter(filter.id)}
              onContextMenu={(e) => {
                if (filter.id === 'fika_quality') {
                  e.preventDefault()
                  setShowFikaInfo(true)
                }
              }}
              className={cn(
                "shrink-0 touch-target rounded-full bg-transparent",
                activeFilters.includes(filter.id) && "bg-secondary/20 border-secondary text-secondary",
              )}
              aria-pressed={activeFilters.includes(filter.id)}
              title={filter.id === 'fika_quality' ? 'Long press for info' : undefined}
            >
              <span className="mr-1.5">{filter.icon}</span>
              {filter.label}
              {filter.id === 'fika_quality' && (
                <Info className="h-3 w-3 ml-1 opacity-50" />
              )}
            </Button>
          ))}
        </div>
      </div>

      {/* Clear Filters and Sort Row */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <p className="text-xs text-muted-foreground">
            {filteredStops.length} rest stop{filteredStops.length !== 1 ? "s" : ""} found
          </p>
          {(activeFilters.length > 0 || localSearchQuery) && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleClearFilters}
              className="h-6 px-2 text-xs text-destructive hover:text-destructive"
            >
              Clear all
            </Button>
          )}
        </div>

        {/* Sort Options */}
        <div className="flex items-center gap-1">
          {sortOptions.map((option) => (
            <button
              key={option.id}
              onClick={() => handleSortChange(option.id)}
              className={cn(
                "px-2 py-1 text-xs rounded-md transition-colors",
                sortBy === option.id 
                  ? "bg-secondary text-secondary-foreground" 
                  : "text-muted-foreground hover:bg-muted"
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Rest Stop List */}
      <div className="space-y-3">
        {filteredStops.map((stop) => {
          const openStatus = getOpenStatus(stop)
          const distance = 'calculatedDistance' in stop ? (stop as RestStop & { calculatedDistance: number }).calculatedDistance : stop.distance
          const isReachable = distance <= maxReachableDistance

          return (
            <Card key={stop.restStopId} className="border-border">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-medium truncate">{stop.name}</h3>
                      {stop.fikaQuality && (
                        <Badge
                          variant="outline"
                          className="shrink-0 bg-warning/10 text-warning border-warning/30 cursor-pointer"
                          aria-label="Fika Recommended"
                          onClick={() => setShowFikaInfo(true)}
                        >
                          <Coffee className="h-3 w-3 mr-1" />
                          Fika
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                      <MapPin className="h-3 w-3" />
                      <span>{stop.city}, {stop.country}</span>
                      <span className="tabular-nums">• {formatDistance(distance)} away</span>
                    </div>
                  </div>

                  {/* Rating */}
                  <div className="flex items-center gap-1 shrink-0">
                    <Star className="h-4 w-4 fill-warning text-warning" />
                    <span className="font-medium tabular-nums">{stop.rating.toFixed(1)}</span>
                    <span className="text-xs text-muted-foreground">({stop.reviewCount})</span>
                  </div>
                </div>

                {/* Amenities */}
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {stop.amenities.slice(0, 5).map((amenity) => (
                    <span
                      key={amenity}
                      className="h-7 w-7 rounded-md bg-muted flex items-center justify-center text-sm"
                      title={amenity.replace("_", " ")}
                      role="img"
                      aria-label={amenity.replace("_", " ")}
                    >
                      {amenityIcons[amenity] || "?"}
                    </span>
                  ))}
                  {stop.amenities.length > 5 && (
                    <span className="h-7 px-2 rounded-md bg-muted flex items-center justify-center text-xs text-muted-foreground">
                      +{stop.amenities.length - 5} more
                    </span>
                  )}
                </div>

                {/* Parking Status & Hours */}
                <div className="flex items-center justify-between p-2 bg-muted/50 rounded-lg mb-3">
                  <div className="flex items-center gap-2">
                    <Badge 
                      variant="outline" 
                      className={cn("text-xs font-medium", getParkingStatusColor(stop.parkingStatus.available))}
                    >
                      🅿️ {getParkingStatusText(stop.parkingStatus.available)}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      Updated {getRelativeTime(stop.parkingStatus.lastUpdated)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-sm">
                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className={cn(openStatus.isOpen ? "text-success" : "text-destructive")}>
                      {openStatus.text}
                    </span>
                  </div>
                </div>

                {/* Reachability Warning */}
                {(complianceStatus === 'amber' || complianceStatus === 'red') && !isReachable && (
                  <div className="p-2 mb-3 bg-destructive/10 rounded-lg text-xs text-destructive flex items-center gap-2">
                    <AlertTriangle className="h-3 w-3" />
                    Beyond reachable distance with current driving time
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-2">
                  <Button 
                    variant="default" 
                    className="flex-1 touch-target"
                    onClick={(e) => handleNavigate(stop, e)}
                  >
                    <Navigation className="h-4 w-4 mr-2" />
                    Navigate
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={(e) => toggleSaved(stop.restStopId, e)}
                    className={cn(
                      "touch-target bg-transparent",
                      savedStopIds.includes(stop.restStopId) && "text-secondary border-secondary",
                    )}
                    aria-label={savedStopIds.includes(stop.restStopId) ? "Remove from saved" : "Save rest stop"}
                    aria-pressed={savedStopIds.includes(stop.restStopId)}
                  >
                    <Bookmark className={cn("h-4 w-4", savedStopIds.includes(stop.restStopId) && "fill-current")} />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        })}

        {/* Empty States */}
        {filteredStops.length === 0 && activeTab === 'saved' && (
          <div className="text-center py-8">
            <Bookmark className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
            <p className="text-muted-foreground">No saved rest stops yet</p>
            <p className="text-sm text-muted-foreground mt-1">Tap the bookmark icon to save your favorite stops</p>
          </div>
        )}

        {filteredStops.length === 0 && activeTab === 'all' && (
          <div className="text-center py-8">
            <p className="text-muted-foreground">No rest stops match your filters</p>
            <Button variant="link" onClick={handleClearFilters} className="mt-2">
              Clear all filters
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
