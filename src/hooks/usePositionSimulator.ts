// ============================================================================
// Position Simulator Hook - Development utility for simulating driver movement
// ============================================================================

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouteStore } from '@/stores/routeStore';
import { useDeliveryStore } from '@/stores/deliveryStore';
import { useRestStopStore } from '@/stores/restStopStore';
import { useBorderStore } from '@/stores/borderStore';
import type { Coordinates } from '@/types';

interface UsePositionSimulatorOptions {
  enabled?: boolean;
  speedMultiplier?: number;
  updateIntervalMs?: number;
}

interface UsePositionSimulatorReturn {
  isSimulating: boolean;
  currentWaypointIndex: number;
  speedMultiplier: number;
  setSpeedMultiplier: (speed: number) => void;
  startSimulation: () => void;
  stopSimulation: () => void;
  toggleSimulation: () => void;
  jumpToWaypoint: (index: number) => void;
  progressPercentage: number;
}

// Calculate distance between two coordinates using Haversine formula
function calculateDistance(coord1: Coordinates, coord2: Coordinates): number {
  const R = 6371; // Earth's radius in km
  const [lon1, lat1] = coord1;
  const [lon2, lat2] = coord2;
  
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
    Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Interpolate between two coordinates
function interpolateCoordinates(
  start: Coordinates,
  end: Coordinates,
  t: number
): Coordinates {
  return [
    start[0] + (end[0] - start[0]) * t,
    start[1] + (end[1] - start[1]) * t,
  ];
}

// Calculate distances from current position to all stops/crossings
function updateDistances(
  currentPosition: Coordinates,
  stops: { coordinates: Coordinates; distance: number }[],
  crossings: { coordinates: Coordinates; distanceFromCurrent: number }[]
) {
  stops.forEach((stop) => {
    stop.distance = calculateDistance(currentPosition, stop.coordinates);
  });
  
  crossings.forEach((crossing) => {
    crossing.distanceFromCurrent = calculateDistance(currentPosition, crossing.coordinates);
  });
}

export function usePositionSimulator(
  options: UsePositionSimulatorOptions = {}
): UsePositionSimulatorReturn {
  const {
    enabled: initialEnabled = false,
    speedMultiplier: initialSpeed = 1,
    updateIntervalMs = 5000,
  } = options;

  const [isSimulating, setIsSimulating] = useState(initialEnabled);
  const [speedMultiplier, setSpeedMultiplier] = useState(initialSpeed);
  const [currentWaypointIndex, setCurrentWaypointIndex] = useState(0);
  const progressRef = useRef(0); // Progress between waypoints (0-1)

  // Store state
  const routeCoordinates = useRouteStore((state) => state.routeCoordinates);
  const currentRoute = useRouteStore((state) => state.currentRoute);
  const updatePosition = useRouteStore((state) => state.updatePosition);
  const updateProgress = useRouteStore((state) => state.updateProgress);
  const setNextStop = useRouteStore((state) => state.setNextStop);
  
  const deliveries = useDeliveryStore((state) => state.deliveries);
  const getNextPendingDelivery = useDeliveryStore((state) => state.getNextPendingDelivery);
  
  const allStops = useRestStopStore((state) => state.allStops);
  const setStops = useRestStopStore((state) => state.setStops);
  
  const upcomingCrossings = useBorderStore((state) => state.upcomingCrossings);
  const setCrossings = useBorderStore((state) => state.setCrossings);

  // Simulation effect
  useEffect(() => {
    if (!isSimulating || routeCoordinates.length < 2) return;

    const interval = setInterval(() => {
      // Calculate movement amount based on speed
      // Base: 80 km/h average, ~22 m/s, over 5 seconds = ~110m
      // With interpolation, we move a fraction between waypoints
      const baseIncrement = 0.02 * speedMultiplier; // Adjust for realism
      
      progressRef.current += baseIncrement;

      if (progressRef.current >= 1) {
        // Move to next waypoint
        progressRef.current = 0;
        setCurrentWaypointIndex((prev) => {
          const next = prev + 1;
          if (next >= routeCoordinates.length - 1) {
            // Reached end of route
            setIsSimulating(false);
            return routeCoordinates.length - 1;
          }
          return next;
        });
      }

      // Calculate interpolated position
      const startCoord = routeCoordinates[currentWaypointIndex];
      const endCoord = routeCoordinates[Math.min(currentWaypointIndex + 1, routeCoordinates.length - 1)];
      
      if (startCoord && endCoord) {
        const newPosition = interpolateCoordinates(startCoord, endCoord, progressRef.current);
        
        // Update position in store
        updatePosition(newPosition);

        // Calculate and update overall progress
        const totalWaypoints = routeCoordinates.length;
        const waypointProgress = currentWaypointIndex / (totalWaypoints - 1);
        const segmentProgress = progressRef.current / (totalWaypoints - 1);
        const overallProgress = Math.min(100, (waypointProgress + segmentProgress) * 100);
        updateProgress(overallProgress);

        // Update next stop
        const nextDelivery = getNextPendingDelivery();
        if (nextDelivery) {
          setNextStop(nextDelivery);
        }

        // Update distances for rest stops
        if (allStops.length > 0) {
          const updatedStops = allStops.map((stop) => ({
            ...stop,
            distance: Math.round(calculateDistance(newPosition, stop.coordinates)),
          }));
          setStops(updatedStops);
        }

        // Update distances for border crossings
        if (upcomingCrossings.length > 0) {
          const updatedCrossings = upcomingCrossings.map((crossing) => ({
            ...crossing,
            distanceFromCurrent: Math.round(calculateDistance(newPosition, crossing.coordinates)),
          }));
          setCrossings(updatedCrossings);
        }
      }
    }, updateIntervalMs / speedMultiplier);

    return () => clearInterval(interval);
  }, [
    isSimulating,
    speedMultiplier,
    currentWaypointIndex,
    routeCoordinates,
    updatePosition,
    updateProgress,
    getNextPendingDelivery,
    setNextStop,
    allStops,
    setStops,
    upcomingCrossings,
    setCrossings,
    updateIntervalMs,
  ]);

  const startSimulation = useCallback(() => {
    setIsSimulating(true);
  }, []);

  const stopSimulation = useCallback(() => {
    setIsSimulating(false);
  }, []);

  const toggleSimulation = useCallback(() => {
    setIsSimulating((prev) => !prev);
  }, []);

  const jumpToWaypoint = useCallback((index: number) => {
    if (index >= 0 && index < routeCoordinates.length) {
      setCurrentWaypointIndex(index);
      progressRef.current = 0;
      updatePosition(routeCoordinates[index]);
      
      const overallProgress = (index / (routeCoordinates.length - 1)) * 100;
      updateProgress(overallProgress);
    }
  }, [routeCoordinates, updatePosition, updateProgress]);

  // Calculate progress percentage
  const progressPercentage = routeCoordinates.length > 1
    ? Math.min(100, ((currentWaypointIndex + progressRef.current) / (routeCoordinates.length - 1)) * 100)
    : 0;

  return {
    isSimulating,
    currentWaypointIndex,
    speedMultiplier,
    setSpeedMultiplier,
    startSimulation,
    stopSimulation,
    toggleSimulation,
    jumpToWaypoint,
    progressPercentage,
  };
}
