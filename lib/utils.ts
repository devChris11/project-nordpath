import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import type { NordicCountry, WeatherCondition, Coordinates } from "@/types"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatTime(date: Date, use24h: boolean = true): string {
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: !use24h,
  })
}

export function formatDate(date: Date, locale: string = "en-GB"): string {
  return date.toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  })
}

export function formatDistance(km: number): string {
  if (km >= 1000) {
    return `${(km / 1000).toFixed(1)}k km`
  }
  return `${Math.round(km)} km`
}

export function getProgressPercentage(completed: number, total: number): number {
  return Math.round((completed / total) * 100)
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const mins = Math.floor(minutes % 60)
  if (hours === 0) return `${mins}min`
  if (mins === 0) return `${hours}h`
  return `${hours}h ${mins}m`
}

export function formatTimeWindow(start: string, end: string): string {
  const startDate = new Date(start)
  const endDate = new Date(end)
  return `${formatTime(startDate)} - ${formatTime(endDate)}`
}

export function getRelativeTime(dateString: string): string {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.round(diffMs / 60000)

  if (diffMins < 1) return "just now"
  if (diffMins < 60) return `${diffMins} min ago`
  if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`
  return `${Math.floor(diffMins / 1440)}d ago`
}

// Country flag emoji mapping
export const countryFlags: Record<NordicCountry, string> = {
  SE: "🇸🇪",
  NO: "🇳🇴",
  FI: "🇫🇮",
  DK: "🇩🇰",
}

// Weather icon mapping
export const weatherIcons: Record<string, string> = {
  clear: "☀️",
  partly_cloudy: "⛅",
  cloudy: "☁️",
  light_rain: "🌦️",
  rain: "🌧️",
  light_snow: "🌨️",
  snow: "❄️",
  heavy_snow: "🌨️❄️",
  fog: "🌫️",
  ice: "🧊",
  // Road alert types
  black_ice: "🧊",
  wind: "💨",
  flood: "🌊",
  accident: "🚧",
  construction: "🚧",
}

// Convert Celsius to Fahrenheit
export function celsiusToFahrenheit(celsius: number): number {
  return Math.round((celsius * 9) / 5 + 32)
}

// Format temperature based on unit preference
export function formatTemperature(
  celsius: number,
  unit: "celsius" | "fahrenheit" = "celsius"
): string {
  if (unit === "fahrenheit") {
    return `${celsiusToFahrenheit(celsius)}°F`
  }
  return `${Math.round(celsius)}°C`
}

// Calculate distance between two coordinates using Haversine formula
export function calculateDistance(coord1: Coordinates, coord2: Coordinates): number {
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

// Calculate ETA based on remaining distance and average speed
export function calculateETA(
  departureTime: string,
  estimatedDuration: number,
  currentProgress: number,
  additionalDelays: number = 0
): Date {
  const departure = new Date(departureTime)
  const totalMinutes = estimatedDuration + additionalDelays
  const remainingMinutes = totalMinutes * (1 - currentProgress / 100)
  
  const now = new Date()
  const eta = new Date(now.getTime() + remainingMinutes * 60000)
  
  return eta
}

// Trigger haptic feedback if available
export function triggerHapticFeedback(duration: number = 10): void {
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    navigator.vibrate(duration)
  }
}

// Severity to color mapping
export const severityColors = {
  info: {
    border: "border-blue-500",
    bg: "bg-blue-500/10",
    text: "text-blue-500",
    hex: "#3B82F6",
  },
  caution: {
    border: "border-amber-500",
    bg: "bg-amber-500/10",
    text: "text-amber-500",
    hex: "#F59E0B",
  },
  warning: {
    border: "border-orange-500",
    bg: "bg-orange-500/10",
    text: "text-orange-500",
    hex: "#F97316",
  },
  critical: {
    border: "border-red-500",
    bg: "bg-red-500/10",
    text: "text-red-500",
    hex: "#DC2626",
  },
}

// Compliance status colors
export const complianceColors = {
  green: {
    text: "text-green-500",
    bg: "bg-green-500",
    hex: "#22C55E",
  },
  amber: {
    text: "text-amber-500",
    bg: "bg-amber-500",
    hex: "#F59E0B",
  },
  red: {
    text: "text-red-500",
    bg: "bg-red-500",
    hex: "#DC2626",
  },
}
