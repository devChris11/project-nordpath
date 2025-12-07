"use client"

import { useState, useCallback } from "react"
import { Cloud, CloudSnow, Sun, Snowflake, CloudRain, CloudFog, Wifi, WifiOff, RefreshCw } from "lucide-react"
import { useCurrentTime } from "@/hooks"
import { useSyncManager } from "@/hooks/useSyncManager"
import { useWeatherStore } from "@/stores/weatherStore"
import { useOfflineStore } from "@/stores/offlineStore"
import { useUIStore } from "@/stores/uiStore"
import { useSettingsStore } from "@/stores/settingsStore"
import { formatTemperature, getRelativeTime, triggerHapticFeedback } from "@/lib/utils"
import { SyncStatusModal } from "@/components/sync-status-modal"
import type { WeatherCondition } from "@/types"

interface HeaderProps {
  onWeatherClick?: () => void
}

// Weather icon component based on condition
function WeatherIcon({ condition }: { condition: WeatherCondition }) {
  switch (condition) {
    case "snow":
    case "light_snow":
    case "heavy_snow":
      return <CloudSnow className="h-4 w-4 text-secondary" aria-hidden="true" />
    case "rain":
    case "light_rain":
      return <CloudRain className="h-4 w-4 text-blue-400" aria-hidden="true" />
    case "cloudy":
    case "partly_cloudy":
      return <Cloud className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
    case "fog":
      return <CloudFog className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
    case "ice":
      return <Snowflake className="h-4 w-4 text-cyan-400" aria-hidden="true" />
    case "clear":
    default:
      return <Sun className="h-4 w-4 text-warning" aria-hidden="true" />
  }
}

export function Header({ onWeatherClick }: HeaderProps) {
  const { time, date } = useCurrentTime()
  const [showSyncModal, setShowSyncModal] = useState(false)
  
  // Store state
  const currentConditions = useWeatherStore((state) => state.currentConditions)
  const isOnline = useOfflineStore((state) => state.isOnline)
  const lastSyncTimestamp = useOfflineStore((state) => state.lastSyncTimestamp)
  const pendingSync = useOfflineStore((state) => state.pendingSync)
  const navigate = useUIStore((state) => state.navigate)
  const temperatureUnit = useSettingsStore((state) => state.temperatureUnit)

  // Sync manager
  const { isSyncing, progress, triggerSync, retryFailedItems, failedItemsCount } = useSyncManager()

  // Determine sync status
  const getSyncStatus = useCallback(() => {
    if (!isOnline) return "offline"
    if (isSyncing) return "syncing"
    if (pendingSync.length > 0) return "pending"
    return "synced"
  }, [isOnline, isSyncing, pendingSync.length])

  const syncStatus = getSyncStatus()

  // Handle weather badge click
  const handleWeatherClick = useCallback(() => {
    triggerHapticFeedback()
    if (onWeatherClick) {
      onWeatherClick()
    } else {
      navigate("weather")
    }
  }, [navigate, onWeatherClick])

  // Handle sync status click
  const handleSyncClick = useCallback(() => {
    triggerHapticFeedback()
    setShowSyncModal(true)
  }, [])

  // Check for road surface warning
  const hasRoadWarning = currentConditions?.roadSurface === "icy" || currentConditions?.roadSurface === "snow_covered"

  // Get tooltip text
  const getTooltipText = useCallback(() => {
    switch (syncStatus) {
      case "offline":
        return `Offline mode${lastSyncTimestamp ? ` - Last sync: ${getRelativeTime(lastSyncTimestamp)}` : ""}`
      case "syncing":
        return "Syncing changes..."
      case "pending":
        return `Syncing ${pendingSync.length} change${pendingSync.length !== 1 ? "s" : ""}...`
      default:
        return "All changes synced"
    }
  }, [syncStatus, lastSyncTimestamp, pendingSync.length])

  return (
    <>
    <header className="px-4 pt-4 pb-3 bg-card border-b border-border">
      <div className="flex items-start justify-between">
        <div>
          <time className="text-4xl font-semibold tracking-tight tabular-nums" aria-label="Current time">
            {time}
          </time>
          <p className="text-sm text-muted-foreground mt-0.5">{date}</p>
        </div>

        <div className="flex items-center gap-3">
          {/* Weather Badge */}
          <button
            onClick={handleWeatherClick}
            className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-full hover:bg-muted/80 transition-colors touch-target"
            aria-label="View weather conditions"
          >
            {currentConditions ? (
              <>
                <WeatherIcon condition={currentConditions.condition} />
                <span className="text-sm font-medium tabular-nums">
                  {formatTemperature(currentConditions.temperature, temperatureUnit)}
                </span>
                {hasRoadWarning && (
                  <span 
                    className="text-xs px-1.5 py-0.5 bg-warning/20 text-warning rounded font-medium" 
                    aria-label="Road surface warning"
                  >
                    {currentConditions.roadSurface === "icy" ? "ICE" : "SNOW"}
                  </span>
                )}
              </>
            ) : (
              <>
                <Cloud className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <span className="text-sm font-medium">--°C</span>
              </>
            )}
          </button>

          {/* Sync Status */}
          <div className="relative">
            <button
              onClick={handleSyncClick}
              className="flex items-center gap-1.5 p-1.5 rounded-full hover:bg-muted transition-colors touch-target"
              role="status"
                aria-label={getTooltipText()}
                title={getTooltipText()}
            >
              {syncStatus === "synced" && (
                <>
                  <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
                  <Wifi className="h-4 w-4 text-success" aria-hidden="true" />
                </>
              )}
                {(syncStatus === "syncing" || syncStatus === "pending") && (
                <>
                  <span className="h-2 w-2 rounded-full bg-warning animate-pulse" aria-hidden="true" />
                    {isSyncing ? (
                  <RefreshCw className="h-4 w-4 text-warning animate-spin" aria-hidden="true" />
                    ) : (
                      <Wifi className="h-4 w-4 text-warning" aria-hidden="true" />
                    )}
                </>
              )}
              {syncStatus === "offline" && (
                <>
                  <span className="h-2 w-2 rounded-full bg-destructive" aria-hidden="true" />
                  <WifiOff className="h-4 w-4 text-destructive" aria-hidden="true" />
                </>
              )}
                {/* Failed items indicator */}
                {failedItemsCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center font-medium">
                    {failedItemsCount}
                  </span>
                )}
              </button>
          </div>
        </div>
      </div>
    </header>

      {/* Sync Status Modal */}
      <SyncStatusModal
        isOpen={showSyncModal}
        onClose={() => setShowSyncModal(false)}
        isSyncing={isSyncing}
        progress={progress}
        onSyncNow={triggerSync}
        onRetryFailed={retryFailedItems}
      />
    </>
  )
}
