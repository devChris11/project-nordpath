// ============================================================================
// Sync Manager Hook - Handles offline sync queue processing
// ============================================================================

import { useEffect, useCallback, useRef, useState } from 'react';
import { useOfflineStore } from '@/stores/offlineStore';
import type { SyncQueueItem } from '@/types';

interface SyncResult {
  success: boolean;
  itemId: string;
  error?: string;
}

interface UseSyncManagerOptions {
  onSyncStart?: (count: number) => void;
  onSyncComplete?: () => void;
  onSyncError?: (failedCount: number) => void;
  onItemSynced?: (item: SyncQueueItem) => void;
  onItemFailed?: (item: SyncQueueItem, error: string) => void;
}

interface SyncManagerState {
  isSyncing: boolean;
  currentlySyncing: string | null;
  progress: number;
  totalItems: number;
}

const MAX_RETRY_COUNT = 3;
const SYNC_DELAY = 500; // ms between each sync
const SUCCESS_RATE = 0.9; // 90% success rate for simulation

// Simulate an API call
async function simulateApiCall(): Promise<boolean> {
  await new Promise((resolve) => setTimeout(resolve, SYNC_DELAY));
  return Math.random() < SUCCESS_RATE;
}

export function useSyncManager(options?: UseSyncManagerOptions) {
  const { onSyncStart, onSyncComplete, onSyncError, onItemSynced, onItemFailed } = options || {};

  // Store state
  const isOnline = useOfflineStore((state) => state.isOnline);
  const pendingSync = useOfflineStore((state) => state.pendingSync);
  const removeFromSyncQueue = useOfflineStore((state) => state.removeFromSyncQueue);
  const incrementRetryCount = useOfflineStore((state) => state.incrementRetryCount);
  const updateLastSync = useOfflineStore((state) => state.updateLastSync);

  // Local state
  const [state, setState] = useState<SyncManagerState>({
    isSyncing: false,
    currentlySyncing: null,
    progress: 0,
    totalItems: 0,
  });

  // Refs to prevent multiple sync operations
  const isSyncingRef = useRef(false);
  const syncAbortRef = useRef(false);

  // Process a single item
  const processItem = useCallback(
    async (item: SyncQueueItem): Promise<SyncResult> => {
      try {
        // Simulate API call based on item type
        const success = await simulateApiCall();

        if (success) {
          return { success: true, itemId: item.id };
        } else {
          return { success: false, itemId: item.id, error: 'Simulated sync failure' };
        }
      } catch (error) {
        return {
          success: false,
          itemId: item.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    },
    []
  );

  // Process the entire queue
  const processQueue = useCallback(async () => {
    // Get current pending items (items with retryCount < MAX_RETRY_COUNT)
    const itemsToSync = pendingSync.filter((item) => item.retryCount < MAX_RETRY_COUNT);

    if (itemsToSync.length === 0 || isSyncingRef.current || !isOnline) {
      return;
    }

    isSyncingRef.current = true;
    syncAbortRef.current = false;

    setState({
      isSyncing: true,
      currentlySyncing: null,
      progress: 0,
      totalItems: itemsToSync.length,
    });

    onSyncStart?.(itemsToSync.length);

    let syncedCount = 0;
    let failedCount = 0;

    for (let i = 0; i < itemsToSync.length; i++) {
      // Check if we should abort
      if (syncAbortRef.current || !useOfflineStore.getState().isOnline) {
        break;
      }

      const item = itemsToSync[i];

      setState((prev) => ({
        ...prev,
        currentlySyncing: item.id,
        progress: Math.round((i / itemsToSync.length) * 100),
      }));

      const result = await processItem(item);

      if (result.success) {
        removeFromSyncQueue(item.id);
        onItemSynced?.(item);
        syncedCount++;
      } else {
        incrementRetryCount(item.id);
        const updatedItem = useOfflineStore.getState().pendingSync.find((p) => p.id === item.id);
        
        if (updatedItem && updatedItem.retryCount >= MAX_RETRY_COUNT) {
          onItemFailed?.(updatedItem, result.error || 'Max retries exceeded');
          failedCount++;
        }
      }
    }

    // Update last sync timestamp if we synced anything
    if (syncedCount > 0) {
      updateLastSync();
    }

    setState({
      isSyncing: false,
      currentlySyncing: null,
      progress: 100,
      totalItems: 0,
    });

    isSyncingRef.current = false;

    // Notify completion
    const remainingFailures = useOfflineStore
      .getState()
      .pendingSync.filter((item) => item.retryCount >= MAX_RETRY_COUNT).length;

    if (remainingFailures > 0 || failedCount > 0) {
      onSyncError?.(remainingFailures || failedCount);
    } else if (syncedCount > 0) {
      onSyncComplete?.();
    }
  }, [
    pendingSync,
    isOnline,
    processItem,
    removeFromSyncQueue,
    incrementRetryCount,
    updateLastSync,
    onSyncStart,
    onSyncComplete,
    onSyncError,
    onItemSynced,
    onItemFailed,
  ]);

  // Manual sync trigger
  const triggerSync = useCallback(() => {
    if (isOnline && pendingSync.length > 0 && !isSyncingRef.current) {
      processQueue();
    }
  }, [isOnline, pendingSync.length, processQueue]);

  // Retry failed items
  const retryFailedItems = useCallback(() => {
    const failedItems = pendingSync.filter((item) => item.retryCount >= MAX_RETRY_COUNT);
    
    // Reset retry count for failed items
    failedItems.forEach((item) => {
      // We need to directly update the store since we don't have a resetRetryCount action
      useOfflineStore.setState((state) => ({
        pendingSync: state.pendingSync.map((p) =>
          p.id === item.id ? { ...p, retryCount: 0 } : p
        ),
      }));
    });

    // Trigger sync after reset
    setTimeout(() => {
      processQueue();
    }, 100);
  }, [pendingSync, processQueue]);

  // Cancel ongoing sync
  const cancelSync = useCallback(() => {
    syncAbortRef.current = true;
  }, []);

  // Auto-sync when coming online
  useEffect(() => {
    if (isOnline && pendingSync.length > 0 && !isSyncingRef.current) {
      // Small delay to ensure network is stable
      const timer = setTimeout(() => {
        processQueue();
      }, 1000);

      return () => clearTimeout(timer);
    }
  }, [isOnline, pendingSync.length, processQueue]);

  // Listen for manual retry events
  useEffect(() => {
    const handleRetry = () => {
      retryFailedItems();
    };

    window.addEventListener('retry-sync', handleRetry);
    return () => window.removeEventListener('retry-sync', handleRetry);
  }, [retryFailedItems]);

  // Get failed items count
  const failedItemsCount = pendingSync.filter((item) => item.retryCount >= MAX_RETRY_COUNT).length;
  const pendingItemsCount = pendingSync.filter((item) => item.retryCount < MAX_RETRY_COUNT).length;

  return {
    ...state,
    triggerSync,
    retryFailedItems,
    cancelSync,
    failedItemsCount,
    pendingItemsCount,
    hasPendingItems: pendingSync.length > 0,
    hasFailedItems: failedItemsCount > 0,
  };
}
