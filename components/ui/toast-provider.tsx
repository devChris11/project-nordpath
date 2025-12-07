"use client"

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react"
import { X, CheckCircle2, AlertTriangle, Info, AlertCircle, Wifi, WifiOff } from "lucide-react"
import { cn } from "@/lib/utils"

export type ToastType = "info" | "success" | "warning" | "error"

export interface Toast {
  id: string
  type: ToastType
  message: string
  title?: string
  duration?: number
  action?: {
    label: string
    onClick: () => void
  }
}

interface ToastContextType {
  toasts: Toast[]
  showToast: (message: string, type?: ToastType, options?: { title?: string; duration?: number; action?: Toast["action"] }) => void
  dismissToast: (id: string) => void
  clearAllToasts: () => void
}

const ToastContext = createContext<ToastContextType | undefined>(undefined)

let toastId = 0

export function useGlobalToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error("useGlobalToast must be used within a ToastProvider")
  }
  return context
}

const toastIcons = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertCircle,
}

const toastStyles = {
  info: "bg-blue-500/10 border-blue-500 text-blue-500",
  success: "bg-success/10 border-success text-success",
  warning: "bg-warning/10 border-warning text-warning",
  error: "bg-destructive/10 border-destructive text-destructive",
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const Icon = toastIcons[toast.type]

  useEffect(() => {
    if (toast.duration && toast.duration > 0) {
      const timer = setTimeout(onDismiss, toast.duration)
      return () => clearTimeout(timer)
    }
  }, [toast.duration, onDismiss])

  return (
    <div
      className={cn(
        "flex items-start gap-3 p-4 rounded-lg border shadow-lg animate-in slide-in-from-bottom-4 fade-in duration-300",
        "bg-card border-border"
      )}
      role="alert"
      aria-live="polite"
    >
      <Icon className={cn("h-5 w-5 shrink-0 mt-0.5", toastStyles[toast.type].split(" ").pop())} />
      <div className="flex-1 min-w-0">
        {toast.title && (
          <p className="font-medium text-sm">{toast.title}</p>
        )}
        <p className={cn("text-sm", toast.title ? "text-muted-foreground" : "")}>{toast.message}</p>
        {toast.action && (
          <button
            onClick={toast.action.onClick}
            className="mt-2 text-sm font-medium text-secondary hover:text-secondary/80 transition-colors"
          >
            {toast.action.label}
          </button>
        )}
      </div>
      <button
        onClick={onDismiss}
        className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id))
  }, [])

  const showToast = useCallback(
    (
      message: string,
      type: ToastType = "info",
      options?: { title?: string; duration?: number; action?: Toast["action"] }
    ) => {
      const id = `toast-${++toastId}`
      const newToast: Toast = {
        id,
        type,
        message,
        title: options?.title,
        duration: options?.duration ?? 5000,
        action: options?.action,
      }

      setToasts((prev) => [...prev, newToast])
    },
    []
  )

  const clearAllToasts = useCallback(() => {
    setToasts([])
  }, [])

  return (
    <ToastContext.Provider value={{ toasts, showToast, dismissToast, clearAllToasts }}>
      {children}
      {/* Toast Container */}
      <div
        className="fixed bottom-24 left-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none"
        aria-label="Notifications"
      >
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto">
            <ToastItem toast={toast} onDismiss={() => dismissToast(toast.id)} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

// Network status toast helper hook
export function useNetworkToasts() {
  const { showToast } = useGlobalToast()

  const showOfflineToast = useCallback(() => {
    showToast("You're offline - changes will sync when reconnected", "warning", {
      title: "Connection Lost",
      duration: 5000,
    })
  }, [showToast])

  const showOnlineToast = useCallback(() => {
    showToast("Back online", "success", {
      title: "Connected",
      duration: 3000,
    })
  }, [showToast])

  const showSyncStartToast = useCallback((count: number) => {
    showToast(`Syncing ${count} pending change${count !== 1 ? "s" : ""}...`, "info", {
      duration: 2000,
    })
  }, [showToast])

  const showSyncCompleteToast = useCallback(() => {
    showToast("All changes synced successfully", "success", {
      duration: 3000,
    })
  }, [showToast])

  const showSyncErrorToast = useCallback((failedCount: number) => {
    showToast(`${failedCount} change${failedCount !== 1 ? "s" : ""} failed to sync`, "error", {
      title: "Sync Error",
      duration: 5000,
      action: {
        label: "Retry",
        onClick: () => {
          // This will be handled by the sync manager
          window.dispatchEvent(new CustomEvent("retry-sync"))
        },
      },
    })
  }, [showToast])

  return {
    showOfflineToast,
    showOnlineToast,
    showSyncStartToast,
    showSyncCompleteToast,
    showSyncErrorToast,
  }
}
