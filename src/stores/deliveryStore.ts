// ============================================================================
// Delivery Store - Manages delivery stops and their statuses
// ============================================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { 
  DeliveryStop, 
  DeliveryStatus, 
  DeliveryCompletionData, 
  DeliveryIssueData,
  DeliveryStoreState 
} from '@/types';

// Extended state to track viewed deliveries and refresh state
interface ExtendedDeliveryStoreState extends DeliveryStoreState {
  viewedDeliveryIds: string[];
  isRefreshing: boolean;
  lastRefreshTimestamp: string | null;
}

interface DeliveryStoreActions {
  setDeliveries: (deliveries: DeliveryStop[]) => void;
  setActiveDelivery: (deliveryId: string | null) => void;
  updateDeliveryStatus: (stopId: string, status: DeliveryStatus) => void;
  completeDelivery: (stopId: string, completionData: DeliveryCompletionData) => void;
  reportIssue: (stopId: string, issueData: DeliveryIssueData) => void;
  // New actions
  markAsViewed: (stopId: string) => void;
  startDelivery: (stopId: string) => void;
  markArrived: (stopId: string) => void;
  retryDelivery: (stopId: string) => void;
  setRefreshing: (isRefreshing: boolean) => void;
  refreshDeliveries: () => Promise<void>;
}

interface DeliveryStoreGetters {
  getDeliveryById: (stopId: string) => DeliveryStop | undefined;
  getPendingDeliveries: () => DeliveryStop[];
  getNextPendingDelivery: () => DeliveryStop | undefined;
  // New getters
  getDeliveriesByStatus: (status: DeliveryStatus) => DeliveryStop[];
  getSortedDeliveries: () => DeliveryStop[];
  getInProgressDeliveries: () => DeliveryStop[];
  getCompletedDeliveries: () => DeliveryStop[];
  getNextStartableDelivery: () => DeliveryStop | undefined;
  isDeliveryViewed: (stopId: string) => boolean;
  canStartDelivery: (stopId: string) => { canStart: boolean; reason?: string };
}

type DeliveryStore = ExtendedDeliveryStoreState & DeliveryStoreActions & DeliveryStoreGetters;

const initialState: ExtendedDeliveryStoreState = {
  deliveries: [],
  activeDeliveryId: null,
  viewedDeliveryIds: [],
  isRefreshing: false,
  lastRefreshTimestamp: null,
};

export const useDeliveryStore = create<DeliveryStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      // Actions
      setDeliveries: (deliveries) => set({ deliveries }),

      setActiveDelivery: (deliveryId) => set({ activeDeliveryId: deliveryId }),

      updateDeliveryStatus: (stopId, status) =>
        set((state) => ({
          deliveries: state.deliveries.map((delivery) =>
            delivery.stopId === stopId ? { ...delivery, status } : delivery
          ),
        })),

      completeDelivery: (stopId, completionData) =>
        set((state) => ({
          deliveries: state.deliveries.map((delivery) =>
            delivery.stopId === stopId
              ? { ...delivery, status: 'completed' as DeliveryStatus, completionData }
              : delivery
          ),
        })),

      reportIssue: (stopId, issueData) =>
        set((state) => ({
          deliveries: state.deliveries.map((delivery) =>
            delivery.stopId === stopId
              ? { ...delivery, status: 'issue' as DeliveryStatus, issueData }
              : delivery
          ),
        })),

      // New actions
      markAsViewed: (stopId) =>
        set((state) => ({
          viewedDeliveryIds: state.viewedDeliveryIds.includes(stopId)
            ? state.viewedDeliveryIds
            : [...state.viewedDeliveryIds, stopId],
        })),

      startDelivery: (stopId) => {
        const { canStart, reason } = get().canStartDelivery(stopId);
        if (!canStart) {
          console.warn(`Cannot start delivery ${stopId}: ${reason}`);
          return;
        }
        set((state) => ({
          deliveries: state.deliveries.map((delivery) =>
            delivery.stopId === stopId
              ? { ...delivery, status: 'in_transit' as DeliveryStatus }
              : delivery
          ),
        }));
      },

      markArrived: (stopId) =>
        set((state) => ({
          deliveries: state.deliveries.map((delivery) =>
            delivery.stopId === stopId && delivery.status === 'in_transit'
              ? { ...delivery, status: 'arrived' as DeliveryStatus }
              : delivery
          ),
        })),

      retryDelivery: (stopId) =>
        set((state) => ({
          deliveries: state.deliveries.map((delivery) =>
            delivery.stopId === stopId && delivery.status === 'issue'
              ? { ...delivery, status: 'arrived' as DeliveryStatus, issueData: undefined }
              : delivery
          ),
        })),

      setRefreshing: (isRefreshing) => set({ isRefreshing }),

      refreshDeliveries: async () => {
        set({ isRefreshing: true });
        
        // Simulate API refresh with 1 second delay
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // In real app, this would fetch from API
        // For mock, we just update the timestamp to simulate refresh
        set((state) => ({
          isRefreshing: false,
          lastRefreshTimestamp: new Date().toISOString(),
          // Optionally reset some delivery data here
        }));
      },

      // Getters
      getDeliveryById: (stopId) => {
        return get().deliveries.find((d) => d.stopId === stopId);
      },

      getPendingDeliveries: () => {
        return get().deliveries.filter(
          (d) => d.status === 'pending' || d.status === 'in_transit'
        );
      },

      getNextPendingDelivery: () => {
        const pending = get().deliveries.filter(
          (d) => d.status === 'pending' || d.status === 'in_transit'
        );
        return pending.sort((a, b) => a.sequence - b.sequence)[0];
      },

      // New getters
      getDeliveriesByStatus: (status) => {
        return get().deliveries.filter((d) => d.status === status);
      },

      getSortedDeliveries: () => {
        return [...get().deliveries].sort((a, b) => a.sequence - b.sequence);
      },

      getInProgressDeliveries: () => {
        return get().deliveries.filter(
          (d) => d.status === 'in_transit' || d.status === 'arrived'
        ).sort((a, b) => a.sequence - b.sequence);
      },

      getCompletedDeliveries: () => {
        return get().deliveries.filter(
          (d) => d.status === 'completed' || d.status === 'issue'
        ).sort((a, b) => a.sequence - b.sequence);
      },

      getNextStartableDelivery: () => {
        const deliveries = get().getSortedDeliveries();
        
        // First check for in_transit or arrived
        const inProgress = deliveries.find(
          (d) => d.status === 'in_transit' || d.status === 'arrived'
        );
        if (inProgress) return inProgress;
        
        // Then find first pending that can be started
        for (const delivery of deliveries) {
          if (delivery.status === 'pending') {
            const { canStart } = get().canStartDelivery(delivery.stopId);
            if (canStart) return delivery;
          }
        }
        
        return undefined;
      },

      isDeliveryViewed: (stopId) => {
        return get().viewedDeliveryIds.includes(stopId);
      },

      canStartDelivery: (stopId) => {
        const delivery = get().getDeliveryById(stopId);
        if (!delivery) {
          return { canStart: false, reason: 'Delivery not found' };
        }

        // Can always continue if it's in_transit or arrived
        if (delivery.status === 'in_transit' || delivery.status === 'arrived') {
          return { canStart: true };
        }

        // Can only start pending deliveries
        if (delivery.status !== 'pending') {
          return { canStart: false, reason: 'Delivery is not pending' };
        }

        // Check if all previous sequence numbers are completed or have issues
        const deliveries = get().deliveries;
        const previousDeliveries = deliveries.filter((d) => d.sequence < delivery.sequence);
        const incompleteCount = previousDeliveries.filter(
          (d) => d.status !== 'completed' && d.status !== 'issue'
        ).length;

        if (incompleteCount > 0) {
          return {
            canStart: false,
            reason: `Complete previous ${incompleteCount === 1 ? 'delivery' : 'deliveries'} first`,
          };
        }

        return { canStart: true };
      },
    }),
    {
      name: 'nordpath-delivery-storage',
      partialize: (state) => ({
        deliveries: state.deliveries,
        activeDeliveryId: state.activeDeliveryId,
        viewedDeliveryIds: state.viewedDeliveryIds,
      }),
    }
  )
);

