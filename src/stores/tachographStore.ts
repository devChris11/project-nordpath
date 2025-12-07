// ============================================================================
// Tachograph Store - EU driving time compliance tracking
// ============================================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ComplianceStatus, TachographStoreState } from '@/types';

interface TachographStoreActions {
  startDriving: () => void;
  stopDriving: () => void;
  startBreak: () => void;
  endBreak: () => void;
  tick: () => void;
  calculateComplianceStatus: () => ComplianceStatus;
  resetDaily: () => void;
  hydrateFromStorage: () => void;
}

type TachographStore = TachographStoreState & TachographStoreActions;

const DRIVING_TIME_LIMIT = 270; // 4.5 hours in minutes
const MINIMUM_BREAK_DURATION = 45; // minutes for full reset
const AMBER_THRESHOLD = 120; // minutes remaining
const RED_THRESHOLD = 30; // minutes remaining

const initialState: TachographStoreState = {
  drivingTimeUsed: 0,
  drivingTimeRemaining: DRIVING_TIME_LIMIT,
  breakTimeAccumulated: 0,
  lastBreakTimestamp: null,
  lastUpdateTimestamp: null,
  isDriving: false,
  complianceStatus: 'green',
  dailyDrivingTotal: 0,
  weeklyDrivingTotal: 0,
};

const calculateStatus = (remaining: number): ComplianceStatus => {
  if (remaining > AMBER_THRESHOLD) return 'green';
  if (remaining >= RED_THRESHOLD) return 'amber';
  return 'red';
};

export const useTachographStore = create<TachographStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      startDriving: () => {
        const now = new Date().toISOString();
        set({
          isDriving: true,
          lastUpdateTimestamp: now,
          lastBreakTimestamp: null,
          breakTimeAccumulated: 0,
        });
      },

      stopDriving: () => {
        const state = get();
        const now = new Date().toISOString();
        
        // Calculate elapsed time since last update if we were driving
        if (state.isDriving && state.lastUpdateTimestamp) {
          const elapsed = Math.floor(
            (Date.now() - new Date(state.lastUpdateTimestamp).getTime()) / 60000
          );
          const newUsed = state.drivingTimeUsed + elapsed;
          const newRemaining = Math.max(0, DRIVING_TIME_LIMIT - newUsed);
          
          set({
            isDriving: false,
            lastUpdateTimestamp: now,
            drivingTimeUsed: newUsed,
            drivingTimeRemaining: newRemaining,
            dailyDrivingTotal: state.dailyDrivingTotal + elapsed,
            complianceStatus: calculateStatus(newRemaining),
          });
        } else {
          set({
            isDriving: false,
            lastUpdateTimestamp: now,
          });
        }
      },

      startBreak: () => {
        const state = get();
        // First stop driving if we are
        if (state.isDriving) {
          get().stopDriving();
        }
        
        const now = new Date().toISOString();
        set({
          lastBreakTimestamp: now,
          breakTimeAccumulated: 0,
        });
      },

      endBreak: () => {
        const state = get();
        if (!state.lastBreakTimestamp) return;

        const breakDuration = Math.floor(
          (Date.now() - new Date(state.lastBreakTimestamp).getTime()) / 60000
        );
        
        const newBreakAccumulated = state.breakTimeAccumulated + breakDuration;
        
        // If break was 45+ minutes, reset driving time
        if (newBreakAccumulated >= MINIMUM_BREAK_DURATION) {
          set({
            drivingTimeUsed: 0,
            drivingTimeRemaining: DRIVING_TIME_LIMIT,
            breakTimeAccumulated: 0,
            lastBreakTimestamp: null,
            complianceStatus: 'green',
          });
        } else {
          set({
            breakTimeAccumulated: newBreakAccumulated,
            lastBreakTimestamp: null,
          });
        }
      },

      tick: () => {
        const state = get();
        if (!state.isDriving) return;

        const newUsed = state.drivingTimeUsed + (1 / 60); // Add 1 second in minutes
        const newRemaining = Math.max(0, DRIVING_TIME_LIMIT - newUsed);
        const newDailyTotal = state.dailyDrivingTotal + (1 / 60);
        
        set({
          drivingTimeUsed: newUsed,
          drivingTimeRemaining: newRemaining,
          dailyDrivingTotal: newDailyTotal,
          complianceStatus: calculateStatus(newRemaining),
          lastUpdateTimestamp: new Date().toISOString(),
        });
      },

      calculateComplianceStatus: () => {
        return calculateStatus(get().drivingTimeRemaining);
      },

      resetDaily: () => {
        set({
          drivingTimeUsed: 0,
          drivingTimeRemaining: DRIVING_TIME_LIMIT,
          breakTimeAccumulated: 0,
          lastBreakTimestamp: null,
          dailyDrivingTotal: 0,
          complianceStatus: 'green',
        });
      },

      hydrateFromStorage: () => {
        const state = get();
        
        // If we were driving when the app closed, calculate elapsed time
        if (state.isDriving && state.lastUpdateTimestamp) {
          const elapsed = Math.floor(
            (Date.now() - new Date(state.lastUpdateTimestamp).getTime()) / 60000
          );
          
          // Cap at reasonable time (assume driver stopped after 5 hours if app was closed)
          const maxElapsed = Math.min(elapsed, 300);
          const newUsed = state.drivingTimeUsed + maxElapsed;
          const newRemaining = Math.max(0, DRIVING_TIME_LIMIT - newUsed);
          
          set({
            drivingTimeUsed: newUsed,
            drivingTimeRemaining: newRemaining,
            dailyDrivingTotal: state.dailyDrivingTotal + maxElapsed,
            complianceStatus: calculateStatus(newRemaining),
            lastUpdateTimestamp: new Date().toISOString(),
            // Auto-stop driving after long absence
            isDriving: elapsed < 60,
          });
        }
      },
    }),
    {
      name: 'nordpath-tachograph-storage',
    }
  )
);

