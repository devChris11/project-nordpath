"use client"

import { useMemo, useState, useCallback, useEffect, useRef } from "react"
import { 
  AlertTriangle, Info, AlertCircle, Mountain, ExternalLink, RefreshCw, 
  Thermometer, Wind, Eye, Droplets, MapPin, Navigation, Clock, ChevronDown, ChevronUp,
  Camera, Route, WifiOff
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useWeatherStore } from "@/stores/weatherStore"
import { useSettingsStore } from "@/stores/settingsStore"
import { useUIStore } from "@/stores/uiStore"
import { useAlertStore } from "@/stores/alertStore"
import { useOfflineStore } from "@/stores/offlineStore"
import { cn, weatherIcons, formatTemperature, formatTime, getRelativeTime, triggerHapticFeedback } from "@/lib/utils"
import type { AlertSeverity, HourlyForecast, MountainPass, RoadAlert } from "@/types"

interface WeatherConditionsProps {
  alerts?: RoadAlert[]
  onShowOnMap?: (alert: RoadAlert) => void
}

export function WeatherConditions({ alerts: propAlerts, onShowOnMap }: WeatherConditionsProps) {
  // Store state
  const currentConditions = useWeatherStore((state) => state.currentConditions)
  const roadAlerts = useWeatherStore((state) => state.roadAlerts)
  const hourlyForecast = useWeatherStore((state) => state.hourlyForecast)
  const mountainPasses = useWeatherStore((state) => state.mountainPasses)
  const lastUpdated = useWeatherStore((state) => state.lastUpdated)
  const refreshWeather = useWeatherStore((state) => state.refreshWeather)
  const temperatureUnit = useSettingsStore((state) => state.temperatureUnit)
  const navigate = useUIStore((state) => state.navigate)
  const addAlert = useAlertStore((state) => state.addAlert)
  const isOnline = useOfflineStore((state) => state.isOnline)
  
  // Local state
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [selectedForecastSlot, setSelectedForecastSlot] = useState<HourlyForecast | null>(null)
  const [expandedAlertId, setExpandedAlertId] = useState<string | null>(null)
  const alertsGeneratedRef = useRef<Set<string>>(new Set())
  
  // Use prop alerts or store alerts
  const alerts = propAlerts || roadAlerts

  // Sort alerts by severity and distance
  const sortedAlerts = useMemo(() => {
    const severityOrder: Record<AlertSeverity, number> = {
      critical: 0,
      warning: 1,
      caution: 2,
      info: 3,
    }
    return [...alerts].sort((a, b) => {
      // First by severity
      const severityDiff = severityOrder[a.severity] - severityOrder[b.severity]
      if (severityDiff !== 0) return severityDiff
      // Then by distance
      return a.distanceFromCurrent - b.distanceFromCurrent
    })
  }, [alerts])

  // Generate system alerts for severe weather
  useEffect(() => {
    alerts.forEach((alert) => {
      // Only generate alerts for warning or critical severity
      if ((alert.severity === 'warning' || alert.severity === 'critical') && 
          !alertsGeneratedRef.current.has(alert.alertId)) {
        alertsGeneratedRef.current.add(alert.alertId)
        addAlert({
          type: 'weather_warning',
          severity: alert.severity,
          title: alert.title,
          message: `${alert.description} - ${alert.recommendedAction}`,
          relatedId: alert.alertId,
        })
      }
    })
  }, [alerts, addAlert])

  // Handle refresh
  const handleRefresh = useCallback(async () => {
    triggerHapticFeedback()
    setIsRefreshing(true)
    // Simulate 1-second refresh delay
    await new Promise(resolve => setTimeout(resolve, 1000))
    refreshWeather()
    setIsRefreshing(false)
  }, [refreshWeather])

  // Handle show on map
  const handleShowOnMap = useCallback((alert: RoadAlert) => {
    triggerHapticFeedback()
    if (onShowOnMap) {
      onShowOnMap(alert)
    } else {
      // Navigate to map view
      navigate('route')
    }
  }, [onShowOnMap, navigate])

  // Handle opening webcam
  const handleOpenWebcam = useCallback((url: string) => {
    window.open(url, '_blank')
  }, [])

  // Get current hour for highlighting
  const currentHour = useMemo(() => {
    const now = new Date()
    return now.getHours()
  }, [])
  
  // Map severity for forecast
  const getSeverityFromForecast = (forecast: HourlyForecast): string => {
    switch (forecast.severity) {
      case "critical":
        return "severe"
      case "warning":
        return "poor"
      case "caution":
        return "moderate"
      default:
        return forecast.precipitationProbability > 50 ? "light" : "clear"
    }
  }
  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "clear":
        return "bg-success"
      case "light":
        return "bg-secondary"
      case "moderate":
        return "bg-warning"
      case "poor":
        return "bg-accent"
      case "severe":
        return "bg-destructive"
      default:
        return "bg-muted"
    }
  }

  const getSeverityStyles = (severity: AlertSeverity) => {
    switch (severity) {
      case "critical":
        return "border-destructive bg-destructive/10"
      case "warning":
        return "border-orange-500 bg-orange-500/10"
      case "caution":
        return "border-warning bg-warning/10"
      default:
        return "border-primary bg-primary/10"
    }
  }

  const getSeverityIcon = (severity: AlertSeverity) => {
    switch (severity) {
      case "critical":
        return <AlertCircle className="h-5 w-5 text-destructive" />
      case "warning":
        return <AlertTriangle className="h-5 w-5 text-orange-500" />
      case "caution":
        return <AlertTriangle className="h-5 w-5 text-warning" />
      default:
        return <Info className="h-5 w-5 text-primary" />
    }
  }

  const getPassStatusBadge = (status: string) => {
    switch (status) {
      case "open":
        return (
          <Badge variant="outline" className="bg-success/10 text-success border-success/30">
            ✓ Open
          </Badge>
        )
      case "chains_required":
        return (
          <Badge variant="outline" className="bg-warning/10 text-warning border-warning/30">
            ⚠️ Chains Required
          </Badge>
        )
      case "closed":
        return (
          <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/30">
            ✕ Closed
          </Badge>
        )
      default:
        return null
    }
  }

  // Road surface styling
  const getRoadSurfaceStyles = (surface: string | undefined) => {
    switch (surface) {
      case "icy":
        return { color: "text-destructive", bg: "bg-destructive/10", icon: "🧊", label: "Icy" }
      case "snow_covered":
        return { color: "text-warning", bg: "bg-warning/10", icon: "❄️", label: "Snow" }
      case "wet":
        return { color: "text-secondary", bg: "bg-secondary/10", icon: "💧", label: "Wet" }
      case "dry":
      default:
        return { color: "text-success", bg: "bg-success/10", icon: "✓", label: "Dry" }
    }
  }

  const roadSurfaceStyle = getRoadSurfaceStyles(currentConditions?.roadSurface)

  return (
    <div className="p-4 pb-24 space-y-6">
      {/* Forecast Slot Tooltip */}
      {selectedForecastSlot && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/50"
          onClick={() => setSelectedForecastSlot(null)}
        >
          <div className="bg-card border border-border rounded-lg p-4 max-w-xs w-full shadow-lg" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <span className="text-2xl">{weatherIcons[selectedForecastSlot.condition] || weatherIcons.clear}</span>
              <span className="text-xl font-bold tabular-nums">
                {temperatureUnit === "fahrenheit" 
                  ? Math.round((selectedForecastSlot.temperature * 9) / 5 + 32) 
                  : selectedForecastSlot.temperature}°{temperatureUnit === "fahrenheit" ? "F" : "C"}
              </span>
            </div>
            <p className="text-sm capitalize mb-2">{selectedForecastSlot.condition.replace("_", " ")}</p>
            <div className="space-y-1 text-xs text-muted-foreground">
              <p>Precipitation: {selectedForecastSlot.precipitationProbability}%</p>
              <p>Severity: {selectedForecastSlot.severity}</p>
            </div>
            <Button variant="outline" size="sm" className="w-full mt-3" onClick={() => setSelectedForecastSlot(null)}>
              Close
            </Button>
          </div>
        </div>
      )}

      {/* Header with Refresh */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Weather & Road Conditions</h2>
          <p className="text-sm text-muted-foreground">Route conditions for the next 12 hours</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleRefresh}
          disabled={isRefreshing || !isOnline}
          className="shrink-0"
          aria-label={isOnline ? "Refresh weather" : "Requires internet connection"}
          title={!isOnline ? "Requires internet connection" : undefined}
        >
          <RefreshCw className={cn("h-5 w-5", isRefreshing && "animate-spin", !isOnline && "opacity-50")} />
        </Button>
      </div>

      {/* Last Updated */}
      {lastUpdated && (
        <p className="text-xs text-muted-foreground -mt-4">
          Updated {getRelativeTime(lastUpdated)}
        </p>
      )}

      {/* Offline/Stale Data Warning Banner */}
      {!isOnline && lastUpdated && (
        <div className="p-3 rounded-lg bg-warning/10 border border-warning/30 flex items-start gap-3">
          <WifiOff className="h-4 w-4 text-warning shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-warning">Weather data may be outdated</p>
            <p className="text-xs text-muted-foreground">
              Last updated {getRelativeTime(lastUpdated)}. Refresh when back online.
            </p>
          </div>
        </div>
      )}

      {/* Road Surface Warning Banner */}
      {currentConditions && (currentConditions.roadSurface === 'icy' || currentConditions.roadSurface === 'snow_covered') && (
        <div className={cn(
          "p-3 rounded-lg border-l-4 flex items-center gap-3",
          currentConditions.roadSurface === 'icy' ? "bg-destructive/10 border-destructive" : "bg-warning/10 border-warning"
        )}>
          <AlertTriangle className={cn(
            "h-5 w-5 shrink-0",
            currentConditions.roadSurface === 'icy' ? "text-destructive" : "text-warning"
          )} />
          <div>
            <p className="font-medium text-sm">⚠️ Hazardous Road Conditions</p>
            <p className="text-xs text-muted-foreground">
              {currentConditions.roadSurface === 'icy' 
                ? "Road surfaces are icy. Exercise extreme caution." 
                : "Snow covered roads. Reduce speed and increase following distance."}
            </p>
          </div>
        </div>
      )}

      {/* Current Conditions Card */}
      {currentConditions && (
        <Card className="border-border">
          <CardContent className="p-4">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className="text-4xl">{weatherIcons[currentConditions.condition] || weatherIcons.clear}</span>
                <div>
                  <p className="text-3xl font-bold tabular-nums">
                    {temperatureUnit === "fahrenheit" 
                      ? Math.round((currentConditions.temperature * 9) / 5 + 32) 
                      : currentConditions.temperature}°{temperatureUnit === "fahrenheit" ? "F" : "C"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Feels like {temperatureUnit === "fahrenheit" 
                      ? Math.round((currentConditions.feelsLike * 9) / 5 + 32) 
                      : currentConditions.feelsLike}°
                  </p>
                </div>
              </div>
              <Badge 
                variant="outline" 
                className={cn("text-xs", roadSurfaceStyle.color, roadSurfaceStyle.bg)}
              >
                {roadSurfaceStyle.icon} {roadSurfaceStyle.label}
              </Badge>
            </div>

            <p className="text-sm mb-4">{currentConditions.description}</p>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-2 text-sm">
                <Wind className="h-4 w-4 text-muted-foreground" />
                <span>{currentConditions.windSpeed} km/h {currentConditions.windDirection}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Eye className="h-4 w-4 text-muted-foreground" />
                <span>{currentConditions.visibility} km</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Droplets className="h-4 w-4 text-muted-foreground" />
                <span>{currentConditions.humidity}%</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Thermometer className="h-4 w-4 text-muted-foreground" />
                <span className="capitalize">{currentConditions.condition.replace("_", " ")}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Weather Timeline */}
      <div>
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">Route Forecast</h3>
        <div className="overflow-x-auto -mx-4 px-4">
          <div className="flex gap-1 pb-2 min-w-max">
            {hourlyForecast.map((forecast, idx) => {
              const hourTime = new Date(forecast.hour)
              const forecastHour = hourTime.getHours()
              const severity = getSeverityFromForecast(forecast)
              const isCurrentHour = forecastHour === currentHour
              
              return (
                <button
                  key={idx}
                  onClick={() => setSelectedForecastSlot(forecast)}
                  className={cn(
                    "flex flex-col items-center gap-1 p-2 rounded-lg min-w-[52px] transition-colors",
                    isCurrentHour ? "bg-secondary/20 ring-2 ring-secondary" : "bg-muted/30 hover:bg-muted/50"
                  )}
                  aria-label={`${formatTime(hourTime)}: ${forecast.temperature}°C, ${forecast.condition}`}
                >
                  <span className={cn(
                    "text-xs tabular-nums",
                    isCurrentHour ? "font-bold text-secondary" : "text-muted-foreground"
                  )}>
                    {isCurrentHour ? "Now" : formatTime(hourTime)}
                  </span>
                  <span className="text-lg">{weatherIcons[forecast.condition] || weatherIcons.clear}</span>
                  <span className="text-sm font-medium tabular-nums">
                    {temperatureUnit === "fahrenheit" 
                      ? Math.round((forecast.temperature * 9) / 5 + 32) 
                      : forecast.temperature}°
                  </span>
                  {forecast.precipitationProbability > 0 && (
                    <span className="text-[10px] text-secondary tabular-nums">
                      {forecast.precipitationProbability}%
                    </span>
                  )}
                  <div className={cn("h-1.5 w-full rounded-full", getSeverityColor(severity))} aria-hidden="true" />
                </button>
              )
            })}
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <div className="h-2 w-2 rounded-full bg-success" /> Clear
          </span>
          <span className="flex items-center gap-1">
            <div className="h-2 w-2 rounded-full bg-secondary" /> Light
          </span>
          <span className="flex items-center gap-1">
            <div className="h-2 w-2 rounded-full bg-warning" /> Moderate
          </span>
          <span className="flex items-center gap-1">
            <div className="h-2 w-2 rounded-full bg-destructive" /> Severe
          </span>
        </div>
      </div>

      {/* Active Alerts */}
      <div>
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">
          Active Warnings ({sortedAlerts.length})
        </h3>
        <div className="space-y-3">
          {sortedAlerts.map((alert) => (
            <Card 
              key={alert.alertId} 
              className={cn(
                "border-l-4 overflow-hidden",
                getSeverityStyles(alert.severity),
                alert.severity === "critical" && "animate-pulse"
              )}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  {getSeverityIcon(alert.severity)}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-xl" role="img" aria-label={alert.type}>
                        {weatherIcons[alert.type]}
                      </span>
                      <h4 className="font-medium">{alert.title}</h4>
                      <Badge variant="outline" className="text-xs">
                        <MapPin className="h-3 w-3 mr-1" />
                        {alert.distanceFromCurrent} km ahead
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mb-2">{alert.description}</p>
                    
                    {/* Affected Segment */}
                    <p className="text-xs text-muted-foreground mb-2">
                      📍 {alert.affectedSegment.description}
                    </p>
                    
                    <div className="p-2 bg-muted/50 rounded text-sm">
                      <span className="font-medium">Recommended: </span>
                      {alert.recommendedAction}
                    </div>
                    
                    <div className="flex items-center justify-between mt-3 text-xs text-muted-foreground">
                      <span>Source: {alert.source}</span>
                      <span className="tabular-nums">
                        Valid until{" "}
                        {new Date(alert.validUntil).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>

                    {/* Show on Map Button */}
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3 w-full"
                      onClick={() => handleShowOnMap(alert)}
                    >
                      <Navigation className="h-4 w-4 mr-2" />
                      Show on Map
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {sortedAlerts.length === 0 && (
            <div className="text-center py-6 text-muted-foreground">
              <Info className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No active weather alerts on your route</p>
            </div>
          )}
        </div>
      </div>

      {/* Mountain Pass Status */}
      {mountainPasses.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
            <Mountain className="h-4 w-4" />
            Mountain Pass Status
          </h3>
          <div className="space-y-3">
            {mountainPasses.map((pass) => (
              <Card key={pass.passId} className="border-border">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <h4 className="font-medium">{pass.name}</h4>
                        {getPassStatusBadge(pass.status)}
                      </div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Mountain className="h-3 w-3" />
                        Elevation: {pass.elevation} m
                      </p>
                    </div>
                    {pass.webcamUrl && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="shrink-0 h-8 w-8"
                        onClick={() => handleOpenWebcam(pass.webcamUrl!)}
                        aria-label="View webcam"
                      >
                        <Camera className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  
                  <p className="text-sm text-muted-foreground mb-3">{pass.conditions}</p>
                  
                  {/* Alternative Route for Closed/Chains Required */}
                  {(pass.status === "closed" || pass.status === "chains_required") && pass.alternativeRoute && (
                    <div className={cn(
                      "p-3 rounded-lg",
                      pass.status === "closed" ? "bg-destructive/10" : "bg-warning/10"
                    )}>
                      <p className="text-sm font-medium mb-1 flex items-center gap-1">
                        <Route className="h-4 w-4" />
                        Alternative Route
                      </p>
                      <p className="text-xs text-muted-foreground mb-2">{pass.alternativeRoute.description}</p>
                      <div className="flex items-center gap-4 text-xs">
                        <span className="tabular-nums">+{pass.alternativeRoute.addedDistance} km</span>
                        <span className="tabular-nums">+{pass.alternativeRoute.addedTime} min</span>
                      </div>
                      {pass.status === "closed" && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-2 w-full"
                          onClick={() => navigate('route')}
                        >
                          <Navigation className="h-4 w-4 mr-2" />
                          Navigate Alternative
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
