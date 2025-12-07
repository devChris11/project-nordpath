// ============================================================================
// Tachograph Timer Hook - Manages driving time countdown and compliance alerts
// ============================================================================

import { useEffect, useRef, useCallback } from 'react';
import { useTachographStore } from '@/stores/tachographStore';
import { useAlertStore } from '@/stores/alertStore';
import type { ComplianceStatus } from '@/types';

interface UseTachographTimerReturn {
  drivingTimeUsed: number;
  drivingTimeRemaining: number;
  breakTimeAccumulated: number;
  isDriving: boolean;
  isOnBreak: boolean;
  complianceStatus: ComplianceStatus;
  dailyDrivingTotal: number;
  weeklyDrivingTotal: number;
  formattedRemaining: string;
  formattedUsed: string;
  formattedBreak: string;
  percentage: number;
  startDriving: () => void;
  stopDriving: () => void;
  startBreak: () => void;
  endBreak: () => { duration: number; wasReset: boolean };
  maxRestStopDistance: number;
}

export function useTachographTimer(): UseTachographTimerReturn {
  const previousStatus = useRef<ComplianceStatus>('green');
  
  // Tachograph store state
  const drivingTimeUsed = useTachographStore((state) => state.drivingTimeUsed);
  const drivingTimeRemaining = useTachographStore((state) => state.drivingTimeRemaining);
  const breakTimeAccumulated = useTachographStore((state) => state.breakTimeAccumulated);
  const lastBreakTimestamp = useTachographStore((state) => state.lastBreakTimestamp);
  const isDriving = useTachographStore((state) => state.isDriving);
  const complianceStatus = useTachographStore((state) => state.complianceStatus);
  const dailyDrivingTotal = useTachographStore((state) => state.dailyDrivingTotal);
  const weeklyDrivingTotal = useTachographStore((state) => state.weeklyDrivingTotal);
  
  // Tachograph store actions
  const tick = useTachographStore((state) => state.tick);
  const startDrivingAction = useTachographStore((state) => state.startDriving);
  const stopDrivingAction = useTachographStore((state) => state.stopDriving);
  const startBreakAction = useTachographStore((state) => state.startBreak);
  const endBreakAction = useTachographStore((state) => state.endBreak);
  
  // Alert store
  const addAlert = useAlertStore((state) => state.addAlert);

  // Calculate if on break
  const isOnBreak = lastBreakTimestamp !== null;

  // Timer tick effect
  useEffect(() => {
    if (!isDriving) return;

    const interval = setInterval(() => {
      tick();
    }, 1000);

    return () => clearInterval(interval);
  }, [isDriving, tick]);

  // Compliance status change alert effect
  useEffect(() => {
    const prevStatus = previousStatus.current;
    
    if (complianceStatus !== prevStatus) {
      if (complianceStatus === 'amber' && prevStatus === 'green') {
        addAlert({
          type: 'tachograph_warning',
          severity: 'caution',
          title: '30-minute Warning',
          message: 'Plan your rest stop. You have 30-120 minutes of driving time remaining.',
        });
      } else if (complianceStatus === 'red') {
        addAlert({
          type: 'tachograph_warning',
          severity: 'warning',
          title: 'Mandatory Break Required',
          message: 'You must take a break within 30 minutes. Find a rest stop immediately.',
        });
      }
      
      previousStatus.current = complianceStatus;
    }
  }, [complianceStatus, addAlert]);

  // Format time as "Xh XXm"
  const formatDrivingTime = useCallback((minutes: number): string => {
    const hours = Math.floor(minutes / 60);
    const mins = Math.floor(minutes % 60);
    if (hours === 0) return `${mins}m`;
    return `${hours}h ${mins.toString().padStart(2, '0')}m`;
  }, []);

  // Calculate break time if currently on break
  const getCurrentBreakTime = useCallback((): number => {
    if (!lastBreakTimestamp) return breakTimeAccumulated;
    const elapsed = Math.floor(
      (Date.now() - new Date(lastBreakTimestamp).getTime()) / 60000
    );
    return breakTimeAccumulated + elapsed;
  }, [lastBreakTimestamp, breakTimeAccumulated]);

  // Start driving
  const startDriving = useCallback(() => {
    startDrivingAction();
  }, [startDrivingAction]);

  // Stop driving
  const stopDriving = useCallback(() => {
    stopDrivingAction();
  }, [stopDrivingAction]);

  // Start break
  const startBreak = useCallback(() => {
    startBreakAction();
  }, [startBreakAction]);

  // End break with return value
  const endBreak = useCallback((): { duration: number; wasReset: boolean } => {
    const breakDuration = getCurrentBreakTime();
    const wasReset = breakDuration >= 45;
    endBreakAction();
    return { duration: breakDuration, wasReset };
  }, [endBreakAction, getCurrentBreakTime]);

  // Calculate percentage
  const percentage = Math.min(100, (drivingTimeUsed / 270) * 100);

  // Calculate max distance to rest stop based on remaining time
  // Assuming 80 km/h average speed
  const maxRestStopDistance = Math.floor((drivingTimeRemaining / 60) * 80);

  return {
    drivingTimeUsed,
    drivingTimeRemaining,
    breakTimeAccumulated: getCurrentBreakTime(),
    isDriving,
    isOnBreak,
    complianceStatus,
    dailyDrivingTotal,
    weeklyDrivingTotal,
    formattedRemaining: formatDrivingTime(drivingTimeRemaining),
    formattedUsed: formatDrivingTime(drivingTimeUsed),
    formattedBreak: formatDrivingTime(getCurrentBreakTime()),
    percentage,
    startDriving,
    stopDriving,
    startBreak,
    endBreak,
    maxRestStopDistance,
  };
}
