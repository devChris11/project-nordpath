// ============================================================================
// NordPath PWA - Type Definitions
// ============================================================================

// ============================================================================
// Primitive Types
// ============================================================================

/** Tuple of [longitude, latitude] */
export type Coordinates = [number, number];

/** Nordic country codes */
export type NordicCountry = 'SE' | 'NO' | 'FI' | 'DK';

/** Delivery status states */
export type DeliveryStatus = 'pending' | 'in_transit' | 'arrived' | 'completed' | 'issue';

/** Alert severity levels */
export type AlertSeverity = 'info' | 'caution' | 'warning' | 'critical';

/** Alert type categories */
export type AlertType = 
  | 'weather_warning' 
  | 'border_approaching' 
  | 'tachograph_warning' 
  | 'delivery_update' 
  | 'route_change' 
  | 'system';

/** Compliance status indicators */
export type ComplianceStatus = 'green' | 'amber' | 'red';

/** Theme options */
export type ThemeOption = 'dark' | 'light' | 'auto';

/** Supported languages */
export type Language = 'en' | 'sv' | 'no' | 'fi' | 'da';

/** Bottom sheet display states */
export type BottomSheetState = 'collapsed' | 'half' | 'full';

/** Rest stop amenity types */
export type Amenity = 
  | 'truck_parking' 
  | 'hot_meals' 
  | 'showers' 
  | 'sleeping' 
  | 'fika_quality' 
  | 'fuel' 
  | 'electric_hookup' 
  | 'wifi';

/** Weather condition types */
export type WeatherCondition = 
  | 'clear' 
  | 'partly_cloudy' 
  | 'cloudy' 
  | 'light_rain' 
  | 'rain' 
  | 'light_snow' 
  | 'snow' 
  | 'heavy_snow' 
  | 'fog' 
  | 'ice';

/** Road alert types */
export type RoadAlertType = 
  | 'black_ice' 
  | 'snow' 
  | 'wind' 
  | 'fog' 
  | 'flood' 
  | 'accident' 
  | 'construction';

/** Road surface conditions */
export type RoadSurface = 'dry' | 'wet' | 'icy' | 'snow_covered';

/** Mountain pass status */
export type PassStatus = 'open' | 'chains_required' | 'closed';

// ============================================================================
// Core Interfaces
// ============================================================================

/** Geographic location with address details */
export interface Location {
  city: string;
  country: NordicCountry;
  coordinates: Coordinates;
  address?: string;
}

/** Route definition */
export interface Route {
  routeId: string;
  origin: Location;
  destination: Location;
  totalDistance: number; // in kilometers
  estimatedDuration: number; // in minutes
  departureTime: string; // ISO timestamp
  currentProgress: number; // 0-100
}

/** Completion data for a delivery stop */
export interface DeliveryCompletionData {
  completedAt: string; // ISO timestamp
  signature?: string;
  notes?: string;
  photoUrls?: string[];
}

/** Issue data for a delivery stop */
export interface DeliveryIssueData {
  reportedAt: string; // ISO timestamp
  issueType: string;
  description: string;
  photoUrls?: string[];
  resolution?: string;
}

/** Delivery stop along a route */
export interface DeliveryStop {
  stopId: string;
  sequence: number;
  status: DeliveryStatus;
  company: string;
  address: string;
  city: string;
  country: NordicCountry;
  coordinates: Coordinates;
  scheduledWindow: {
    start: string; // ISO timestamp
    end: string; // ISO timestamp
  };
  specialInstructions?: string;
  contactPhone: string;
  requiredDocuments: string[];
  completionData?: DeliveryCompletionData;
  issueData?: DeliveryIssueData;
}

/** Parking status at a rest stop */
export interface ParkingStatus {
  available: number;
  total: number;
  lastUpdated: string; // ISO timestamp
}

/** Operating hours */
export interface OperatingHours {
  open: string; // HH:mm format
  close: string; // HH:mm format
  is24h: boolean;
}

/** Rest stop information */
export interface RestStop {
  restStopId: string;
  name: string;
  coordinates: Coordinates;
  city: string;
  country: NordicCountry;
  distance: number; // km from current position
  rating: number; // 1-5
  reviewCount: number;
  amenities: Amenity[];
  fikaQuality: boolean;
  parkingStatus: ParkingStatus;
  hours: OperatingHours;
}

/** Border crossing emergency contact */
export interface EmergencyContact {
  name: string;
  phone: string;
  type: 'customs' | 'police' | 'medical' | 'roadside';
}

/** Toll information */
export interface TollInfo {
  system: string; // e.g., "AutoPASS", "BroBizz"
  estimatedCost: number;
  currency: string;
  paymentMethods: string[];
}

/** Border document for crossing */
export interface BorderDocument {
  id: string;
  name: string;
  required: boolean;
  isReady: boolean;
  note?: string;
}

/** Border crossing information */
export interface BorderCrossing {
  crossingId: string;
  name: string;
  fromCountry: NordicCountry;
  toCountry: NordicCountry;
  coordinates: Coordinates;
  distanceFromCurrent: number; // km
  currentWaitTime: number; // minutes
  lastUpdated: string; // ISO timestamp
  requiredDocuments: BorderDocument[];
  tollInfo: TollInfo;
  emergencyContacts: EmergencyContact[];
}

// ============================================================================
// Weather & Road Conditions
// ============================================================================

/** Current weather conditions */
export interface WeatherConditions {
  temperature: number; // Celsius
  feelsLike: number; // Celsius
  condition: WeatherCondition;
  description: string;
  windSpeed: number; // km/h
  windDirection: string; // e.g., "NW", "SE"
  visibility: number; // km
  roadSurface: RoadSurface;
  humidity: number; // percentage
  updatedAt: string; // ISO timestamp
}

/** Hourly weather forecast */
export interface HourlyForecast {
  hour: string; // ISO timestamp
  temperature: number;
  condition: WeatherCondition;
  precipitationProbability: number; // 0-100
  severity: AlertSeverity;
}

/** Road segment affected by alert */
export interface AffectedSegment {
  startCoordinates: Coordinates;
  endCoordinates: Coordinates;
  roadName: string;
  description: string;
}

/** Road alert information */
export interface RoadAlert {
  alertId: string;
  type: RoadAlertType;
  severity: AlertSeverity;
  title: string;
  description: string;
  affectedSegment: AffectedSegment;
  source: string;
  validFrom: string; // ISO timestamp
  validUntil: string; // ISO timestamp
  recommendedAction: string;
  distanceFromCurrent: number; // km
}

/** Alternative route for mountain pass */
export interface AlternativeRoute {
  description: string;
  addedDistance: number; // km
  addedTime: number; // minutes
}

/** Mountain pass information */
export interface MountainPass {
  passId: string;
  name: string;
  elevation: number; // meters
  coordinates: Coordinates;
  status: PassStatus;
  conditions: string;
  alternativeRoute?: AlternativeRoute;
  webcamUrl?: string;
}

// ============================================================================
// Alerts & Notifications
// ============================================================================

/** System alert */
export interface Alert {
  id: string;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  timestamp: string; // ISO timestamp
  read: boolean;
  dismissed: boolean;
  actionUrl?: string;
  relatedId?: string; // Related entity ID (delivery, border crossing, etc.)
}

// ============================================================================
// Tachograph & Compliance
// ============================================================================

/** Tachograph state for driving time tracking */
export interface TachographState {
  drivingTimeUsed: number; // minutes
  drivingTimeRemaining: number; // minutes
  breakTimeAccumulated: number; // minutes
  lastBreakTimestamp: string | null; // ISO timestamp
  isDriving: boolean;
  complianceStatus: ComplianceStatus;
  dailyDrivingTotal: number; // minutes
  weeklyDrivingTotal: number; // minutes
}

// ============================================================================
// Offline & Sync
// ============================================================================

/** Sync queue item for offline operations */
export interface SyncQueueItem {
  id: string;
  type: 'delivery_update' | 'issue_report' | 'document_toggle' | 'settings_change';
  payload: Record<string, unknown>;
  timestamp: string; // ISO timestamp
  retryCount: number;
}

// ============================================================================
// Settings & Preferences
// ============================================================================

/** Notification preferences */
export interface NotificationPreferences {
  weatherWarnings: boolean;
  borderApproaching: boolean;
  tachographWarnings: boolean;
  deliveryUpdates: boolean;
  routeChanges: boolean;
  systemAlerts: boolean;
  severityThreshold: AlertSeverity;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}

/** User settings */
export interface Settings {
  theme: ThemeOption;
  language: Language;
  distanceUnit: 'km' | 'mi';
  temperatureUnit: 'celsius' | 'fahrenheit';
  timeFormat: '12h' | '24h';
  notifications: NotificationPreferences;
  defaultRestFilters: Amenity[];
}

// ============================================================================
// UI State
// ============================================================================

/** Active screen/view names */
export type ActiveScreen = 
  | 'dashboard' 
  | 'deliveries' 
  | 'route' 
  | 'rest-stops' 
  | 'borders' 
  | 'weather' 
  | 'settings'
  | 'alerts';

/** Map layer visibility settings */
export interface MapLayerVisibility {
  weather: boolean;
  traffic: boolean;
  restStops: boolean;
  borders: boolean;
}

// ============================================================================
// Store State Types (for Zustand)
// ============================================================================

/** Route store state */
export interface RouteStoreState {
  currentRoute: Route | null;
  currentPosition: Coordinates | null;
  routeCoordinates: Coordinates[];
  nextStop: DeliveryStop | null;
}

/** Delivery store state */
export interface DeliveryStoreState {
  deliveries: DeliveryStop[];
  activeDeliveryId: string | null;
}

/** Tachograph store state */
export interface TachographStoreState extends TachographState {
  lastUpdateTimestamp: string | null;
}

/** Alert store state */
export interface AlertStoreState {
  alerts: Alert[];
  unreadCount: number;
}

/** Weather store state */
export interface WeatherStoreState {
  currentConditions: WeatherConditions | null;
  hourlyForecast: HourlyForecast[];
  roadAlerts: RoadAlert[];
  mountainPasses: MountainPass[];
  lastUpdated: string | null;
}

/** Rest stop store state */
export interface RestStopStoreState {
  allStops: RestStop[];
  activeFilters: Amenity[];
  savedStopIds: string[];
  searchQuery: string;
  sortBy: 'distance' | 'rating' | 'availability';
}

/** Border store state */
export interface BorderStoreState {
  upcomingCrossings: BorderCrossing[];
  activeCrossingId: string | null;
  documentChecklists: Record<string, BorderDocument[]>;
  dismissedAlerts: string[];
}

/** Offline store state */
export interface OfflineStoreState {
  isOnline: boolean;
  lastSyncTimestamp: string | null;
  cachedRouteIds: string[];
  pendingSync: SyncQueueItem[];
  storageUsed: number; // bytes
}

/** Settings store state */
export interface SettingsStoreState extends Settings {}

/** UI store state */
export interface UIStoreState {
  activeScreen: ActiveScreen;
  bottomSheetState: BottomSheetState;
  openModalId: string | null;
  isMapLayerVisible: MapLayerVisibility;
}

