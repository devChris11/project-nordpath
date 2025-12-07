// ============================================================================
// Delivery Utilities - Distance, ETA calculations and helpers
// ============================================================================

import type { Coordinates, DeliveryStop, DeliveryStatus } from "@/types"

// Haversine formula for accurate distance calculation
export function calculateDistanceKm(coord1: Coordinates, coord2: Coordinates): number {
  const R = 6371 // Earth's radius in km
  const [lon1, lat1] = coord1
  const [lon2, lat2] = coord2

  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

// Format distance appropriately (m for < 1km, km otherwise)
export function formatDistanceDisplay(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`
  }
  if (km < 10) {
    return `${km.toFixed(1)} km`
  }
  return `${Math.round(km)} km`
}

// Calculate ETA based on distance and average speed
export function calculateETAFromDistance(
  distanceKm: number,
  averageSpeedKmh: number = 70,
  additionalDelayMinutes: number = 0
): { minutes: number; eta: Date } {
  const travelMinutes = (distanceKm / averageSpeedKmh) * 60
  const totalMinutes = Math.round(travelMinutes + additionalDelayMinutes)
  const eta = new Date(Date.now() + totalMinutes * 60000)
  
  return { minutes: totalMinutes, eta }
}

// Format ETA as time or duration
export function formatETA(eta: Date | number): string {
  if (typeof eta === "number") {
    // eta is minutes
    if (eta < 60) {
      return `~${eta} min`
    }
    const hours = Math.floor(eta / 60)
    const mins = eta % 60
    return mins > 0 ? `~${hours}h ${mins}m` : `~${hours}h`
  }
  
  // eta is Date
  return `ETA ${eta.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
}

// Check if a delivery can be started (all previous deliveries completed/issue)
export function canStartDelivery(
  delivery: DeliveryStop,
  allDeliveries: DeliveryStop[]
): { canStart: boolean; reason?: string } {
  // Can always start if it's in_transit or arrived
  if (delivery.status === "in_transit" || delivery.status === "arrived") {
    return { canStart: true }
  }
  
  // Can only start pending deliveries
  if (delivery.status !== "pending") {
    return { canStart: false, reason: "Delivery is not pending" }
  }
  
  // Check if all previous sequence numbers are completed or have issues
  const previousDeliveries = allDeliveries.filter(d => d.sequence < delivery.sequence)
  const incompleteCount = previousDeliveries.filter(
    d => d.status !== "completed" && d.status !== "issue"
  ).length
  
  if (incompleteCount > 0) {
    return { 
      canStart: false, 
      reason: `Complete previous ${incompleteCount === 1 ? "delivery" : "deliveries"} first` 
    }
  }
  
  return { canStart: true }
}

// Get the next sequential delivery that can be started
export function getNextStartableDelivery(deliveries: DeliveryStop[]): DeliveryStop | null {
  const sorted = [...deliveries].sort((a, b) => a.sequence - b.sequence)
  
  // First check for in_transit or arrived
  const inProgress = sorted.find(d => d.status === "in_transit" || d.status === "arrived")
  if (inProgress) return inProgress
  
  // Then find first pending that can be started
  for (const delivery of sorted) {
    if (delivery.status === "pending") {
      const { canStart } = canStartDelivery(delivery, deliveries)
      if (canStart) return delivery
    }
  }
  
  return null
}

// Valid status transitions
const STATUS_TRANSITIONS: Record<DeliveryStatus, DeliveryStatus[]> = {
  pending: ["in_transit"],
  in_transit: ["arrived"],
  arrived: ["completed", "issue"],
  completed: [], // Terminal state
  issue: ["arrived"], // Can retry
}

// Check if a status transition is valid
export function isValidStatusTransition(
  currentStatus: DeliveryStatus,
  newStatus: DeliveryStatus
): boolean {
  // Issue can be reported from any status
  if (newStatus === "issue") return true
  
  return STATUS_TRANSITIONS[currentStatus]?.includes(newStatus) ?? false
}

// Group deliveries by status category
export interface GroupedDeliveries {
  inProgress: DeliveryStop[]
  upcoming: DeliveryStop[]
  completed: DeliveryStop[]
}

export function groupDeliveriesByStatus(deliveries: DeliveryStop[]): GroupedDeliveries {
  const sorted = [...deliveries].sort((a, b) => a.sequence - b.sequence)
  
  return {
    inProgress: sorted.filter(d => d.status === "in_transit" || d.status === "arrived"),
    upcoming: sorted.filter(d => d.status === "pending"),
    completed: sorted.filter(d => d.status === "completed" || d.status === "issue"),
  }
}

// Check if delivery window is approaching (within 30 minutes)
export function isWindowApproaching(delivery: DeliveryStop, thresholdMinutes: number = 30): boolean {
  const windowStart = new Date(delivery.scheduledWindow.start).getTime()
  const now = Date.now()
  const diffMinutes = (windowStart - now) / 60000
  
  return diffMinutes > 0 && diffMinutes <= thresholdMinutes
}

// Check if delivery is overdue (past window end)
export function isDeliveryOverdue(delivery: DeliveryStop): boolean {
  if (delivery.status === "completed") return false
  
  const windowEnd = new Date(delivery.scheduledWindow.end).getTime()
  return Date.now() > windowEnd
}

// Get countdown text for approaching window
export function getWindowCountdown(delivery: DeliveryStop): string | null {
  const windowStart = new Date(delivery.scheduledWindow.start).getTime()
  const now = Date.now()
  const diffMinutes = Math.round((windowStart - now) / 60000)
  
  if (diffMinutes <= 0) {
    return "Window open"
  }
  
  if (diffMinutes < 60) {
    return `Opens in ${diffMinutes} min`
  }
  
  const hours = Math.floor(diffMinutes / 60)
  const mins = diffMinutes % 60
  return mins > 0 ? `Opens in ${hours}h ${mins}m` : `Opens in ${hours}h`
}

// Issue types for dropdown
export const ISSUE_TYPES = [
  { value: "recipient_unavailable", label: "Recipient unavailable" },
  { value: "wrong_address", label: "Wrong address" },
  { value: "damaged_goods", label: "Damaged goods" },
  { value: "access_blocked", label: "Access blocked" },
  { value: "refused_delivery", label: "Refused delivery" },
  { value: "missing_documentation", label: "Missing documentation" },
  { value: "other", label: "Other" },
] as const

export type IssueType = typeof ISSUE_TYPES[number]["value"]

// Keywords to highlight in special instructions
export const URGENT_KEYWORDS = [
  "ASAP",
  "urgent",
  "fragile",
  "cold chain",
  "temperature",
  "hazmat",
  "dangerous",
  "priority",
  "important",
  "careful",
  "PPE",
  "security",
] as const

// Highlight urgent keywords in text
export function highlightUrgentKeywords(text: string): { text: string; hasUrgent: boolean } {
  let hasUrgent = false
  const pattern = new RegExp(`\\b(${URGENT_KEYWORDS.join("|")})\\b`, "gi")
  
  if (pattern.test(text)) {
    hasUrgent = true
  }
  
  return { text, hasUrgent }
}

// Construct navigation deep links
export function getNavigationUrls(coordinates: Coordinates): {
  appleMaps: string
  googleMaps: string
  waze: string
} {
  const [lng, lat] = coordinates
  
  return {
    appleMaps: `maps://maps.apple.com/?daddr=${lat},${lng}`,
    googleMaps: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
    waze: `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`,
  }
}

// Detect platform for navigation
export function detectPlatform(): "ios" | "android" | "desktop" {
  if (typeof navigator === "undefined") return "desktop"
  
  const ua = navigator.userAgent.toLowerCase()
  
  if (/iphone|ipad|ipod/.test(ua)) return "ios"
  if (/android/.test(ua)) return "android"
  
  return "desktop"
}

// Get appropriate navigation URL for platform
export function getNavigationUrl(coordinates: Coordinates): string {
  const urls = getNavigationUrls(coordinates)
  const platform = detectPlatform()
  
  switch (platform) {
    case "ios":
      return urls.appleMaps
    case "android":
      return urls.googleMaps
    default:
      return urls.googleMaps
  }
}
