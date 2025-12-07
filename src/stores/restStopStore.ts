// ============================================================================
// Rest Stop Store - Manages rest stops, filtering, and saved locations
// ============================================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RestStop, Amenity, RestStopStoreState } from '@/types';

interface RestStopStoreActions {
  setStops: (stops: RestStop[]) => void;
  setFilters: (filters: Amenity[]) => void;
  toggleFilter: (amenity: Amenity) => void;
  clearFilters: () => void;
  saveStop: (stopId: string) => void;
  unsaveStop: (stopId: string) => void;
  setSearchQuery: (query: string) => void;
  setSortBy: (sortBy: 'distance' | 'rating' | 'availability') => void;
  updateParkingStatus: (stopId: string, available: number, total: number) => void;
}

interface RestStopStoreGetters {
  getFilteredStops: () => RestStop[];
  getSavedStops: () => RestStop[];
}

type RestStopStore = RestStopStoreState & RestStopStoreActions & RestStopStoreGetters;

const initialState: RestStopStoreState = {
  allStops: [],
  activeFilters: [],
  savedStopIds: [],
  searchQuery: '',
  sortBy: 'distance',
};

export const useRestStopStore = create<RestStopStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      // Actions
      setStops: (stops) => set({ allStops: stops }),

      setFilters: (filters) => set({ activeFilters: filters }),

      toggleFilter: (amenity) =>
        set((state) => ({
          activeFilters: state.activeFilters.includes(amenity)
            ? state.activeFilters.filter((f) => f !== amenity)
            : [...state.activeFilters, amenity],
        })),

      clearFilters: () => set({ activeFilters: [], searchQuery: '' }),

      saveStop: (stopId) =>
        set((state) => ({
          savedStopIds: state.savedStopIds.includes(stopId)
            ? state.savedStopIds
            : [...state.savedStopIds, stopId],
        })),

      unsaveStop: (stopId) =>
        set((state) => ({
          savedStopIds: state.savedStopIds.filter((id) => id !== stopId),
        })),

      setSearchQuery: (query) => set({ searchQuery: query }),

      setSortBy: (sortBy) => set({ sortBy }),

      updateParkingStatus: (stopId, available, total) =>
        set((state) => ({
          allStops: state.allStops.map((stop) =>
            stop.restStopId === stopId
              ? {
                  ...stop,
                  parkingStatus: {
                    available,
                    total,
                    lastUpdated: new Date().toISOString(),
                  },
                }
              : stop
          ),
        })),

      // Getters
      getFilteredStops: () => {
        const { allStops, activeFilters, searchQuery, sortBy } = get();

        let filtered = [...allStops];

        // Apply search filter
        if (searchQuery.trim()) {
          const query = searchQuery.toLowerCase();
          filtered = filtered.filter(
            (stop) =>
              stop.name.toLowerCase().includes(query) ||
              stop.city.toLowerCase().includes(query)
          );
        }

        // Apply amenity filters (AND logic - must have ALL selected amenities)
        if (activeFilters.length > 0) {
          filtered = filtered.filter((stop) => {
            // Check fika_quality filter separately (it's a boolean property, not an amenity)
            if (activeFilters.includes('fika_quality') && !stop.fikaQuality) {
              return false;
            }
            
            // Check regular amenity filters
            const amenityFilters = activeFilters.filter((f) => f !== 'fika_quality');
            return amenityFilters.every((amenity) => stop.amenities.includes(amenity));
          });
        }

        // Apply sorting
        switch (sortBy) {
          case 'distance':
            filtered.sort((a, b) => a.distance - b.distance);
            break;
          case 'rating':
            filtered.sort((a, b) => b.rating - a.rating);
            break;
          case 'availability':
            filtered.sort(
              (a, b) =>
                b.parkingStatus.available / b.parkingStatus.total -
                a.parkingStatus.available / a.parkingStatus.total
            );
            break;
        }

        return filtered;
      },

      getSavedStops: () => {
        const { allStops, savedStopIds } = get();
        return allStops.filter((stop) => savedStopIds.includes(stop.restStopId));
      },
    }),
    {
      name: 'nordpath-rest-stop-storage',
      partialize: (state) => ({
        savedStopIds: state.savedStopIds,
        activeFilters: state.activeFilters,
      }),
    }
  )
);

