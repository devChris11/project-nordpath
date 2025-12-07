// ============================================================================
// App Initialization Hook - Loads mock data and sets up listeners
// ============================================================================

import { useEffect, useRef, useCallback } from 'react';
import { useRouteStore } from '@/stores/routeStore';
import { useDeliveryStore } from '@/stores/deliveryStore';
import { useRestStopStore } from '@/stores/restStopStore';
import { useWeatherStore } from '@/stores/weatherStore';
import { useBorderStore } from '@/stores/borderStore';
import { useOfflineStore } from '@/stores/offlineStore';
import { useTachographStore } from '@/stores/tachographStore';
import { useAlertStore } from '@/stores/alertStore';
import { calculateDistance } from '@/lib/utils';
import {
  mockRoute,
  mockRouteCoordinates,
  mockDeliveries,
  mockRestStops,
  mockCurrentConditions,
  mockHourlyForecast,
  mockRoadAlerts,
  mockBorderCrossings,
  mockMountainPasses,
} from '@/data';

interface UseAppInitializationOptions {
  onOnline?: () => void;
  onOffline?: () => void;
}

export function useAppInitialization(options?: UseAppInitializationOptions) {
  const initialized = useRef(false);
  const { onOnline, onOffline } = options || {};

  // Get store actions
  const setRoute = useRouteStore((state) => state.setRoute);
  const setRouteCoordinates = useRouteStore((state) => state.setRouteCoordinates);
  const updatePosition = useRouteStore((state) => state.updatePosition);
  const setNextStop = useRouteStore((state) => state.setNextStop);

  const setDeliveries = useDeliveryStore((state) => state.setDeliveries);
  const getNextPendingDelivery = useDeliveryStore((state) => state.getNextPendingDelivery);

  const setStops = useRestStopStore((state) => state.setStops);

  const setCurrentConditions = useWeatherStore((state) => state.setCurrentConditions);
  const setHourlyForecast = useWeatherStore((state) => state.setHourlyForecast);
  const setRoadAlerts = useWeatherStore((state) => state.setRoadAlerts);
  const setMountainPasses = useWeatherStore((state) => state.setMountainPasses);

  const setCrossings = useBorderStore((state) => state.setCrossings);

  const setOnlineStatus = useOfflineStore((state) => state.setOnlineStatus);
  const isOnline = useOfflineStore((state) => state.isOnline);

  const hydrateFromStorage = useTachographStore((state) => state.hydrateFromStorage);

  const addAlert = useAlertStore((state) => state.addAlert);

  // Initialize data
  const initializeData = useCallback(() => {
    // Load route data
    setRoute(mockRoute);
    setRouteCoordinates(mockRouteCoordinates);
    updatePosition(mockRoute.origin.coordinates);

    // Load deliveries
    setDeliveries(mockDeliveries);
    const nextDelivery = getNextPendingDelivery();
    if (nextDelivery) {
      setNextStop(nextDelivery);
    }

    // Load rest stops
    setStops(mockRestStops);

    // Load weather data
    setCurrentConditions(mockCurrentConditions);
    setHourlyForecast(mockHourlyForecast);
    setRoadAlerts(mockRoadAlerts);
    setMountainPasses(mockMountainPasses);

    // Load border crossings
    setCrossings(mockBorderCrossings);

    // Hydrate tachograph from storage (handles mid-drive recovery)
    hydrateFromStorage();
  }, [
    setRoute,
    setRouteCoordinates,
    updatePosition,
    setDeliveries,
    getNextPendingDelivery,
    setNextStop,
    setStops,
    setCurrentConditions,
    setHourlyForecast,
    setRoadAlerts,
    setMountainPasses,
    setCrossings,
    hydrateFromStorage,
  ]);

  // Handle online event
  const handleOnline = useCallback(() => {
    setOnlineStatus(true);
    addAlert({
      type: 'system',
      severity: 'info',
      title: 'Connection Restored',
      message: 'You are back online. Data will sync automatically.',
    });
    onOnline?.();
  }, [setOnlineStatus, addAlert, onOnline]);

  // Handle offline event
  const handleOffline = useCallback(() => {
    setOnlineStatus(false);
    addAlert({
      type: 'system',
      severity: 'warning',
      title: 'Connection Lost',
      message: 'You are offline. Changes will be saved locally and synced when connection is restored.',
    });
    onOffline?.();
  }, [setOnlineStatus, addAlert, onOffline]);

  useEffect(() => {
    // Prevent double initialization in strict mode
    if (initialized.current) return;
    initialized.current = true;

    // Initialize data on mount
    initializeData();

    // Set initial online status
    if (typeof navigator !== 'undefined') {
      setOnlineStatus(navigator.onLine);
    }

    // Add network event listeners
    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);

      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }
  }, [initializeData, handleOnline, handleOffline, setOnlineStatus]);

  // Border proximity detection - check position against crossings
  const currentPosition = useRouteStore((state) => state.currentPosition);
  const upcomingCrossings = useBorderStore((state) => state.upcomingCrossings);
  const dismissedAlerts = useBorderStore((state) => state.dismissedAlerts);
  const documentChecklists = useBorderStore((state) => state.documentChecklists);
  const setActiveCrossing = useBorderStore((state) => state.setActiveCrossing);
  const borderAlertsGenerated = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!currentPosition || !upcomingCrossings.length) return;

    upcomingCrossings.forEach((crossing) => {
      const distance = calculateDistance(currentPosition, crossing.coordinates);
      
      // Generate alert when within 50km and not dismissed
      if (distance <= 50 && !dismissedAlerts.includes(crossing.crossingId)) {
        // Set as active crossing
        setActiveCrossing(crossing.crossingId);

        // Generate border approaching alert (once per crossing)
        const alertKey = `border-50km-${crossing.crossingId}`;
        if (!borderAlertsGenerated.current.has(alertKey)) {
          borderAlertsGenerated.current.add(alertKey);
          addAlert({
            type: 'border_approaching',
            severity: 'info',
            title: 'Border Crossing Ahead',
            message: `${crossing.name} in ${Math.round(distance)} km - prepare documents`,
            relatedId: crossing.crossingId,
          });
        }
      }

      // Generate warning for incomplete documents when < 20km
      if (distance <= 20) {
        const checklist = documentChecklists[crossing.crossingId];
        if (checklist) {
          const requiredDocs = checklist.filter((d) => d.required);
          const readyDocs = requiredDocs.filter((d) => d.isReady);
          
          if (readyDocs.length < requiredDocs.length) {
            const alertKey = `border-docs-${crossing.crossingId}`;
            if (!borderAlertsGenerated.current.has(alertKey)) {
              borderAlertsGenerated.current.add(alertKey);
              const missingDocs = requiredDocs.filter((d) => !d.isReady).map((d) => d.name);
              addAlert({
                type: 'border_approaching',
                severity: 'caution',
                title: 'Documents Missing',
                message: `Missing for ${crossing.name}: ${missingDocs.slice(0, 2).join(', ')}${missingDocs.length > 2 ? ` (+${missingDocs.length - 2} more)` : ''}`,
                relatedId: crossing.crossingId,
              });
            }
          }
        }
      }
    });
  }, [currentPosition, upcomingCrossings, dismissedAlerts, documentChecklists, setActiveCrossing, addAlert]);

  return { isOnline };
}
