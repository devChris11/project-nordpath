"use client"

import { useState, useCallback, useMemo, useEffect } from "react"
import {
  Moon,
  Sun,
  Volume2,
  Vibrate,
  Download,
  Trash2,
  Globe,
  Clock,
  Ruler,
  Database,
  Info,
  ChevronRight,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  Thermometer,
  X,
  ExternalLink,
  Mail,
  RotateCcw,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { cn, triggerHapticFeedback, getRelativeTime } from "@/lib/utils"
import { useSettingsStore } from "@/stores/settingsStore"
import { useOfflineStore } from "@/stores/offlineStore"
import { useRestStopStore } from "@/stores/restStopStore"
import { useRouteStore } from "@/stores/routeStore"
import { useDeliveryStore } from "@/stores/deliveryStore"
import { useWeatherStore } from "@/stores/weatherStore"
import type { ThemeOption, Language, Amenity, AlertSeverity } from "@/types"

const languages: { code: Language; name: string; flag: string }[] = [
  { code: "sv", name: "Svenska", flag: "🇸🇪" },
  { code: "no", name: "Norsk", flag: "🇳🇴" },
  { code: "fi", name: "Suomi", flag: "🇫🇮" },
  { code: "da", name: "Dansk", flag: "🇩🇰" },
  { code: "en", name: "English", flag: "🇬🇧" },
]

const severityThresholds: { value: AlertSeverity; label: string }[] = [
  { value: "info", label: "All" },
  { value: "caution", label: "Caution and above" },
  { value: "warning", label: "Warning and above" },
  { value: "critical", label: "Critical only" },
]

export function SettingsView() {
  // Settings store
  const theme = useSettingsStore((state) => state.theme)
  const language = useSettingsStore((state) => state.language)
  const distanceUnit = useSettingsStore((state) => state.distanceUnit)
  const temperatureUnit = useSettingsStore((state) => state.temperatureUnit)
  const timeFormat = useSettingsStore((state) => state.timeFormat)
  const notifications = useSettingsStore((state) => state.notifications)
  const defaultRestFilters = useSettingsStore((state) => state.defaultRestFilters)
  const updateSetting = useSettingsStore((state) => state.updateSetting)
  const updateNotificationPreference = useSettingsStore((state) => state.updateNotificationPreference)
  const setDefaultRestFilters = useSettingsStore((state) => state.setDefaultRestFilters)
  const resetToDefaults = useSettingsStore((state) => state.resetToDefaults)

  // Offline store
  const isOnline = useOfflineStore((state) => state.isOnline)
  const lastSyncTimestamp = useOfflineStore((state) => state.lastSyncTimestamp)
  const cachedRouteIds = useOfflineStore((state) => state.cachedRouteIds)
  const storageUsed = useOfflineStore((state) => state.storageUsed)
  const cacheRoute = useOfflineStore((state) => state.cacheRoute)
  const removeCachedRoute = useOfflineStore((state) => state.removeCachedRoute)
  const clearAllCache = useOfflineStore((state) => state.clearAllCache)
  const updateStorageUsed = useOfflineStore((state) => state.updateStorageUsed)

  // Rest stop store for saving current filters
  const activeFilters = useRestStopStore((state) => state.activeFilters)

  // Route store for route info
  const currentRoute = useRouteStore((state) => state.currentRoute)

  // Delivery store for cached data info
  const deliveries = useDeliveryStore((state) => state.deliveries)

  // Weather store for cached data info
  const lastUpdated = useWeatherStore((state) => state.lastUpdated)

  // Local state
  const [showClearCacheConfirm, setShowClearCacheConfirm] = useState(false)
  const [showResetConfirm, setShowResetConfirm] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState(0)
  const [downloadStatus, setDownloadStatus] = useState("")

  // Calculate storage used from localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return

    try {
      let totalSize = 0
      for (const key in localStorage) {
        if (localStorage.hasOwnProperty(key) && key.startsWith('nordpath')) {
          totalSize += localStorage[key].length * 2 // UTF-16 = 2 bytes per char
        }
      }
      updateStorageUsed(totalSize)
    } catch (e) {
      console.error('Error calculating storage:', e)
    }
  }, [updateStorageUsed])

  // Storage calculations
  const storageUsedMB = useMemo(() => (storageUsed / (1024 * 1024)).toFixed(2), [storageUsed])
  const storageTotalMB = 10 // Estimate 10MB available
  const storagePercentage = useMemo(() => 
    Math.min(100, (parseFloat(storageUsedMB) / storageTotalMB) * 100), 
    [storageUsedMB]
  )

  // Check if current route is cached
  const isCurrentRouteCached = currentRoute 
    ? cachedRouteIds.includes(currentRoute.routeId) 
    : false

  // Handle theme change
  const handleThemeChange = useCallback((newTheme: ThemeOption) => {
    triggerHapticFeedback()
    updateSetting('theme', newTheme)

    // Apply theme to document
    if (typeof document !== 'undefined') {
      const html = document.documentElement
      if (newTheme === 'dark') {
        html.classList.add('dark')
        html.classList.remove('light')
      } else if (newTheme === 'light') {
        html.classList.remove('dark')
        html.classList.add('light')
      } else {
        // Auto - respect system preference
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
        if (prefersDark) {
          html.classList.add('dark')
          html.classList.remove('light')
        } else {
          html.classList.remove('dark')
          html.classList.add('light')
        }
      }
    }
  }, [updateSetting])

  // Handle language change
  const handleLanguageChange = useCallback((newLang: Language) => {
    triggerHapticFeedback()
    updateSetting('language', newLang)
    // Update document lang attribute
    if (typeof document !== 'undefined') {
      document.documentElement.lang = newLang
    }
  }, [updateSetting])

  // Handle distance unit change
  const handleDistanceUnitChange = useCallback(() => {
    triggerHapticFeedback()
    updateSetting('distanceUnit', distanceUnit === 'km' ? 'mi' : 'km')
  }, [distanceUnit, updateSetting])

  // Handle temperature unit change
  const handleTemperatureUnitChange = useCallback(() => {
    triggerHapticFeedback()
    updateSetting('temperatureUnit', temperatureUnit === 'celsius' ? 'fahrenheit' : 'celsius')
  }, [temperatureUnit, updateSetting])

  // Handle time format change
  const handleTimeFormatChange = useCallback(() => {
    triggerHapticFeedback()
    updateSetting('timeFormat', timeFormat === '24h' ? '12h' : '24h')
  }, [timeFormat, updateSetting])

  // Handle notification toggle
  const handleNotificationToggle = useCallback((key: keyof typeof notifications, value: boolean) => {
    triggerHapticFeedback()
    updateNotificationPreference(key, value)
  }, [updateNotificationPreference])

  // Handle severity threshold change
  const handleSeverityThresholdChange = useCallback((value: AlertSeverity) => {
    triggerHapticFeedback()
    updateNotificationPreference('severityThreshold', value)
  }, [updateNotificationPreference])

  // Save current rest stop filters as default
  const handleSaveCurrentFilters = useCallback(() => {
    triggerHapticFeedback()
    setDefaultRestFilters(activeFilters)
  }, [activeFilters, setDefaultRestFilters])

  // Download current route
  const handleDownloadRoute = useCallback(async () => {
    if (!currentRoute || isDownloading) return

    triggerHapticFeedback()
    setIsDownloading(true)
    setDownloadProgress(0)

    try {
      // Simulate download process
      setDownloadStatus("Downloading route data...")
      setDownloadProgress(20)
      await new Promise(resolve => setTimeout(resolve, 1000))

      setDownloadStatus("Downloading rest stops...")
      setDownloadProgress(40)
      await new Promise(resolve => setTimeout(resolve, 1000))

      setDownloadStatus("Downloading weather...")
      setDownloadProgress(60)
      await new Promise(resolve => setTimeout(resolve, 500))

      setDownloadStatus("Caching map tiles...")
      setDownloadProgress(80)
      await new Promise(resolve => setTimeout(resolve, 2000))

      setDownloadProgress(100)
      setDownloadStatus("Route cached for offline use")

      // Mark route as cached
      cacheRoute(currentRoute.routeId)

      // Reset after brief delay
      await new Promise(resolve => setTimeout(resolve, 1500))
    } finally {
      setIsDownloading(false)
      setDownloadProgress(0)
      setDownloadStatus("")
    }
  }, [currentRoute, isDownloading, cacheRoute])

  // Remove cached route
  const handleRemoveCachedRoute = useCallback((routeId: string) => {
    triggerHapticFeedback()
    removeCachedRoute(routeId)
  }, [removeCachedRoute])

  // Clear all cache
  const handleClearAllCache = useCallback(() => {
    triggerHapticFeedback()
    clearAllCache()
    setShowClearCacheConfirm(false)
  }, [clearAllCache])

  // Reset all settings
  const handleResetSettings = useCallback(() => {
    triggerHapticFeedback()
    resetToDefaults()
    setShowResetConfirm(false)
    // Also reset theme
    if (typeof document !== 'undefined') {
      document.documentElement.classList.add('dark')
      document.documentElement.classList.remove('light')
    }
  }, [resetToDefaults])

  return (
    <div className="p-4 pb-24 space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-lg font-semibold">Settings</h2>
        <p className="text-sm text-muted-foreground">Customize your NordPath experience</p>
      </div>

      {/* Display Settings */}
      <section>
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">Display</h3>
        <Card className="border-border">
          <CardContent className="p-0 divide-y divide-border">
            {/* Theme */}
            <div className="p-4">
              <p className="text-sm font-medium mb-3">Theme</p>
              <div className="flex gap-2">
                {(["dark", "light", "auto"] as ThemeOption[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => handleThemeChange(t)}
                    className={cn(
                      "flex-1 flex flex-col items-center gap-2 p-3 rounded-lg border touch-target transition-colors",
                      theme === t ? "border-secondary bg-secondary/10" : "border-border bg-muted/30 hover:bg-muted/50",
                    )}
                    aria-pressed={theme === t}
                  >
                    {t === "dark" && <Moon className="h-5 w-5" />}
                    {t === "light" && <Sun className="h-5 w-5" />}
                    {t === "auto" && (
                      <div className="relative h-5 w-5">
                        <Sun className="h-5 w-5 absolute opacity-50" />
                        <Moon className="h-5 w-5 absolute opacity-50 translate-x-1" />
                      </div>
                    )}
                    <span className="text-xs capitalize">{t}</span>
                    {theme === t && <CheckCircle2 className="h-3 w-3 text-secondary" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Text Size - simplified for mobile */}
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-lg">Aa</span>
                <span className="text-sm">Text Size</span>
              </div>
              <span className="text-sm text-muted-foreground">System default</span>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Notifications */}
      <section>
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">Notifications</h3>
        <Card className="border-border">
          <CardContent className="p-0 divide-y divide-border">
            {/* Weather Alerts */}
            <div className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Weather Alerts</p>
                <p className="text-xs text-muted-foreground">Road conditions, storms</p>
              </div>
              <Switch
                checked={notifications.weatherWarnings}
                onCheckedChange={(checked) => handleNotificationToggle('weatherWarnings', checked)}
                aria-label="Toggle weather alerts"
              />
            </div>

            {/* Weather Severity Threshold */}
            {notifications.weatherWarnings && (
              <div className="p-4 bg-muted/30">
                <p className="text-xs text-muted-foreground mb-2">Severity threshold</p>
                <div className="flex flex-wrap gap-2">
                  {severityThresholds.map((threshold) => (
                    <button
                      key={threshold.value}
                      onClick={() => handleSeverityThresholdChange(threshold.value)}
                      className={cn(
                        "px-3 py-1.5 text-xs rounded-full transition-colors",
                        notifications.severityThreshold === threshold.value
                          ? "bg-secondary text-secondary-foreground"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      )}
                    >
                      {threshold.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Border Approaching */}
            <div className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Border Approaching</p>
                <p className="text-xs text-muted-foreground">Document reminders</p>
              </div>
              <Switch
                checked={notifications.borderApproaching}
                onCheckedChange={(checked) => handleNotificationToggle('borderApproaching', checked)}
                aria-label="Toggle border alerts"
              />
            </div>

            {/* Tachograph Warnings */}
            <div className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Tachograph Warnings</p>
                <p className="text-xs text-muted-foreground">Break reminders</p>
              </div>
              <Switch
                checked={notifications.tachographWarnings}
                onCheckedChange={(checked) => handleNotificationToggle('tachographWarnings', checked)}
                aria-label="Toggle tachograph alerts"
              />
            </div>

            {/* Delivery Updates */}
            <div className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Delivery Updates</p>
                <p className="text-xs text-muted-foreground">Schedule changes</p>
              </div>
              <Switch
                checked={notifications.deliveryUpdates}
                onCheckedChange={(checked) => handleNotificationToggle('deliveryUpdates', checked)}
                aria-label="Toggle delivery updates"
              />
            </div>

            {/* Sound */}
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Volume2 className="h-4 w-4 text-muted-foreground" />
                <p className="text-sm font-medium">Sound</p>
              </div>
              <Switch
                checked={notifications.soundEnabled}
                onCheckedChange={(checked) => handleNotificationToggle('soundEnabled', checked)}
                aria-label="Toggle notification sounds"
              />
            </div>

            {/* Vibration */}
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Vibrate className="h-4 w-4 text-muted-foreground" />
                <p className="text-sm font-medium">Vibration</p>
              </div>
              <Switch
                checked={notifications.vibrationEnabled}
                onCheckedChange={(checked) => handleNotificationToggle('vibrationEnabled', checked)}
                aria-label="Toggle vibration"
              />
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Rest Stop Preferences */}
      <section>
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">Rest Stop Preferences</h3>
        <Card className="border-border">
          <CardContent className="p-4">
            <p className="text-sm mb-2">Default filters</p>
            <p className="text-xs text-muted-foreground mb-3">
              {defaultRestFilters.length > 0 
                ? `${defaultRestFilters.length} filter${defaultRestFilters.length !== 1 ? 's' : ''} saved`
                : 'No filters saved'}
            </p>
            {defaultRestFilters.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-3">
                {defaultRestFilters.map((filter) => (
                  <span key={filter} className="px-2 py-1 bg-muted rounded text-xs capitalize">
                    {filter.replace('_', ' ')}
                  </span>
                ))}
              </div>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={handleSaveCurrentFilters}
              disabled={activeFilters.length === 0}
              className="w-full bg-transparent"
            >
              Save current filters as default
            </Button>
          </CardContent>
        </Card>
      </section>

      {/* Offline Data */}
      <section>
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
          <Database className="h-4 w-4" />
          Offline Data
        </h3>
        <Card className="border-border">
          <CardContent className="p-4 space-y-4">
            {/* Storage meter */}
            <div>
              <div className="flex items-center justify-between text-sm mb-2">
                <span>Storage Used</span>
                <span className="tabular-nums">
                  {storageUsedMB} MB / {storageTotalMB} MB
                </span>
              </div>
              <Progress value={storagePercentage} className="h-2" />
            </div>

            {/* Cached Data Summary */}
            <div className="p-3 bg-muted/50 rounded-lg space-y-2">
              <p className="text-sm font-medium">Cached Data</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-2">
                  {currentRoute ? (
                    <CheckCircle2 className="h-3 w-3 text-success" />
                  ) : (
                    <X className="h-3 w-3 text-muted-foreground" />
                  )}
                  <span>Route: {currentRoute ? `${currentRoute.origin.city} → ${currentRoute.destination.city}` : 'None'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3 w-3 text-success" />
                  <span>{deliveries.length} deliveries</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3 w-3 text-success" />
                  <span>Rest stops cached</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3 w-3 text-success" />
                  <span>Border crossings</span>
                </div>
                <div className="flex items-center gap-2 col-span-2">
                  {lastUpdated ? (
                    <>
                      <CheckCircle2 className="h-3 w-3 text-success" />
                      <span>Weather (updated {getRelativeTime(lastUpdated)})</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-3 w-3 text-warning" />
                      <span>Weather data not cached</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Download route */}
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div>
                <p className="text-sm font-medium">Current Route</p>
                <p className="text-xs text-muted-foreground">
                  {isCurrentRouteCached ? "Downloaded (~45 MB)" : "Not downloaded"}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="touch-target bg-transparent"
                disabled={!currentRoute || isCurrentRouteCached || isDownloading}
                onClick={handleDownloadRoute}
              >
                <Download className="h-4 w-4 mr-1" />
                {isCurrentRouteCached ? "Ready" : isDownloading ? "..." : "Download"}
              </Button>
            </div>

            {/* Download Progress Modal */}
            {isDownloading && (
              <div className="p-3 bg-secondary/10 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <RefreshCw className="h-4 w-4 text-secondary animate-spin" />
                  <span className="text-sm font-medium">{downloadStatus}</span>
                </div>
                <Progress value={downloadProgress} className="h-2" />
                <p className="text-xs text-muted-foreground mt-2">{downloadProgress}% complete</p>
              </div>
            )}

            {/* Map tile warning */}
            <p className="text-xs text-muted-foreground flex items-start gap-2">
              <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" />
              Map tiles require network for first view. Cached map tiles are limited to viewed areas.
            </p>

            {/* Last sync */}
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Last sync</span>
              <span className="tabular-nums">
                {lastSyncTimestamp 
                  ? new Date(lastSyncTimestamp).toLocaleString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                    })
                  : "Never synced"}
              </span>
            </div>

            {/* Clear cache */}
            <Button
              variant="outline"
              className="w-full touch-target text-destructive border-destructive/30 hover:bg-destructive/10 bg-transparent"
              onClick={() => setShowClearCacheConfirm(true)}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Clear Cached Data
            </Button>
          </CardContent>
        </Card>
      </section>

      {/* Units & Locale */}
      <section>
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">Units & Locale</h3>
        <Card className="border-border">
          <CardContent className="p-0 divide-y divide-border">
            {/* Distance Unit */}
            <button 
              className="w-full p-4 flex items-center justify-between hover:bg-muted/50 transition-colors touch-target"
              onClick={handleDistanceUnitChange}
            >
              <div className="flex items-center gap-3">
                <Ruler className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Distance</span>
              </div>
              <span className="text-sm text-muted-foreground">
                {distanceUnit === 'km' ? 'Metric (km)' : 'Imperial (mi)'}
              </span>
            </button>

            {/* Temperature Unit */}
            <button 
              className="w-full p-4 flex items-center justify-between hover:bg-muted/50 transition-colors touch-target"
              onClick={handleTemperatureUnitChange}
            >
              <div className="flex items-center gap-3">
                <Thermometer className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Temperature</span>
            </div>
              <span className="text-sm text-muted-foreground">
                {temperatureUnit === 'celsius' ? 'Celsius (°C)' : 'Fahrenheit (°F)'}
              </span>
            </button>

            {/* Time Format */}
            <button 
              className="w-full p-4 flex items-center justify-between hover:bg-muted/50 transition-colors touch-target"
              onClick={handleTimeFormatChange}
            >
              <div className="flex items-center gap-3">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Time Format</span>
              </div>
              <span className="text-sm text-muted-foreground">
                {timeFormat === '24h' ? '24-hour' : '12-hour'}
              </span>
            </button>

            {/* Language selector */}
            <div className="p-4">
              <div className="flex items-center gap-3 mb-3">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Language</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {languages.map((lang) => (
                  <button
                    key={lang.code}
                    onClick={() => handleLanguageChange(lang.code)}
                    className={cn(
                      "flex items-center gap-2 p-2 rounded-lg border touch-target transition-colors text-left",
                      language === lang.code
                        ? "border-secondary bg-secondary/10"
                        : "border-border bg-muted/30 hover:bg-muted/50",
                    )}
                    aria-pressed={language === lang.code}
                  >
                    <span className="text-lg">{lang.flag}</span>
                    <span className="text-sm">{lang.name}</span>
                    {language === lang.code && <CheckCircle2 className="h-3 w-3 text-secondary ml-auto" />}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* About */}
      <section>
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">About</h3>
        <Card className="border-border">
          <CardContent className="p-0 divide-y divide-border">
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Info className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">App Version</span>
              </div>
              <span className="text-sm text-muted-foreground">1.0.0</span>
              </div>

            <button 
              className="w-full p-4 flex items-center justify-between touch-target hover:bg-muted/50 transition-colors"
              onClick={() => window.open('#privacy', '_blank')}
            >
              <span className="text-sm">Privacy Policy</span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button 
              className="w-full p-4 flex items-center justify-between touch-target hover:bg-muted/50 transition-colors"
              onClick={() => window.open('#terms', '_blank')}
            >
              <span className="text-sm">Terms of Service</span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button 
              className="w-full p-4 flex items-center justify-between touch-target hover:bg-muted/50 transition-colors"
              onClick={() => window.location.href = 'mailto:feedback@nordpath.app?subject=NordPath%20Feedback'}
            >
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Send Feedback</span>
              </div>
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
            </button>

            <button 
              className="w-full p-4 flex items-center justify-between touch-target hover:bg-muted/50 transition-colors"
              onClick={() => setShowResetConfirm(true)}
            >
              <div className="flex items-center gap-3">
                <RotateCcw className="h-4 w-4 text-destructive" />
                <span className="text-sm text-destructive">Reset All Settings</span>
              </div>
            </button>
          </CardContent>
        </Card>
      </section>

      {/* Footer */}
      <div className="text-center text-xs text-muted-foreground pt-4">
        <p>NordPath v1.0.0</p>
        <p className="mt-1">Made for Nordic truck drivers</p>
      </div>

      {/* Clear Cache Confirmation Modal */}
      {showClearCacheConfirm && (
        <div 
          className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowClearCacheConfirm(false)}
        >
          <div 
            className="bg-card border border-border rounded-lg p-6 max-w-sm w-full"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="font-semibold mb-2">Clear All Cached Data?</h3>
            <p className="text-sm text-muted-foreground mb-4">
              This will remove all offline data. You&apos;ll need to download routes again for offline use.
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setShowClearCacheConfirm(false)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={handleClearAllCache}
              >
                Clear Data
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Settings Confirmation Modal */}
      {showResetConfirm && (
        <div 
          className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowResetConfirm(false)}
        >
          <div 
            className="bg-card border border-border rounded-lg p-6 max-w-sm w-full"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="font-semibold mb-2">Reset All Settings?</h3>
            <p className="text-sm text-muted-foreground mb-4">
              This will reset all settings to their default values. Your data will not be affected.
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setShowResetConfirm(false)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={handleResetSettings}
              >
                Reset
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
