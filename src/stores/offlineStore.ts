// ============================================================================
// Offline Store - Manages offline state, sync queue, and cached data
// ============================================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SyncQueueItem, OfflineStoreState } from '@/types';

interface OfflineStoreActions {
  setOnlineStatus: (isOnline: boolean) => void;
  updateLastSync: () => void;
  addToSyncQueue: (item: Omit<SyncQueueItem, 'id' | 'timestamp' | 'retryCount'>) => void;
  removeFromSyncQueue: (itemId: string) => void;
  incrementRetryCount: (itemId: string) => void;
  clearSyncQueue: () => void;
  cacheRoute: (routeId: string) => void;
  removeCachedRoute: (routeId: string) => void;
  clearAllCache: () => void;
  updateStorageUsed: (bytes: number) => void;
}

interface OfflineStoreGetters {
  getSyncQueueCount: () => number;
}

type OfflineStore = OfflineStoreState & OfflineStoreActions & OfflineStoreGetters;

// Check if we're in a browser environment
const getInitialOnlineStatus = () => {
  if (typeof navigator !== 'undefined') {
    return navigator.onLine;
  }
  return true;
};

const initialState: OfflineStoreState = {
  isOnline: true, // Will be hydrated on mount
  lastSyncTimestamp: null,
  cachedRouteIds: [],
  pendingSync: [],
  storageUsed: 0,
};

const generateId = () => `sync-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export const useOfflineStore = create<OfflineStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      // Initialize online status after hydration
      setOnlineStatus: (isOnline) => set({ isOnline }),

      updateLastSync: () =>
        set({
          lastSyncTimestamp: new Date().toISOString(),
        }),

      addToSyncQueue: (item) => {
        const newItem: SyncQueueItem = {
          ...item,
          id: generateId(),
          timestamp: new Date().toISOString(),
          retryCount: 0,
        };

        set((state) => ({
          pendingSync: [...state.pendingSync, newItem],
        }));
      },

      removeFromSyncQueue: (itemId) =>
        set((state) => ({
          pendingSync: state.pendingSync.filter((item) => item.id !== itemId),
        })),

      incrementRetryCount: (itemId) =>
        set((state) => ({
          pendingSync: state.pendingSync.map((item) =>
            item.id === itemId ? { ...item, retryCount: item.retryCount + 1 } : item
          ),
        })),

      clearSyncQueue: () => set({ pendingSync: [] }),

      cacheRoute: (routeId) =>
        set((state) => ({
          cachedRouteIds: state.cachedRouteIds.includes(routeId)
            ? state.cachedRouteIds
            : [...state.cachedRouteIds, routeId],
        })),

      removeCachedRoute: (routeId) =>
        set((state) => ({
          cachedRouteIds: state.cachedRouteIds.filter((id) => id !== routeId),
        })),

      clearAllCache: () =>
        set({
          cachedRouteIds: [],
          storageUsed: 0,
        }),

      updateStorageUsed: (bytes) => set({ storageUsed: bytes }),

      // Getters
      getSyncQueueCount: () => get().pendingSync.length,
    }),
    {
      name: 'nordpath-offline-storage',
      onRehydrateStorage: () => (state) => {
        // Update online status after hydration
        if (state) {
          state.isOnline = getInitialOnlineStatus();
        }
      },
    }
  )
);

// Set up online/offline event listeners (only in browser)
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    useOfflineStore.getState().setOnlineStatus(true);
  });

  window.addEventListener('offline', () => {
    useOfflineStore.getState().setOnlineStatus(false);
  });
}

