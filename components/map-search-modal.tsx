"use client"

import { useState, useCallback, useMemo, useEffect, useRef } from "react"
import { Search, X, MapPin, Coffee, Truck, Clock, Building2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useDeliveryStore } from "@/stores/deliveryStore"
import { useRestStopStore } from "@/stores/restStopStore"
import { cn, countryFlags, formatDistance } from "@/lib/utils"
import type { Coordinates, DeliveryStop, RestStop } from "@/types"

interface SearchResult {
  id: string
  type: "address" | "delivery" | "restStop"
  title: string
  subtitle: string
  coordinates: Coordinates
  icon: typeof MapPin
  data?: DeliveryStop | RestStop
}

interface MapSearchModalProps {
  isOpen: boolean
  onClose: () => void
  onResultSelect: (result: SearchResult) => void
}

// Local storage key for recent searches
const RECENT_SEARCHES_KEY = "nordpath-recent-searches"
const MAX_RECENT_SEARCHES = 10

export function MapSearchModal({ isOpen, onClose, onResultSelect }: MapSearchModalProps) {
  const [query, setQuery] = useState("")
  const [isSearching, setIsSearching] = useState(false)
  const [addressResults, setAddressResults] = useState<SearchResult[]>([])
  const [recentSearches, setRecentSearches] = useState<SearchResult[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  // Store data
  const deliveries = useDeliveryStore((state) => state.deliveries)
  const allStops = useRestStopStore((state) => state.allStops)

  // Load recent searches from localStorage
  useEffect(() => {
    if (typeof window === "undefined") return
    const stored = localStorage.getItem(RECENT_SEARCHES_KEY)
    if (stored) {
      try {
        setRecentSearches(JSON.parse(stored))
      } catch {
        // Ignore parse errors
      }
    }
  }, [])

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [isOpen])

  // Save recent search
  const saveRecentSearch = useCallback((result: SearchResult) => {
    const updated = [
      result,
      ...recentSearches.filter((r) => r.id !== result.id),
    ].slice(0, MAX_RECENT_SEARCHES)
    setRecentSearches(updated)
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated))
  }, [recentSearches])

  // Search for addresses using Mapbox Geocoding API
  const searchAddresses = useCallback(async (searchQuery: string) => {
    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
    if (!token || searchQuery.length < 3) {
      setAddressResults([])
      return
    }

    setIsSearching(true)
    try {
      // Limit to Nordic region
      const bbox = "4,54,32,72" // Nordic region bounds
      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
          searchQuery
        )}.json?access_token=${token}&bbox=${bbox}&limit=5&types=address,place,poi`
      )
      
      if (!response.ok) throw new Error("Geocoding failed")
      
      const data = await response.json()
      
      const results: SearchResult[] = data.features.map((feature: {
        id: string
        place_name: string
        text: string
        center: [number, number]
      }) => ({
        id: `address-${feature.id}`,
        type: "address" as const,
        title: feature.text,
        subtitle: feature.place_name,
        coordinates: feature.center as Coordinates,
        icon: MapPin,
      }))
      
      setAddressResults(results)
    } catch (error) {
      console.error("Geocoding error:", error)
      setAddressResults([])
    } finally {
      setIsSearching(false)
    }
  }, [])

  // Filter local data based on query
  const filteredDeliveries = useMemo(() => {
    if (!query.trim()) return []
    const q = query.toLowerCase()
    return deliveries
      .filter(
        (d) =>
          d.company.toLowerCase().includes(q) ||
          d.city.toLowerCase().includes(q) ||
          d.address.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((d): SearchResult => ({
        id: `delivery-${d.stopId}`,
        type: "delivery",
        title: d.company,
        subtitle: `${countryFlags[d.country]} ${d.city}`,
        coordinates: d.coordinates,
        icon: Truck,
        data: d,
      }))
  }, [query, deliveries])

  const filteredRestStops = useMemo(() => {
    if (!query.trim()) return []
    const q = query.toLowerCase()
    return allStops
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.city.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((s): SearchResult => ({
        id: `restStop-${s.restStopId}`,
        type: "restStop",
        title: s.name,
        subtitle: `${countryFlags[s.country]} ${s.city} • ${formatDistance(s.distance)}`,
        coordinates: s.coordinates,
        icon: Coffee,
        data: s,
      }))
  }, [query, allStops])

  // Debounce address search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (query.trim().length >= 3) {
        searchAddresses(query)
      } else {
        setAddressResults([])
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [query, searchAddresses])

  // Handle result selection
  const handleSelect = useCallback((result: SearchResult) => {
    saveRecentSearch(result)
    onResultSelect(result)
    onClose()
    setQuery("")
  }, [saveRecentSearch, onResultSelect, onClose])

  // Clear recent searches
  const clearRecentSearches = useCallback(() => {
    setRecentSearches([])
    localStorage.removeItem(RECENT_SEARCHES_KEY)
  }, [])

  if (!isOpen) return null

  const hasResults = addressResults.length > 0 || filteredDeliveries.length > 0 || filteredRestStops.length > 0
  const showRecent = !query.trim() && recentSearches.length > 0

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-4 duration-200">
        {/* Search Input */}
        <div className="flex items-center gap-3 p-4 border-b border-border">
          <Search className="h-5 w-5 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search addresses, stops, or rest areas..."
            className="flex-1 bg-transparent border-none outline-none text-sm placeholder:text-muted-foreground"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="p-1 rounded-full hover:bg-muted"
            >
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-muted-foreground"
          >
            Cancel
          </Button>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto">
          {/* Loading indicator */}
          {isSearching && (
            <div className="p-4 text-center text-sm text-muted-foreground">
              Searching...
            </div>
          )}

          {/* Recent Searches */}
          {showRecent && (
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Recent Searches
                </h3>
                <button
                  onClick={clearRecentSearches}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  Clear
                </button>
              </div>
              <div className="space-y-1">
                {recentSearches.map((result) => (
                  <SearchResultItem
                    key={result.id}
                    result={result}
                    icon={Clock}
                    onClick={() => handleSelect(result)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Address Results */}
          {addressResults.length > 0 && (
            <div className="p-4 border-b border-border">
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
                Addresses
              </h3>
              <div className="space-y-1">
                {addressResults.map((result) => (
                  <SearchResultItem
                    key={result.id}
                    result={result}
                    onClick={() => handleSelect(result)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Delivery Results */}
          {filteredDeliveries.length > 0 && (
            <div className="p-4 border-b border-border">
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
                Deliveries
              </h3>
              <div className="space-y-1">
                {filteredDeliveries.map((result) => (
                  <SearchResultItem
                    key={result.id}
                    result={result}
                    onClick={() => handleSelect(result)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Rest Stop Results */}
          {filteredRestStops.length > 0 && (
            <div className="p-4">
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
                Rest Stops
              </h3>
              <div className="space-y-1">
                {filteredRestStops.map((result) => (
                  <SearchResultItem
                    key={result.id}
                    result={result}
                    onClick={() => handleSelect(result)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* No results */}
          {query.trim() && !isSearching && !hasResults && (
            <div className="p-8 text-center">
              <Building2 className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">
                No results found for &ldquo;{query}&rdquo;
              </p>
              <p className="text-xs text-muted-foreground/60 mt-1">
                Try searching for an address, company, or rest stop name
              </p>
            </div>
          )}

          {/* Empty state */}
          {!query.trim() && !showRecent && (
            <div className="p-8 text-center">
              <Search className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">
                Search for a location
              </p>
              <p className="text-xs text-muted-foreground/60 mt-1">
                Find addresses, delivery stops, or rest areas
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// Search result item component
function SearchResultItem({
  result,
  icon: IconOverride,
  onClick,
}: {
  result: SearchResult
  icon?: typeof MapPin
  onClick: () => void
}) {
  const Icon = IconOverride || result.icon

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors",
        "hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring"
      )}
    >
      <div
        className={cn(
          "h-9 w-9 rounded-full flex items-center justify-center shrink-0",
          result.type === "delivery" && "bg-secondary/20 text-secondary",
          result.type === "restStop" && "bg-purple-500/20 text-purple-400",
          result.type === "address" && "bg-primary/20 text-primary"
        )}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{result.title}</p>
        <p className="text-xs text-muted-foreground truncate">{result.subtitle}</p>
      </div>
    </button>
  )
}

export type { SearchResult }
