// ============================================================================
// NordPath Mock Data - Central Export File
// ============================================================================

import mockRouteData from './mockRoute.json';
import mockDeliveriesData from './mockDeliveries.json';
import mockRestStopsData from './mockRestStops.json';
import mockWeatherData from './mockWeather.json';
import mockRoadAlertsData from './mockRoadAlerts.json';
import mockBorderCrossingsData from './mockBorderCrossings.json';
import mockMountainPassesData from './mockMountainPasses.json';

import type {
  Route,
  Coordinates,
  DeliveryStop,
  RestStop,
  WeatherConditions,
  HourlyForecast,
  RoadAlert,
  BorderCrossing,
  MountainPass,
} from '@/types';

// Route data
export const mockRoute: Route = mockRouteData.route as Route;
export const mockRouteCoordinates: Coordinates[] = mockRouteData.routeCoordinates as Coordinates[];
export const mockWaypoints = mockRouteData.waypoints;

// Delivery data
export const mockDeliveries: DeliveryStop[] = mockDeliveriesData.deliveries as DeliveryStop[];

// Rest stop data
export const mockRestStops: RestStop[] = mockRestStopsData.restStops as RestStop[];

// Weather data
export const mockCurrentConditions: WeatherConditions = mockWeatherData.currentConditions as WeatherConditions;
export const mockHourlyForecast: HourlyForecast[] = mockWeatherData.hourlyForecast as HourlyForecast[];

// Road alerts
export const mockRoadAlerts: RoadAlert[] = mockRoadAlertsData.roadAlerts as RoadAlert[];

// Border crossings
export const mockBorderCrossings: BorderCrossing[] = mockBorderCrossingsData.borderCrossings as BorderCrossing[];

// Mountain passes
export const mockMountainPasses: MountainPass[] = mockMountainPassesData.mountainPasses as MountainPass[];

// Helper function to initialize all stores with mock data
export const initializeMockData = async () => {
  const { useRouteStore } = await import('@/stores/routeStore');
  const { useDeliveryStore } = await import('@/stores/deliveryStore');
  const { useRestStopStore } = await import('@/stores/restStopStore');
  const { useWeatherStore } = await import('@/stores/weatherStore');
  const { useBorderStore } = await import('@/stores/borderStore');

  // Initialize route
  useRouteStore.getState().setRoute(mockRoute);
  useRouteStore.getState().setRouteCoordinates(mockRouteCoordinates);
  useRouteStore.getState().updatePosition(mockRoute.origin.coordinates);

  // Initialize deliveries
  useDeliveryStore.getState().setDeliveries(mockDeliveries);
  const nextDelivery = useDeliveryStore.getState().getNextPendingDelivery();
  if (nextDelivery) {
    useRouteStore.getState().setNextStop(nextDelivery);
  }

  // Initialize rest stops
  useRestStopStore.getState().setStops(mockRestStops);

  // Initialize weather
  useWeatherStore.getState().setCurrentConditions(mockCurrentConditions);
  useWeatherStore.getState().setHourlyForecast(mockHourlyForecast);
  useWeatherStore.getState().setRoadAlerts(mockRoadAlerts);
  useWeatherStore.getState().setMountainPasses(mockMountainPasses);

  // Initialize border crossings
  useBorderStore.getState().setCrossings(mockBorderCrossings);
};

