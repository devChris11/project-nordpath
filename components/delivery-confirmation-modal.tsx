"use client"

import { useState, useRef, useCallback, useEffect } from "react"
import { 
  X, CheckCircle2, AlertTriangle, Camera, Trash2, RotateCcw, 
  Pen, User
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { useDeliveryStore } from "@/stores/deliveryStore"
import { useAlertStore } from "@/stores/alertStore"
import { useOfflineStore } from "@/stores/offlineStore"
import { useRouteStore } from "@/stores/routeStore"
import { cn, triggerHapticFeedback } from "@/lib/utils"
import type { DeliveryStop, DeliveryCompletionData } from "@/types"

interface DeliveryConfirmationModalProps {
  delivery: DeliveryStop
  documentsReady: boolean
  onClose: () => void
  onConfirm: (completionData: DeliveryCompletionData) => void
}

export function DeliveryConfirmationModal({ 
  delivery, 
  documentsReady,
  onClose, 
  onConfirm 
}: DeliveryConfirmationModalProps) {
  // Form state
  const [recipientName, setRecipientName] = useState("")
  const [notes, setNotes] = useState("")
  const [photo, setPhoto] = useState<string | null>(null)
  const [signature, setSignature] = useState<string | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [hasChanges, setHasChanges] = useState(false)
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)

  // Refs
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)
  const recipientInputRef = useRef<HTMLInputElement>(null)

  // Store hooks
  const completeDelivery = useDeliveryStore((state) => state.completeDelivery)
  const getNextStartableDelivery = useDeliveryStore((state) => state.getNextStartableDelivery)
  const addAlert = useAlertStore((state) => state.addAlert)
  const isOnline = useOfflineStore((state) => state.isOnline)
  const addToSyncQueue = useOfflineStore((state) => state.addToSyncQueue)
  const setNextStop = useRouteStore((state) => state.setNextStop)

  // Auto-focus recipient input
  useEffect(() => {
    recipientInputRef.current?.focus()
  }, [])

  // Track changes
  useEffect(() => {
    if (recipientName || notes || photo || signature) {
      setHasChanges(true)
    }
  }, [recipientName, notes, photo, signature])

  // Initialize canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    // Set canvas size
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * window.devicePixelRatio
    canvas.height = rect.height * window.devicePixelRatio
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio)

    // Set drawing style
    ctx.strokeStyle = "#fff"
    ctx.lineWidth = 2
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
  }, [])

  // Canvas drawing handlers
  const getCanvasCoordinates = (e: React.TouchEvent | React.MouseEvent) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }

    const rect = canvas.getBoundingClientRect()
    
    if ("touches" in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      }
    }
    
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    }
  }

  const startDrawing = (e: React.TouchEvent | React.MouseEvent) => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    setIsDrawing(true)
    const { x, y } = getCanvasCoordinates(e)
    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  const draw = (e: React.TouchEvent | React.MouseEvent) => {
    if (!isDrawing) return
    
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    const { x, y } = getCanvasCoordinates(e)
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  const stopDrawing = () => {
    if (isDrawing) {
      setIsDrawing(false)
      
      // Save signature as base64
      const canvas = canvasRef.current
      if (canvas) {
        const dataUrl = canvas.toDataURL("image/png")
        setSignature(dataUrl)
      }
    }
  }

  const clearSignature = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setSignature(null)
    triggerHapticFeedback()
  }

  // Photo capture handlers
  const handlePhotoCapture = () => {
    photoInputRef.current?.click()
  }

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      // Compress image
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement("canvas")
        const maxSize = 800
        let width = img.width
        let height = img.height

        if (width > height) {
          if (width > maxSize) {
            height *= maxSize / width
            width = maxSize
          }
        } else {
          if (height > maxSize) {
            width *= maxSize / height
            height = maxSize
          }
        }

        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext("2d")
        ctx?.drawImage(img, 0, 0, width, height)
        
        const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.7)
        setPhoto(compressedDataUrl)
        triggerHapticFeedback()
      }
      img.src = event.target?.result as string
    }
    reader.readAsDataURL(file)
  }

  const clearPhoto = () => {
    setPhoto(null)
    if (photoInputRef.current) {
      photoInputRef.current.value = ""
    }
    triggerHapticFeedback()
  }

  // Handle close with confirmation
  const handleClose = () => {
    if (hasChanges) {
      setShowDiscardConfirm(true)
    } else {
      onClose()
    }
  }

  const confirmDiscard = () => {
    setShowDiscardConfirm(false)
    onClose()
  }

  // Validate and submit
  const handleSubmit = useCallback(() => {
    // Validate required fields
    if (!recipientName.trim()) {
      setValidationError("Recipient name is required")
      recipientInputRef.current?.focus()
      return
    }

    setValidationError(null)
    triggerHapticFeedback()

    const completionData: DeliveryCompletionData = {
      completedAt: new Date().toISOString(),
      signature: signature || undefined,
      notes: notes.trim() || undefined,
      photoUrls: photo ? [photo] : undefined,
    }

    // Complete delivery in store
    completeDelivery(delivery.stopId, completionData)

    // Update next stop
    const nextDelivery = getNextStartableDelivery()
    setNextStop(nextDelivery || null)

    // Handle offline
    if (!isOnline) {
      addToSyncQueue({
        type: "delivery_update",
        payload: {
          stopId: delivery.stopId,
          status: "completed",
          completionData,
          recipientName: recipientName.trim(),
        },
      })
    }

    // Generate alert
    addAlert({
      type: "delivery_update",
      severity: "info",
      title: "Delivery Completed",
      message: `${delivery.company} delivery confirmed`,
      relatedId: delivery.stopId,
    })

    // Call parent callback
    onConfirm(completionData)
  }, [
    recipientName,
    signature,
    notes,
    photo,
    delivery,
    completeDelivery,
    getNextStartableDelivery,
    setNextStop,
    isOnline,
    addToSyncQueue,
    addAlert,
    onConfirm,
  ])

  return (
    <div
      className="fixed inset-0 z-[60] bg-background/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirmation-modal-title"
    >
      {/* Discard confirmation overlay */}
      {showDiscardConfirm && (
        <div className="absolute inset-0 z-10 bg-background/80 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-lg p-6 max-w-sm w-full space-y-4">
            <h3 className="font-semibold">Discard changes?</h3>
            <p className="text-sm text-muted-foreground">
              You have unsaved changes. Are you sure you want to close?
            </p>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                className="flex-1 bg-transparent"
                onClick={() => setShowDiscardConfirm(false)}
              >
                Cancel
              </Button>
              <Button 
                variant="destructive" 
                className="flex-1"
                onClick={confirmDiscard}
              >
                Discard
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 h-[90vh] bg-card rounded-t-2xl border-t border-border overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 id="confirmation-modal-title" className="text-lg font-semibold">
            Confirm Delivery
          </h2>
          <Button variant="ghost" size="icon" onClick={handleClose} className="touch-target" aria-label="Close modal">
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Delivery info summary */}
          <div className="p-3 bg-muted/50 rounded-lg">
            <p className="font-medium">{delivery.company}</p>
            <p className="text-sm text-muted-foreground">{delivery.city}</p>
          </div>

          {/* Document warning */}
          {!documentsReady && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg flex items-start gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-amber-500">Documents not ready</p>
                <p className="text-xs text-muted-foreground">
                  Not all required documents were marked as ready. Continue anyway?
                </p>
              </div>
            </div>
          )}

          {/* Recipient Name Input */}
          <div>
            <label className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-2">
              <User className="h-4 w-4" />
              Recipient Name <span className="text-destructive">*</span>
            </label>
            <input
              ref={recipientInputRef}
              type="text"
              value={recipientName}
              onChange={(e) => {
                setRecipientName(e.target.value)
                if (validationError) setValidationError(null)
              }}
              placeholder="Name of person receiving delivery"
              className={cn(
                "w-full px-3 py-2 bg-muted/50 border rounded-lg text-sm",
                "focus:outline-none focus:ring-2 focus:ring-primary",
                validationError ? "border-destructive" : "border-border"
              )}
            />
            {validationError && (
              <p className="text-xs text-destructive mt-1">{validationError}</p>
            )}
          </div>

          {/* Signature Capture */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Pen className="h-4 w-4" />
                Signature
                <Badge variant="outline" className="text-xs">Recommended</Badge>
              </label>
              {signature && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearSignature}
                  className="text-xs"
                >
                  <Trash2 className="h-3 w-3 mr-1" />
                  Clear
                </Button>
              )}
            </div>
            <div className={cn(
              "relative border-2 border-dashed rounded-lg overflow-hidden",
              signature ? "border-success/50 bg-success/5" : "border-border"
            )}>
              <canvas
                ref={canvasRef}
                className="w-full h-32 touch-none cursor-crosshair"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
              />
              {!signature && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="text-sm text-muted-foreground">Sign here</span>
                </div>
              )}
              {signature && (
                <div className="absolute top-2 right-2">
                  <CheckCircle2 className="h-4 w-4 text-success" />
                </div>
              )}
            </div>
          </div>

          {/* Photo Capture */}
          <div>
            <label className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-2">
              <Camera className="h-4 w-4" />
              Photo Evidence
              <Badge variant="outline" className="text-xs">Optional</Badge>
            </label>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoChange}
              className="hidden"
            />
            {photo ? (
              <div className="relative">
                <img 
                  src={photo} 
                  alt="Delivery photo" 
                  className="w-full h-48 object-cover rounded-lg"
                />
                <div className="absolute top-2 right-2 flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handlePhotoCapture}
                  >
                    <RotateCcw className="h-3 w-3 mr-1" />
                    Retake
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={clearPhoto}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ) : (
              <button
                onClick={handlePhotoCapture}
                className="w-full h-32 border-2 border-dashed border-border rounded-lg flex flex-col items-center justify-center gap-2 touch-target hover:bg-muted/50 transition-colors"
              >
                <Camera className="h-8 w-8 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Tap to take photo</span>
              </button>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="text-sm font-medium text-muted-foreground mb-2 block">
              Notes
              <span className="text-xs text-muted-foreground ml-2">
                ({notes.length}/500)
              </span>
            </label>
            <Textarea
              placeholder="Any notes about this delivery..."
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, 500))}
              rows={3}
              className="resize-none"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="p-4 border-t border-border space-y-2 safe-bottom">
          <Button
            className="w-full touch-target bg-success hover:bg-success/90 text-success-foreground"
            onClick={handleSubmit}
          >
            <CheckCircle2 className="h-4 w-4 mr-2" />
            Confirm Delivery
          </Button>
          <Button
            variant="outline"
            className="w-full touch-target bg-transparent"
            onClick={handleClose}
          >
            Cancel
          </Button>
        </div>
      </div>
    </div>
  )
}
