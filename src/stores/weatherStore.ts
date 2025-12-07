// ============================================================================
// Weather Store - Manages weather conditions and road alerts
// ============================================================================

import { create } from 'zustand';
import type { 
  WeatherConditions, 
  HourlyForecast, 
  RoadAlert, 
  MountainPass,
  PassStatus,
  WeatherStoreState 
} from '@/types';

interface WeatherStoreActions {
  setCurrentConditions: (conditions: WeatherConditions) => void;
  setHourlyForecast: (forecast: HourlyForecast[]) => void;
  setRoadAlerts: (alerts: RoadAlert[]) => void;
  addRoadAlert: (alert: RoadAlert) => void;
  removeRoadAlert: (alertId: string) => void;
  setMountainPasses: (passes: MountainPass[]) => void;
  updatePassStatus: (passId: string, status: PassStatus, conditions?: string) => void;
  refreshWeather: () => void;
}

type WeatherStore = WeatherStoreState & WeatherStoreActions;

const initialState: WeatherStoreState = {
  currentConditions: null,
  hourlyForecast: [],
  roadAlerts: [],
  mountainPasses: [],
  lastUpdated: null,
};

export const useWeatherStore = create<WeatherStore>()((set) => ({
  ...initialState,

  setCurrentConditions: (conditions) =>
    set({
      currentConditions: conditions,
      lastUpdated: new Date().toISOString(),
    }),

  setHourlyForecast: (forecast) =>
    set({
      hourlyForecast: forecast,
      lastUpdated: new Date().toISOString(),
    }),

  setRoadAlerts: (alerts) =>
    set({
      roadAlerts: alerts,
      lastUpdated: new Date().toISOString(),
    }),

  addRoadAlert: (alert) =>
    set((state) => ({
      roadAlerts: [...state.roadAlerts, alert],
      lastUpdated: new Date().toISOString(),
    })),

  removeRoadAlert: (alertId) =>
    set((state) => ({
      roadAlerts: state.roadAlerts.filter((a) => a.alertId !== alertId),
      lastUpdated: new Date().toISOString(),
    })),

  setMountainPasses: (passes) =>
    set({
      mountainPasses: passes,
      lastUpdated: new Date().toISOString(),
    }),

  updatePassStatus: (passId, status, conditions) =>
    set((state) => ({
      mountainPasses: state.mountainPasses.map((pass) =>
        pass.passId === passId
          ? { ...pass, status, ...(conditions && { conditions }) }
          : pass
      ),
      lastUpdated: new Date().toISOString(),
    })),

  refreshWeather: () =>
    set({
      lastUpdated: new Date().toISOString(),
    }),
}));

