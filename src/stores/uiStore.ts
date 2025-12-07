// ============================================================================
// UI Store - Application UI state management (non-persisted)
// ============================================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ActiveScreen, BottomSheetState, MapLayerVisibility, UIStoreState } from '@/types';

// Extended UI state for map
interface MapUIState {
  selectedStopId: string | null;
  selectedStopType: 'delivery' | 'border' | 'restStop' | null;
  isSearchOpen: boolean;
  followCurrentPosition: boolean;
}

interface UIStoreActions {
  navigate: (screen: ActiveScreen) => void;
  setBottomSheet: (state: BottomSheetState) => void;
  openModal: (modalId: string) => void;
  closeModal: () => void;
  toggleMapLayer: (layer: keyof MapLayerVisibility) => void;
  setMapLayerVisible: (layer: keyof MapLayerVisibility, visible: boolean) => void;
  // New map-related actions
  setSelectedStop: (stopId: string | null, type: 'delivery' | 'border' | 'restStop' | null) => void;
  setSearchOpen: (isOpen: boolean) => void;
  setFollowCurrentPosition: (follow: boolean) => void;
}

type ExtendedUIStoreState = UIStoreState & MapUIState;
type UIStore = ExtendedUIStoreState & UIStoreActions;

const initialState: ExtendedUIStoreState = {
  activeScreen: 'dashboard',
  bottomSheetState: 'collapsed',
  openModalId: null,
  isMapLayerVisible: {
    weather: true,
    traffic: true,
    restStops: true,
    borders: true,
  },
  // Map-specific state
  selectedStopId: null,
  selectedStopType: null,
  isSearchOpen: false,
  followCurrentPosition: false,
};

export const useUIStore = create<UIStore>()(
  persist(
    (set) => ({
      ...initialState,

      navigate: (screen) =>
        set({
          activeScreen: screen,
          bottomSheetState: 'collapsed', // Reset bottom sheet on navigation
          selectedStopId: null,
          selectedStopType: null,
        }),

      setBottomSheet: (state) => set({ bottomSheetState: state }),

      openModal: (modalId) => set({ openModalId: modalId }),

      closeModal: () => set({ openModalId: null }),

      toggleMapLayer: (layer) =>
        set((state) => ({
          isMapLayerVisible: {
            ...state.isMapLayerVisible,
            [layer]: !state.isMapLayerVisible[layer],
          },
        })),

      setMapLayerVisible: (layer, visible) =>
        set((state) => ({
          isMapLayerVisible: {
            ...state.isMapLayerVisible,
            [layer]: visible,
          },
        })),

      setSelectedStop: (stopId, type) =>
        set({
          selectedStopId: stopId,
          selectedStopType: type,
          bottomSheetState: stopId ? 'full' : 'half',
        }),

      setSearchOpen: (isOpen) => set({ isSearchOpen: isOpen }),

      setFollowCurrentPosition: (follow) => set({ followCurrentPosition: follow }),
    }),
    {
      name: 'nordpath-ui-storage',
      partialize: (state) => ({
        isMapLayerVisible: state.isMapLayerVisible,
      }),
    }
  )
);

