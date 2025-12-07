"use client"

import { useState, useCallback, useMemo } from "react"
import { X, Clock, FileCheck, Phone, CreditCard, CheckCircle2, AlertTriangle, Info, RotateCcw, Shield, ChevronDown, ChevronUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { useBorderStore } from "@/stores/borderStore"
import { cn, getRelativeTime, countryFlags, triggerHapticFeedback } from "@/lib/utils"
import type { BorderCrossing, BorderDocument } from "@/types"

interface BorderDetailViewProps {
  crossing: BorderCrossing
  onClose: () => void
}

// Wait time confidence based on data freshness
function getWaitTimeConfidence(lastUpdated: string): { level: 'high' | 'medium' | 'low'; text: string; color: string } {
  const now = new Date()
  const updated = new Date(lastUpdated)
  const diffMinutes = Math.floor((now.getTime() - updated.getTime()) / 60000)

  if (diffMinutes < 15) {
    return { level: 'high', text: 'High confidence', color: 'text-success' }
  }
  if (diffMinutes < 60) {
    return { level: 'medium', text: 'Medium confidence', color: 'text-warning' }
  }
  return { level: 'low', text: 'May be outdated', color: 'text-destructive' }
}

export function BorderDetailView({ crossing, onClose }: BorderDetailViewProps) {
  // Border store
  const documentChecklists = useBorderStore((state) => state.documentChecklists)
  const toggleDocument = useBorderStore((state) => state.toggleDocument)
  const resetChecklist = useBorderStore((state) => state.resetChecklist)
  const getChecklistProgress = useBorderStore((state) => state.getChecklistProgress)

  // Local state
  const [showResetConfirm, setShowResetConfirm] = useState(false)
  const [expandedDocs, setExpandedDocs] = useState<Set<string>>(new Set())
  const [tollPaid, setTollPaid] = useState(false)

  // Get checklist from store or fall back to crossing data
  const checklist = documentChecklists[crossing.crossingId] || crossing.requiredDocuments

  // Split documents by required status
  const requiredDocs = checklist.filter((d) => d.required)
  const optionalDocs = checklist.filter((d) => !d.required)

  // Calculate progress
  const progress = useMemo(() => {
    const prog = getChecklistProgress(crossing.crossingId)
    return prog.total > 0 ? (prog.ready / prog.total) * 100 : 0
  }, [crossing.crossingId, getChecklistProgress])

  const checklistProgress = getChecklistProgress(crossing.crossingId)
  const waitTimeConfidence = getWaitTimeConfidence(crossing.lastUpdated)

  // Toggle document
  const handleToggleDoc = useCallback((docId: string) => {
    triggerHapticFeedback()
    toggleDocument(crossing.crossingId, docId)
  }, [crossing.crossingId, toggleDocument])

  // Toggle document details expansion
  const toggleDocExpanded = useCallback((docId: string) => {
    setExpandedDocs(prev => {
      const newSet = new Set(prev)
      if (newSet.has(docId)) {
        newSet.delete(docId)
      } else {
        newSet.add(docId)
      }
      return newSet
    })
  }, [])

  // Reset checklist with confirmation
  const handleResetChecklist = useCallback(() => {
    triggerHapticFeedback()
    resetChecklist(crossing.crossingId)
    setShowResetConfirm(false)
  }, [crossing.crossingId, resetChecklist])

  // Handle call
  const handleCall = useCallback((phone: string) => {
    triggerHapticFeedback()
    window.location.href = `tel:${phone}`
  }, [])

  return (
    <div
      className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="border-modal-title"
    >
      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-60 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-lg p-4 max-w-sm w-full">
            <h3 className="font-semibold mb-2">Reset Checklist?</h3>
            <p className="text-sm text-muted-foreground mb-4">
              This will uncheck all documents. You&apos;ll need to verify them again for your next trip.
            </p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowResetConfirm(false)}>
                Cancel
              </Button>
              <Button variant="destructive" className="flex-1" onClick={handleResetChecklist}>
                Reset
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 h-[85vh] bg-card rounded-t-2xl border-t border-border overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="flex items-center text-2xl">
              <span>{countryFlags[crossing.fromCountry]}</span>
              <span className="mx-1.5 text-muted-foreground text-base">→</span>
              <span>{countryFlags[crossing.toCountry]}</span>
            </div>
            <h2 id="border-modal-title" className="text-lg font-semibold">
              {crossing.name}
            </h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="touch-target" aria-label="Close">
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Wait Time */}
          <div className="p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3">
                <Clock className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Current Wait Time</p>
                  <p className="text-2xl font-bold tabular-nums">{crossing.currentWaitTime} min</p>
                </div>
              </div>
              <div className="text-right">
                <Badge 
                  variant="outline" 
                  className={cn("text-xs", waitTimeConfidence.color, 
                    waitTimeConfidence.level === 'high' && "bg-success/10 border-success/30",
                    waitTimeConfidence.level === 'medium' && "bg-warning/10 border-warning/30",
                    waitTimeConfidence.level === 'low' && "bg-destructive/10 border-destructive/30"
                  )}
                >
                  <Shield className="h-3 w-3 mr-1" />
                  {waitTimeConfidence.text}
                </Badge>
                <p className="text-xs text-muted-foreground mt-1">
                  Updated {getRelativeTime(crossing.lastUpdated)}
                </p>
              </div>
            </div>
          </div>

          {/* Document Progress */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-medium flex items-center gap-2">
                <FileCheck className="h-4 w-4" />
                Document Checklist
              </h4>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground tabular-nums">
                  {checklistProgress.ready}/{checklistProgress.total} ready
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setShowResetConfirm(true)}
                  aria-label="Reset checklist"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <Progress 
              value={progress} 
              className={cn(
                "h-2 mb-4",
                progress === 100 && "[&>div]:bg-success"
              )} 
            />

            {/* Required Documents */}
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" />
              Required Documents
            </p>
            <div className="space-y-2 mb-4">
              {requiredDocs.map((doc) => (
                <div
                  key={doc.id}
                  className={cn(
                    "rounded-lg border transition-colors",
                    doc.isReady
                      ? "bg-success/10 border-success/30"
                      : "bg-card border-border hover:bg-muted/50",
                  )}
                >
                  <label
                    className="flex items-center gap-3 p-3 touch-target cursor-pointer"
                  >
                    <Checkbox
                      checked={doc.isReady}
                      onCheckedChange={() => handleToggleDoc(doc.id)}
                      aria-label={`Mark ${doc.name} as ready`}
                    />
                    <span className="text-sm font-medium flex-1">{doc.name}</span>
                    {doc.isReady ? (
                      <CheckCircle2 className="h-4 w-4 text-success" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-warning" />
                    )}
                    {doc.note && (
                      <button
                        onClick={(e) => { e.preventDefault(); toggleDocExpanded(doc.id) }}
                        className="text-muted-foreground hover:text-foreground"
                        aria-label={expandedDocs.has(doc.id) ? "Hide details" : "Show details"}
                      >
                        {expandedDocs.has(doc.id) ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </button>
                    )}
                  </label>
                  {doc.note && expandedDocs.has(doc.id) && (
                    <div className="px-3 pb-3 pt-0">
                      <p className="text-xs text-muted-foreground flex items-start gap-1 pl-8">
                        <Info className="h-3 w-3 mt-0.5 shrink-0" />
                        {doc.note}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Optional Documents */}
            {optionalDocs.length > 0 && (
              <>
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Optional / Conditional</p>
                <div className="space-y-2">
                  {optionalDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className={cn(
                        "rounded-lg border transition-colors",
                        doc.isReady
                          ? "bg-success/10 border-success/30"
                          : "bg-muted/30 border-border hover:bg-muted/50",
                      )}
                    >
                      <label
                        className="flex items-start gap-3 p-3 touch-target cursor-pointer"
                      >
                        <Checkbox
                          checked={doc.isReady}
                          onCheckedChange={() => handleToggleDoc(doc.id)}
                          aria-label={`Mark ${doc.name} as ready`}
                          className="mt-0.5"
                        />
                        <div className="flex-1">
                          <span className="text-sm font-medium">{doc.name}</span>
                          {doc.note && (
                            <p className="text-xs text-muted-foreground mt-0.5 flex items-start gap-1">
                              <Info className="h-3 w-3 mt-0.5 shrink-0" />
                              {doc.note}
                            </p>
                          )}
                        </div>
                        {doc.isReady && <CheckCircle2 className="h-4 w-4 text-success" />}
                      </label>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Toll Information */}
          <div className="p-4 bg-muted/50 rounded-lg">
            <h4 className="text-sm font-medium flex items-center gap-2 mb-3">
              <CreditCard className="h-4 w-4" />
              Toll Information
            </h4>
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-xs text-muted-foreground">System</p>
                <p className="font-medium">{crossing.tollInfo.system}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Estimated Cost</p>
                <p className="font-bold text-lg tabular-nums">
                  {crossing.tollInfo.estimatedCost > 0
                    ? `${crossing.tollInfo.estimatedCost} ${crossing.tollInfo.currency}`
                    : "Free"}
                </p>
              </div>
            </div>
            {crossing.tollInfo.estimatedCost > 0 && (
              <div className="flex items-center justify-between pt-3 border-t border-border">
                <div>
                  <p className="text-xs text-muted-foreground">Payment Methods</p>
                  <p className="text-sm">{crossing.tollInfo.paymentMethods.join(', ')}</p>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <span className="text-xs text-muted-foreground">Paid</span>
                  <Checkbox
                    checked={tollPaid}
                    onCheckedChange={() => setTollPaid(!tollPaid)}
                    aria-label="Mark toll as paid"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Emergency Contacts */}
          <div>
            <h4 className="text-sm font-medium mb-2">Emergency Contacts</h4>
            <div className="space-y-2">
              {crossing.emergencyContacts.map((contact, idx) => (
                <Button 
                  key={idx}
                  variant="outline" 
                  className="w-full justify-start touch-target bg-transparent"
                  onClick={() => handleCall(contact.phone)}
                >
                  <Phone className="h-4 w-4 mr-2" />
                  <span className="flex-1 text-left">
                    {contact.name}: {contact.phone}
                  </span>
                  <Badge variant="outline" className="text-xs capitalize">
                    {contact.type}
                  </Badge>
                </Button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border safe-bottom">
          <Button
            className={cn(
              "w-full touch-target",
              checklistProgress.ready === checklistProgress.total && "bg-success hover:bg-success/90"
            )}
            disabled={checklistProgress.ready < checklistProgress.total}
            onClick={onClose}
          >
            <CheckCircle2 className="h-4 w-4 mr-2" />
            {checklistProgress.ready === checklistProgress.total ? "All Documents Ready" : `${checklistProgress.total - checklistProgress.ready} Documents Missing`}
          </Button>
        </div>
      </div>
    </div>
  )
}
