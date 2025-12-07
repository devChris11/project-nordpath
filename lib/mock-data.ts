export interface DeliveryStop {
  stopId: string
  sequence: number
  status: "pending" | "in-transit" | "arrived" | "completed" | "issue"
  company: string
  address: string
  city: string
  country: "SE" | "NO" | "FI" | "DK"
  scheduledWindow: { start: string; end: string }
  specialInstructions: string
  contactPhone: string
  requiredDocuments: string[]
  coordinates: [number, number]
}

export interface RestStop {
  restStopId: string
  name: string
  coordinates: [number, number]
  distance: number
  rating: number
  reviewCount: number
  amenities: string[]
  fikaQuality: boolean
  parkingStatus: { available: number; total: number; lastUpdated: string }
  hours: { open: string; close: string; is24h: boolean }
}

export interface WeatherAlert {
  alertId: string
  type: "black_ice" | "snow" | "wind" | "fog" | "rain"
  severity: "info" | "caution" | "critical"
  title: string
  description: string
  affectedSegment: { start: [number, number]; end: [number, number] }
  source: string
  validFrom: string
  validUntil: string
  recommendedAction: string
}

export interface BorderCrossing {
  crossingId: string
  name: string
  fromCountry: "SE" | "NO" | "FI" | "DK"
  toCountry: "SE" | "NO" | "FI" | "DK"
  coordinates: [number, number]
  currentWaitTime: number
  lastUpdated: string
  requiredDocuments: { id: string; name: string; required: boolean; note?: string }[]
  tollInfo: { system: string; estimatedCost: number; currency: string }
}

export interface Route {
  routeId: string
  origin: { city: string; country: "SE" | "NO" | "FI" | "DK"; coordinates: [number, number] }
  destination: { city: string; country: "SE" | "NO" | "FI" | "DK"; coordinates: [number, number] }
  totalDistance: number
  completedDistance: number
  estimatedDuration: number
  departureTime: string
  deliveryStops: DeliveryStop[]
  borderCrossings: BorderCrossing[]
  weatherAlerts: WeatherAlert[]
  restStops: RestStop[]
}

export const mockRoute: Route = {
  routeId: "NP-2024-0892",
  origin: { city: "Gothenburg", country: "SE", coordinates: [11.9746, 57.7089] },
  destination: { city: "Helsinki", country: "FI", coordinates: [24.9384, 60.1699] },
  totalDistance: 1247,
  completedDistance: 312,
  estimatedDuration: 1020,
  departureTime: "2024-01-15T06:00:00Z",
  deliveryStops: [
    {
      stopId: "DS-001",
      sequence: 1,
      status: "completed",
      company: "Nordic Logistics AB",
      address: "Industrivägen 42",
      city: "Stockholm",
      country: "SE",
      scheduledWindow: { start: "2024-01-15T09:00:00Z", end: "2024-01-15T11:00:00Z" },
      specialInstructions: "Rear loading dock. Call 30min before arrival.",
      contactPhone: "+46 70 123 4567",
      requiredDocuments: ["CMR", "Delivery Note"],
      coordinates: [18.0686, 59.3293],
    },
    {
      stopId: "DS-002",
      sequence: 2,
      status: "in-transit",
      company: "Schenker Finland Oy",
      address: "Satamakatu 15",
      city: "Turku",
      country: "FI",
      scheduledWindow: { start: "2024-01-15T16:00:00Z", end: "2024-01-15T18:00:00Z" },
      specialInstructions: "Gate code: 4521. Unload at bay 3.",
      contactPhone: "+358 40 987 6543",
      requiredDocuments: ["CMR", "Customs Declaration", "Delivery Note"],
      coordinates: [22.2687, 60.4518],
    },
    {
      stopId: "DS-003",
      sequence: 3,
      status: "pending",
      company: "Helsinki Distribution Center",
      address: "Vuosaaren satama",
      city: "Helsinki",
      country: "FI",
      scheduledWindow: { start: "2024-01-15T20:00:00Z", end: "2024-01-15T22:00:00Z" },
      specialInstructions: "Final destination. Full truck unload.",
      contactPhone: "+358 50 111 2222",
      requiredDocuments: ["CMR", "Delivery Note", "POD"],
      coordinates: [24.9384, 60.1699],
    },
  ],
  borderCrossings: [
    {
      crossingId: "BC-SE-FI-001",
      name: "Haparanda-Tornio",
      fromCountry: "SE",
      toCountry: "FI",
      coordinates: [24.1477, 65.8444],
      currentWaitTime: 8,
      lastUpdated: "2024-01-15T07:45:00Z",
      requiredDocuments: [
        { id: "doc-cmr", name: "CMR Consignment Note", required: true },
        { id: "doc-license", name: "Driver's License", required: true },
        { id: "doc-passport", name: "Passport/ID", required: true },
        { id: "doc-customs", name: "Customs Declaration", required: false, note: "Only for non-EU goods" },
      ],
      tollInfo: { system: "FinTraffic", estimatedCost: 0, currency: "EUR" },
    },
  ],
  weatherAlerts: [
    {
      alertId: "WA-2024-0156",
      type: "black_ice",
      severity: "caution",
      title: "Black Ice Warning",
      description: "Patches of black ice reported on E4 between km 234-278",
      affectedSegment: { start: [15.2134, 59.8721], end: [15.6782, 60.1234] },
      source: "Swedish Transport Administration",
      validFrom: "2024-01-15T04:00:00Z",
      validUntil: "2024-01-15T12:00:00Z",
      recommendedAction: "Reduce speed, increase following distance",
    },
    {
      alertId: "WA-2024-0157",
      type: "snow",
      severity: "info",
      title: "Light Snow Expected",
      description: "Light snowfall expected along the Finnish coast",
      affectedSegment: { start: [22.0, 60.0], end: [25.0, 60.5] },
      source: "Finnish Meteorological Institute",
      validFrom: "2024-01-15T14:00:00Z",
      validUntil: "2024-01-15T20:00:00Z",
      recommendedAction: "Normal winter driving conditions",
    },
  ],
  restStops: [
    {
      restStopId: "RS-042",
      name: "Truckers Paradise Stockholm",
      coordinates: [18.0686, 59.3293],
      distance: 45,
      rating: 4.2,
      reviewCount: 187,
      amenities: ["truck_parking", "hot_meals", "showers", "wifi", "fuel"],
      fikaQuality: true,
      parkingStatus: { available: 8, total: 25, lastUpdated: "2024-01-15T07:30:00Z" },
      hours: { open: "00:00", close: "24:00", is24h: true },
    },
    {
      restStopId: "RS-043",
      name: "Nordic Rest Gävle",
      coordinates: [17.1463, 60.6749],
      distance: 178,
      rating: 3.8,
      reviewCount: 94,
      amenities: ["truck_parking", "hot_meals", "fuel"],
      fikaQuality: false,
      parkingStatus: { available: 3, total: 15, lastUpdated: "2024-01-15T07:15:00Z" },
      hours: { open: "05:00", close: "23:00", is24h: false },
    },
    {
      restStopId: "RS-044",
      name: "Arctic Circle Stop",
      coordinates: [20.2253, 63.8258],
      distance: 520,
      rating: 4.5,
      reviewCount: 312,
      amenities: ["truck_parking", "hot_meals", "showers", "wifi", "fuel", "sleeping"],
      fikaQuality: true,
      parkingStatus: { available: 12, total: 40, lastUpdated: "2024-01-15T07:00:00Z" },
      hours: { open: "00:00", close: "24:00", is24h: true },
    },
  ],
}

export const countryFlags: Record<string, string> = {
  SE: "🇸🇪",
  NO: "🇳🇴",
  FI: "🇫🇮",
  DK: "🇩🇰",
}

export const amenityIcons: Record<string, string> = {
  truck_parking: "🅿️",
  hot_meals: "🍽️",
  showers: "🚿",
  wifi: "📶",
  fuel: "⛽",
  sleeping: "🛏️",
  electric: "🔌",
}

export const weatherIcons: Record<string, string> = {
  black_ice: "🧊",
  snow: "❄️",
  wind: "💨",
  fog: "🌫️",
  rain: "🌧️",
  clear: "☀️",
}
