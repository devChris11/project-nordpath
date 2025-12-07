"use client"

import { useState, useRef, useCallback, useEffect } from "react"
import { 
  X, AlertTriangle, Camera, Trash2, RotateCcw, Phone, CheckCircle2,
  ChevronDown
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { useDeliveryStore } from "@/stores/deliveryStore"
import { useAlertStore } from "@/stores/alertStore"
import { useOfflineStore } from "@/stores/offlineStore"
import { cn, triggerHapticFeedback } from "@/lib/utils"
import { ISSUE_TYPES, type IssueType } from "@/lib/delivery-utils"
import type { DeliveryStop, DeliveryIssueData } from "@/types"

interface IssueReportModalProps {
  delivery: DeliveryStop
  onClose: () => void
  onSubmit: (issueData: DeliveryIssueData) => void
}

export function IssueReportModal({ 
  delivery, 
  onClose, 
  onSubmit 
}: IssueReportModalProps) {
  // Form state
  const [issueType, setIssueType] = useState<IssueType | "">("")
  const [description, setDescription] = useState("")
  const [photo, setPhoto] = useState<string | null>(null)
  const [contactAttempted, setContactAttempted] = useState(false)
  const [contactTimestamp, setContactTimestamp] = useState<string | null>(null)
  const [contactNotes, setContactNotes] = useState("")
  const [hasChanges, setHasChanges] = useState(false)
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false)
  const [validationErrors, setValidationErrors] = useState<{
    type?: string
    description?: string
  }>({})
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)

  // Refs
  const photoInputRef = useRef<HTMLInputElement>(null)
  const descriptionRef = useRef<HTMLTextAreaElement>(null)

  // Store hooks
  const reportIssue = useDeliveryStore((state) => state.reportIssue)
  const addAlert = useAlertStore((state) => state.addAlert)
  const isOnline = useOfflineStore((state) => state.isOnline)
  const addToSyncQueue = useOfflineStore((state) => state.addToSyncQueue)

  // Track changes
  useEffect(() => {
    if (issueType || description || photo || contactAttempted) {
      setHasChanges(true)
    }
  }, [issueType, description, photo, contactAttempted])

  // Character count
  const descriptionLength = description.length
  const MIN_DESCRIPTION = 20
  const MAX_DESCRIPTION = 1000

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

  // Handle phone call and track timestamp
  const handleCallContact = () => {
    window.open(`tel:${delivery.contactPhone}`)
    setContactAttempted(true)
    setContactTimestamp(new Date().toISOString())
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

  // Validate form
  const validateForm = (): boolean => {
    const errors: typeof validationErrors = {}

    if (!issueType) {
      errors.type = "Please select an issue type"
    }

    if (description.length < MIN_DESCRIPTION) {
      errors.description = `Description must be at least ${MIN_DESCRIPTION} characters`
    }

    setValidationErrors(errors)
    return Object.keys(errors).length === 0
  }

  // Submit handler
  const handleSubmit = useCallback(() => {
    if (!validateForm()) {
      // Focus first error field
      if (validationErrors.type) {
        setIsDropdownOpen(true)
      } else if (validationErrors.description) {
        descriptionRef.current?.focus()
      }
      return
    }

    triggerHapticFeedback()

    const issueData: DeliveryIssueData = {
      reportedAt: new Date().toISOString(),
      issueType: ISSUE_TYPES.find(t => t.value === issueType)?.label || issueType,
      description: description.trim(),
      photoUrls: photo ? [photo] : undefined,
    }

    // Report issue in store
    reportIssue(delivery.stopId, issueData)

    // Handle offline
    if (!isOnline) {
      addToSyncQueue({
        type: "issue_report",
        payload: {
          stopId: delivery.stopId,
          issueData,
          contactAttempted,
          contactTimestamp,
          contactNotes: contactNotes.trim() || undefined,
        },
      })
    }

    // Generate alert
    addAlert({
      type: "delivery_update",
      severity: "warning",
      title: "Delivery Issue Reported",
      message: `${ISSUE_TYPES.find(t => t.value === issueType)?.label || issueType} at ${delivery.company}`,
      relatedId: delivery.stopId,
    })

    // Call parent callback
    onSubmit(issueData)
  }, [
    issueType,
    description,
    photo,
    contactAttempted,
    contactTimestamp,
    contactNotes,
    delivery,
    reportIssue,
    isOnline,
    addToSyncQueue,
    addAlert,
    onSubmit,
    validationErrors,
  ])

  // Get selected issue label
  const selectedIssueLabel = ISSUE_TYPES.find(t => t.value === issueType)?.label

  return (
    <div
      className="fixed inset-0 z-[60] bg-background/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-modal-title"
    >
      {/* Discard confirmation overlay */}
      {showDiscardConfirm && (
        <div className="absolute inset-0 z-10 bg-background/80 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-lg p-6 max-w-sm w-full space-y-4">
            <h3 className="font-semibold">Discard report?</h3>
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
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            <h2 id="issue-modal-title" className="text-lg font-semibold">
              Report Issue
            </h2>
          </div>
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

          {/* Issue Type Dropdown */}
          <div>
            <label className="text-sm font-medium text-muted-foreground mb-2 block">
              Issue Type <span className="text-destructive">*</span>
            </label>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className={cn(
                  "w-full px-3 py-2 bg-muted/50 border rounded-lg text-sm text-left",
                  "flex items-center justify-between",
                  "focus:outline-none focus:ring-2 focus:ring-primary",
                  validationErrors.type ? "border-destructive" : "border-border"
                )}
              >
                <span className={selectedIssueLabel ? "" : "text-muted-foreground"}>
                  {selectedIssueLabel || "Select issue type"}
                </span>
                <ChevronDown className={cn(
                  "h-4 w-4 text-muted-foreground transition-transform",
                  isDropdownOpen && "transform rotate-180"
                )} />
              </button>
              
              {isDropdownOpen && (
                <div className="absolute z-10 w-full mt-1 bg-card border border-border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                  {ISSUE_TYPES.map((type) => (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() => {
                        setIssueType(type.value)
                        setIsDropdownOpen(false)
                        if (validationErrors.type) {
                          setValidationErrors(prev => ({ ...prev, type: undefined }))
                        }
                      }}
                      className={cn(
                        "w-full px-3 py-2 text-sm text-left hover:bg-muted/50 transition-colors",
                        issueType === type.value && "bg-primary/10 text-primary"
                      )}
                    >
                      {type.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {validationErrors.type && (
              <p className="text-xs text-destructive mt-1">{validationErrors.type}</p>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="text-sm font-medium text-muted-foreground mb-2 block">
              Describe the issue <span className="text-destructive">*</span>
              <span className={cn(
                "text-xs ml-2",
                descriptionLength < MIN_DESCRIPTION ? "text-destructive" : "text-muted-foreground"
              )}>
                ({descriptionLength}/{MAX_DESCRIPTION})
              </span>
            </label>
            <Textarea
              ref={descriptionRef}
              placeholder="Please provide details about what happened..."
              value={description}
              onChange={(e) => {
                setDescription(e.target.value.slice(0, MAX_DESCRIPTION))
                if (validationErrors.description && e.target.value.length >= MIN_DESCRIPTION) {
                  setValidationErrors(prev => ({ ...prev, description: undefined }))
                }
              }}
              rows={4}
              className={cn(
                "resize-none",
                validationErrors.description && "border-destructive"
              )}
            />
            {validationErrors.description && (
              <p className="text-xs text-destructive mt-1">{validationErrors.description}</p>
            )}
            {descriptionLength < MIN_DESCRIPTION && !validationErrors.description && (
              <p className="text-xs text-muted-foreground mt-1">
                Minimum {MIN_DESCRIPTION} characters required
              </p>
            )}
          </div>

          {/* Photo Evidence */}
          <div>
            <label className="text-sm font-medium text-muted-foreground mb-2 block">
              Photo evidence (optional)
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
                  alt="Issue photo" 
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

          {/* Contact Attempt Section */}
          <div className="space-y-3">
            <label className={cn(
              "flex items-center gap-3 p-3 rounded-lg border touch-target cursor-pointer transition-colors",
              contactAttempted
                ? "bg-primary/10 border-primary/30"
                : "bg-muted/30 border-border hover:bg-muted/50"
            )}>
              <Checkbox
                checked={contactAttempted}
                onCheckedChange={(checked) => setContactAttempted(checked === true)}
              />
              <span className="text-sm font-medium">I attempted to contact the recipient</span>
              {contactAttempted && <CheckCircle2 className="h-4 w-4 text-primary ml-auto" />}
            </label>

            {contactAttempted && (
              <div className="ml-4 space-y-3 border-l-2 border-border pl-4">
                {/* Quick call button */}
                <Button
                  variant="outline"
                  className="w-full justify-start touch-target bg-transparent"
                  onClick={handleCallContact}
                >
                  <Phone className="h-4 w-4 mr-2" />
                  Call {delivery.contactPhone}
                </Button>

                {/* Contact timestamp */}
                {contactTimestamp && (
                  <p className="text-xs text-muted-foreground">
                    Last call attempt: {new Date(contactTimestamp).toLocaleTimeString()}
                  </p>
                )}

                {/* Contact notes */}
                <Textarea
                  placeholder="Notes about contact attempt..."
                  value={contactNotes}
                  onChange={(e) => setContactNotes(e.target.value)}
                  rows={2}
                  className="resize-none text-sm"
                />
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="p-4 border-t border-border space-y-2 safe-bottom">
          <Button
            className="w-full touch-target bg-destructive hover:bg-destructive/90 text-destructive-foreground"
            onClick={handleSubmit}
          >
            <AlertTriangle className="h-4 w-4 mr-2" />
            Submit Report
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
