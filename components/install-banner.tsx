"use client"

import { useState } from "react"
import { X, Download, Share } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useInstallPrompt } from "@/hooks"
import { cn, triggerHapticFeedback } from "@/lib/utils"

export function InstallBanner() {
  const { shouldShowBanner, isIOS, showPrompt, dismissPrompt } = useInstallPrompt()
  const [isVisible, setIsVisible] = useState(true)
  const [showIOSInstructions, setShowIOSInstructions] = useState(false)

  if (!shouldShowBanner || !isVisible) return null

  const handleInstall = async () => {
    triggerHapticFeedback()
    
    if (isIOS) {
      setShowIOSInstructions(true)
    } else {
      const installed = await showPrompt()
      if (installed) {
        setIsVisible(false)
      }
    }
  }

  const handleDismiss = () => {
    triggerHapticFeedback()
    dismissPrompt()
    setIsVisible(false)
  }

  return (
    <>
      {/* Install Banner */}
      <div
        className={cn(
          "fixed bottom-24 left-4 right-4 z-50 bg-card border border-border rounded-lg shadow-lg p-4",
          "animate-in slide-in-from-bottom-4 fade-in duration-300"
        )}
      >
        <button
          onClick={handleDismiss}
          className="absolute top-2 right-2 text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3 pr-6">
          <div className="h-10 w-10 bg-secondary/20 rounded-lg flex items-center justify-center shrink-0">
            <Download className="h-5 w-5 text-secondary" />
          </div>

          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm">Add NordPath to Home Screen</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Quick access even when offline
            </p>
          </div>
        </div>

        <div className="flex gap-2 mt-3">
          <Button variant="default" size="sm" onClick={handleInstall} className="flex-1">
            {isIOS ? "How to Install" : "Install"}
          </Button>
          <Button variant="outline" size="sm" onClick={handleDismiss}>
            Not Now
          </Button>
        </div>
      </div>

      {/* iOS Instructions Modal */}
      {showIOSInstructions && (
        <div
          className="fixed inset-0 z-[60] bg-background/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowIOSInstructions(false)}
        >
          <div
            className="bg-card border border-border rounded-lg p-6 max-w-sm w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-semibold text-lg mb-4">Install NordPath on iOS</h3>

            <ol className="space-y-4">
              <li className="flex items-start gap-3">
                <span className="h-6 w-6 bg-secondary/20 rounded-full flex items-center justify-center text-xs font-medium shrink-0">
                  1
                </span>
                <div>
                  <p className="text-sm font-medium">Tap the Share button</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    <Share className="h-3 w-3 inline mr-1" />
                    Located at the bottom of Safari
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="h-6 w-6 bg-secondary/20 rounded-full flex items-center justify-center text-xs font-medium shrink-0">
                  2
                </span>
                <div>
                  <p className="text-sm font-medium">Scroll down and tap</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    &quot;Add to Home Screen&quot;
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="h-6 w-6 bg-secondary/20 rounded-full flex items-center justify-center text-xs font-medium shrink-0">
                  3
                </span>
                <div>
                  <p className="text-sm font-medium">Tap Add</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    NordPath will appear on your home screen
                  </p>
                </div>
              </li>
            </ol>

            <Button
              variant="outline"
              className="w-full mt-6"
              onClick={() => setShowIOSInstructions(false)}
            >
              Got it
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
