// ============================================================================
// Route Store - Manages current route, position, and navigation state
// ============================================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { 
  Route, 
  Coordinates, 
  DeliveryStop, 
  RouteStoreState 
} from '@/types';

interface RouteStoreActions {
  setRoute: (route: Route) => void;
  setRouteCoordinates: (coordinates: Coordinates[]) => void;
  updatePosition: (position: Coordinates) => void;
  updateProgress: (progress: number) => void;
  setNextStop: (stop: DeliveryStop | null) => void;
  clearRoute: () => void;
}

type RouteStore = RouteStoreState & RouteStoreActions;

const initialState: RouteStoreState = {
  currentRoute: null,
  currentPosition: null,
  routeCoordinates: [],
  nextStop: null,
};

export const useRouteStore = create<RouteStore>()(
  persist(
    (set) => ({
      ...initialState,

      setRoute: (route) => set({ currentRoute: route }),

      setRouteCoordinates: (coordinates) => set({ routeCoordinates: coordinates }),

      updatePosition: (position) => set({ currentPosition: position }),

      updateProgress: (progress) =>
        set((state) => ({
          currentRoute: state.currentRoute
            ? { ...state.currentRoute, currentProgress: Math.min(100, Math.max(0, progress)) }
            : null,
        })),

      setNextStop: (stop) => set({ nextStop: stop }),

      clearRoute: () => set(initialState),
    }),
    {
      name: 'nordpath-route-storage',
      partialize: (state) => ({
        currentRoute: state.currentRoute,
        currentPosition: state.currentPosition,
      }),
    }
  )
);

