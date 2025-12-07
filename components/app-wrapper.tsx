"use client"

import { useEffect, type ReactNode } from "react"
import { ToastProvider, useGlobalToast, useNetworkToasts } from "@/components/ui/toast-provider"
import { InstallBanner } from "@/components/install-banner"
import { useServiceWorker } from "@/hooks/useServiceWorker"
import { useTheme } from "@/hooks/useTheme"
import { useOfflineStore } from "@/stores/offlineStore"
import { useSyncManager } from "@/hooks/useSyncManager"

// Update notification component
function UpdateNotification() {
  const { isUpdateAvailable, updateServiceWorker } = useServiceWorker()
  const { showToast } = useGlobalToast()

  useEffect(() => {
    if (isUpdateAvailable) {
      showToast("A new version is available", "info", {
        title: "Update Available",
        duration: 0, // Don't auto-dismiss
        action: {
          label: "Refresh",
          onClick: updateServiceWorker,
        },
      })
    }
  }, [isUpdateAvailable, showToast, updateServiceWorker])

  return null
}

// Network status monitor
function NetworkStatusMonitor() {
  const { showOfflineToast, showOnlineToast, showSyncStartToast, showSyncCompleteToast, showSyncErrorToast } =
    useNetworkToasts()
  const isOnline = useOfflineStore((state) => state.isOnline)
  const pendingSync = useOfflineStore((state) => state.pendingSync)

  // Use sync manager with toast callbacks
  useSyncManager({
    onSyncStart: (count) => showSyncStartToast(count),
    onSyncComplete: () => showSyncCompleteToast(),
    onSyncError: (failedCount) => showSyncErrorToast(failedCount),
  })

  // Track previous online status for change detection
  useEffect(() => {
    let prevOnline = isOnline
    
    const checkOnlineStatus = () => {
      const currentOnline = useOfflineStore.getState().isOnline
      
      if (!prevOnline && currentOnline) {
        showOnlineToast()
      } else if (prevOnline && !currentOnline) {
        showOfflineToast()
      }
      
      prevOnline = currentOnline
    }

    // Poll for status changes (the store updates from window events)
    const interval = setInterval(checkOnlineStatus, 1000)
    
    return () => clearInterval(interval)
  }, [showOfflineToast, showOnlineToast])

  return null
}

// Theme initializer
function ThemeInitializer() {
  // This hook handles theme initialization and auto-detection
  useTheme()
  return null
}

// Main app wrapper content
function AppWrapperContent({ children }: { children: ReactNode }) {
  return (
    <>
      <ThemeInitializer />
      <NetworkStatusMonitor />
      <UpdateNotification />
      {children}
      <InstallBanner />
    </>
  )
}

// Main app wrapper with providers
export function AppWrapper({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <AppWrapperContent>{children}</AppWrapperContent>
    </ToastProvider>
  )
}
