// ============================================================================
// Border Store - Manages border crossings and document checklists
// ============================================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BorderCrossing, BorderDocument, BorderStoreState } from '@/types';

interface ChecklistProgress {
  ready: number;
  total: number;
}

interface BorderStoreActions {
  setCrossings: (crossings: BorderCrossing[]) => void;
  setActiveCrossing: (crossingId: string | null) => void;
  toggleDocument: (crossingId: string, documentId: string) => void;
  resetChecklist: (crossingId: string) => void;
  dismissBorderAlert: (alertId: string) => void;
  undismissBorderAlert: (alertId: string) => void;
  updateWaitTime: (crossingId: string, waitTime: number) => void;
}

interface BorderStoreGetters {
  getActiveCrossing: () => BorderCrossing | undefined;
  getChecklistProgress: (crossingId: string) => ChecklistProgress;
}

type BorderStore = BorderStoreState & BorderStoreActions & BorderStoreGetters;

const initialState: BorderStoreState = {
  upcomingCrossings: [],
  activeCrossingId: null,
  documentChecklists: {},
  dismissedAlerts: [],
};

export const useBorderStore = create<BorderStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      // Actions
      setCrossings: (crossings) => {
        // Initialize document checklists for each crossing
        const checklists: Record<string, BorderDocument[]> = {};
        
        crossings.forEach((crossing) => {
          // Preserve existing checklist state if available
          const existingChecklist = get().documentChecklists[crossing.crossingId];
          
          if (existingChecklist) {
            // Merge with existing, preserving isReady state
            checklists[crossing.crossingId] = crossing.requiredDocuments.map((doc) => {
              const existing = existingChecklist.find((e) => e.id === doc.id);
              return existing ? { ...doc, isReady: existing.isReady } : doc;
            });
          } else {
            checklists[crossing.crossingId] = crossing.requiredDocuments.map((doc) => ({
              ...doc,
              isReady: false,
            }));
          }
        });

        set({
          upcomingCrossings: crossings,
          documentChecklists: checklists,
        });
      },

      setActiveCrossing: (crossingId) => set({ activeCrossingId: crossingId }),

      toggleDocument: (crossingId, documentId) =>
        set((state) => {
          const checklist = state.documentChecklists[crossingId];
          if (!checklist) return state;

          return {
            documentChecklists: {
              ...state.documentChecklists,
              [crossingId]: checklist.map((doc) =>
                doc.id === documentId ? { ...doc, isReady: !doc.isReady } : doc
              ),
            },
          };
        }),

      resetChecklist: (crossingId) =>
        set((state) => {
          const checklist = state.documentChecklists[crossingId];
          if (!checklist) return state;

          return {
            documentChecklists: {
              ...state.documentChecklists,
              [crossingId]: checklist.map((doc) => ({ ...doc, isReady: false })),
            },
          };
        }),

      dismissBorderAlert: (alertId) =>
        set((state) => ({
          dismissedAlerts: state.dismissedAlerts.includes(alertId)
            ? state.dismissedAlerts
            : [...state.dismissedAlerts, alertId],
        })),

      undismissBorderAlert: (alertId) =>
        set((state) => ({
          dismissedAlerts: state.dismissedAlerts.filter((id) => id !== alertId),
        })),

      updateWaitTime: (crossingId, waitTime) =>
        set((state) => ({
          upcomingCrossings: state.upcomingCrossings.map((crossing) =>
            crossing.crossingId === crossingId
              ? {
                  ...crossing,
                  currentWaitTime: waitTime,
                  lastUpdated: new Date().toISOString(),
                }
              : crossing
          ),
        })),

      // Getters
      getActiveCrossing: () => {
        const { upcomingCrossings, activeCrossingId } = get();
        return upcomingCrossings.find((c) => c.crossingId === activeCrossingId);
      },

      getChecklistProgress: (crossingId) => {
        const checklist = get().documentChecklists[crossingId];
        if (!checklist) return { ready: 0, total: 0 };

        const requiredDocs = checklist.filter((doc) => doc.required);
        const readyDocs = requiredDocs.filter((doc) => doc.isReady);

        return {
          ready: readyDocs.length,
          total: requiredDocs.length,
        };
      },
    }),
    {
      name: 'nordpath-border-storage',
      partialize: (state) => ({
        documentChecklists: state.documentChecklists,
        dismissedAlerts: state.dismissedAlerts,
      }),
    }
  )
);

