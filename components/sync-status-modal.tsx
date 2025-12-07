"use client"

import { useMemo } from "react"
import { X, Wifi, WifiOff, RefreshCw, Clock, CheckCircle2, AlertTriangle, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { useOfflineStore } from "@/stores/offlineStore"
import { cn, getRelativeTime, triggerHapticFeedback } from "@/lib/utils"
import type { SyncQueueItem } from "@/types"

interface SyncStatusModalProps {
  isOpen: boolean
  onClose: () => void
  isSyncing: boolean
  progress: number
  onSyncNow: () => void
  onRetryFailed: () => void
}

// Map sync item types to human-readable labels
const syncItemTypeLabels: Record<SyncQueueItem["type"], string> = {
  delivery_update: "Delivery Update",
  issue_report: "Issue Report",
  document_toggle: "Document Change",
  settings_change: "Settings Change",
}

export function SyncStatusModal({
  isOpen,
  onClose,
  isSyncing,
  progress,
  onSyncNow,
  onRetryFailed,
}: SyncStatusModalProps) {
  // Store state
  const isOnline = useOfflineStore((state) => state.isOnline)
  const lastSyncTimestamp = useOfflineStore((state) => state.lastSyncTimestamp)
  const pendingSync = useOfflineStore((state) => state.pendingSync)
  const removeFromSyncQueue = useOfflineStore((state) => state.removeFromSyncQueue)
  const clearSyncQueue = useOfflineStore((state) => state.clearSyncQueue)

  // Categorize items
  const { pendingItems, failedItems } = useMemo(() => {
    const pending: SyncQueueItem[] = []
    const failed: SyncQueueItem[] = []

    pendingSync.forEach((item) => {
      if (item.retryCount >= 3) {
        failed.push(item)
      } else {
        pending.push(item)
      }
    })

    return { pendingItems: pending, failedItems: failed }
  }, [pendingSync])

  // Handle dismiss individual failed item
  const handleDismissItem = (itemId: string) => {
    triggerHapticFeedback()
    removeFromSyncQueue(itemId)
  }

  // Handle clear all failed
  const handleClearAllFailed = () => {
    triggerHapticFeedback()
    failedItems.forEach((item) => removeFromSyncQueue(item.id))
  }

  // Handle sync now
  const handleSyncNow = () => {
    triggerHapticFeedback()
    onSyncNow()
  }

  // Handle retry failed
  const handleRetryFailed = () => {
    triggerHapticFeedback()
    onRetryFailed()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div
        className="fixed inset-x-4 top-20 max-h-[80vh] overflow-auto rounded-lg bg-card border border-border shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-card border-b border-border p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {isOnline ? (
              <Wifi className="h-5 w-5 text-success" />
            ) : (
              <WifiOff className="h-5 w-5 text-destructive" />
            )}
            <div>
              <h2 className="font-semibold">{isOnline ? "Online" : "Offline Mode"}</h2>
              <p className="text-xs text-muted-foreground">
                {isOnline ? "Connected to server" : "Changes saved locally"}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="p-4 space-y-4">
          {/* Sync Progress */}
          {isSyncing && (
            <Card className="border-secondary">
              <CardContent className="p-4">
                <div className="flex items-center gap-3 mb-3">
                  <RefreshCw className="h-5 w-5 text-secondary animate-spin" />
                  <span className="font-medium">Syncing changes...</span>
                </div>
                <Progress value={progress} className="h-2" />
                <p className="text-xs text-muted-foreground mt-2">{progress}% complete</p>
              </CardContent>
            </Card>
          )}

          {/* Last Sync Info */}
          <div className="flex items-center justify-between py-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="h-4 w-4" />
              <span>Last synced:</span>
            </div>
            <span className="text-sm font-medium">
              {lastSyncTimestamp ? getRelativeTime(lastSyncTimestamp) : "Never"}
            </span>
          </div>

          {/* Pending Changes */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium">
                Pending Changes ({pendingItems.length})
              </h3>
              {isOnline && pendingItems.length > 0 && !isSyncing && (
                <Button variant="outline" size="sm" onClick={handleSyncNow}>
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Sync Now
                </Button>
              )}
            </div>

            {pendingItems.length === 0 ? (
              <div className="py-4 text-center text-muted-foreground text-sm">
                <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-success/50" />
                <p>All changes synced</p>
              </div>
            ) : (
              <div className="space-y-2">
                {pendingItems.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {syncItemTypeLabels[item.type] || item.type}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {getRelativeTime(item.timestamp)}
                        {item.retryCount > 0 && (
                          <span className="ml-2 text-warning">
                            (Retry {item.retryCount}/3)
                          </span>
                        )}
                      </p>
                    </div>
                    {isSyncing && (
                      <RefreshCw className="h-4 w-4 text-secondary animate-spin" />
                    )}
                  </div>
                ))}
                {pendingItems.length > 5 && (
                  <p className="text-xs text-muted-foreground text-center py-2">
                    +{pendingItems.length - 5} more pending
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Failed Items */}
          {failedItems.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium text-destructive flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Failed ({failedItems.length})
                </h3>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleRetryFailed}
                    disabled={!isOnline}
                  >
                    <RefreshCw className="h-3 w-3 mr-1" />
                    Retry All
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleClearAllFailed}
                    className="text-destructive border-destructive/30"
                  >
                    <Trash2 className="h-3 w-3 mr-1" />
                    Clear
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                {failedItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 bg-destructive/10 rounded-lg"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {syncItemTypeLabels[item.type] || item.type}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {getRelativeTime(item.timestamp)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDismissItem(item.id)}
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      aria-label="Dismiss"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Offline Mode Info */}
          {!isOnline && (
            <div className="p-3 bg-warning/10 rounded-lg">
              <p className="text-sm text-warning">
                <AlertTriangle className="h-4 w-4 inline mr-2" />
                You&apos;re offline. Changes will sync automatically when you reconnect.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
