// ============================================================================
// Settings Store - User preferences and app configuration
// ============================================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { 
  Settings, 
  ThemeOption, 
  Language, 
  NotificationPreferences,
  Amenity,
  AlertSeverity,
  SettingsStoreState 
} from '@/types';

type SettingsKey = keyof Settings;
type SettingsValue<K extends SettingsKey> = Settings[K];

interface SettingsStoreActions {
  updateSetting: <K extends SettingsKey>(key: K, value: SettingsValue<K>) => void;
  updateNotificationPreference: <K extends keyof NotificationPreferences>(
    key: K,
    value: NotificationPreferences[K]
  ) => void;
  setDefaultRestFilters: (filters: Amenity[]) => void;
  resetToDefaults: () => void;
}

type SettingsStore = SettingsStoreState & SettingsStoreActions;

const defaultNotifications: NotificationPreferences = {
  weatherWarnings: true,
  borderApproaching: true,
  tachographWarnings: true,
  deliveryUpdates: true,
  routeChanges: true,
  systemAlerts: true,
  severityThreshold: 'info' as AlertSeverity,
  soundEnabled: true,
  vibrationEnabled: true,
};

const defaultSettings: SettingsStoreState = {
  theme: 'dark' as ThemeOption,
  language: 'en' as Language,
  distanceUnit: 'km',
  temperatureUnit: 'celsius',
  timeFormat: '24h',
  notifications: defaultNotifications,
  defaultRestFilters: [],
};

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      ...defaultSettings,

      updateSetting: (key, value) =>
        set((state) => ({
          ...state,
          [key]: value,
        })),

      updateNotificationPreference: (key, value) =>
        set((state) => ({
          notifications: {
            ...state.notifications,
            [key]: value,
          },
        })),

      setDefaultRestFilters: (filters) => set({ defaultRestFilters: filters }),

      resetToDefaults: () => set(defaultSettings),
    }),
    {
      name: 'nordpath-settings-storage',
    }
  )
);

