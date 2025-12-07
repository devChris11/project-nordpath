// ============================================================================
// useMap Hook - Mapbox GL JS integration for NordPath
// ============================================================================

import { useEffect, useRef, useCallback, useState } from 'react';
import type { Coordinates, RoadAlert, DeliveryStop, BorderCrossing, RestStop, AlertSeverity } from '@/types';

// Dynamic import for mapbox-gl (SSR-safe)
type MapboxGL = typeof import('mapbox-gl');
let mapboxgl: MapboxGL | null = null;

// Load mapbox-gl dynamically
const loadMapboxGL = async (): Promise<MapboxGL | null> => {
  if (typeof window === 'undefined') return null;
  if (mapboxgl) return mapboxgl;
  
  try {
    const module = await import('mapbox-gl');
    mapboxgl = module;
    return module;
  } catch (error) {
    console.error('Failed to load mapbox-gl:', error);
    return null;
  }
};

// Set Mapbox access token
const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || '';

// Map styles
const MAP_STYLES = {
  dark: 'mapbox://styles/mapbox/dark-v11',
  light: 'mapbox://styles/mapbox/light-v11',
} as const;

// Nordic region bounds (roughly)
const NORDIC_BOUNDS: [[number, number], [number, number]] = [
  [4.0, 54.0],   // Southwest: [lng, lat]
  [32.0, 72.0],  // Northeast: [lng, lat]
];

// Severity colors for route segments
const SEVERITY_COLORS: Record<AlertSeverity, string> = {
  info: '#FCD34D',      // Yellow
  caution: '#FCD34D',   // Yellow
  warning: '#F97316',   // Orange
  critical: '#DC2626',  // Red
};

// Delivery status colors
const DELIVERY_STATUS_COLORS: Record<string, string> = {
  pending: '#6B7280',     // Gray
  in_transit: '#3B82F6',  // Blue
  arrived: '#F59E0B',     // Amber
  completed: '#22C55E',   // Green
  issue: '#DC2626',       // Red
};

export interface UseMapOptions {
  container: HTMLElement | null;
  theme: 'dark' | 'light';
  initialCenter?: Coordinates;
  initialZoom?: number;
  onMapLoad?: (map: any) => void;
}

export interface MapMarkerData {
  id: string;
  coordinates: Coordinates;
  type: 'delivery' | 'border' | 'restStop' | 'currentPosition';
  data?: DeliveryStop | BorderCrossing | RestStop;
  sequence?: number;
  status?: string;
}

export function useMap(options: UseMapOptions) {
  const { container, theme, initialCenter, initialZoom = 7, onMapLoad } = options;
  const mapRef = useRef<any>(null);
  const mapboxModuleRef = useRef<MapboxGL | null>(null);
  const markersRef = useRef<Map<string, any>>(new Map());
  const popupRef = useRef<any>(null);
  const [isMapReady, setIsMapReady] = useState(false);
  const [isStyleLoaded, setIsStyleLoaded] = useState(false);

  // Initialize map
  useEffect(() => {
    if (!container) return;
    if (!MAPBOX_TOKEN) {
      console.error('[useMap] MAPBOX TOKEN IS MISSING! Check your .env.local file');
      return;
    }
    if (mapRef.current) return;

    let isMounted = true;

    const initMap = async () => {
      const mapbox = await loadMapboxGL();
      if (!mapbox || !isMounted) return;

      mapboxModuleRef.current = mapbox;
      mapbox.default.accessToken = MAPBOX_TOKEN;

      const map = new mapbox.default.Map({
        container,
        style: MAP_STYLES[theme],
        center: initialCenter || [18.0686, 59.3293], // Default to Stockholm
        zoom: initialZoom,
        maxBounds: NORDIC_BOUNDS,
        pitchWithRotate: false,
        dragRotate: false,
      });

      // Add navigation controls (zoom buttons)
      map.addControl(
        new mapbox.default.NavigationControl({
          showCompass: false,
          visualizePitch: false,
        }),
        'bottom-right'
      );

      // Handle map load
      map.on('load', () => {
        if (isMounted) {
          setIsMapReady(true);
          setIsStyleLoaded(true);
          onMapLoad?.(map);
        }
      });

      // Handle map error
      map.on('error', (e: any) => {
        console.error('[Mapbox Error]:', e);
      });

      // Handle style load (for theme changes)
      map.on('style.load', () => {
        if (isMounted) {
          setIsStyleLoaded(true);
        }
      });

      mapRef.current = map;
    };

    initMap().catch((error) => {
      console.error('[Mapbox Init Error]:', error);
    });

    return () => {
      isMounted = false;
      // Cleanup markers
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current.clear();
      
      // Cleanup popup
      popupRef.current?.remove();
      
      // Cleanup map
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      setIsMapReady(false);
      setIsStyleLoaded(false);
    };
  }, [container, MAPBOX_TOKEN]);

  // Handle theme changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapReady) return;

    const currentStyle = map.getStyle()?.sprite;
    const targetStyle = MAP_STYLES[theme];
    
    // Check if we need to change the style
    if (currentStyle && !currentStyle.includes(theme)) {
      setIsStyleLoaded(false);
      map.setStyle(targetStyle);
    }
  }, [theme, isMapReady]);

  // Add route line to map
  const addRouteLine = useCallback((coordinates: Coordinates[], alerts: RoadAlert[] = []) => {
    const map = mapRef.current;
    if (!map || !isStyleLoaded) return;

    // Remove existing route layers and sources
    if (map.getLayer('route-line')) map.removeLayer('route-line');
    if (map.getLayer('route-line-casing')) map.removeLayer('route-line-casing');
    if (map.getSource('route')) map.removeSource('route');

    // Remove any existing alert segment layers
    const style = map.getStyle();
    if (style?.layers) {
      style.layers.forEach((layer) => {
        if (layer.id.startsWith('alert-segment-')) {
          map.removeLayer(layer.id);
        }
      });
    }
    if (style?.sources) {
      Object.keys(style.sources).forEach((sourceId) => {
        if (sourceId.startsWith('alert-segment-')) {
          map.removeSource(sourceId);
        }
      });
    }

    if (coordinates.length < 2) return;

    // Add main route source
    map.addSource('route', {
      type: 'geojson',
      data: {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: coordinates,
        },
      },
    });

    // Add route casing (outline)
    map.addLayer({
      id: 'route-line-casing',
      type: 'line',
      source: 'route',
      layout: {
        'line-join': 'round',
        'line-cap': 'round',
      },
      paint: {
        'line-color': '#0f172a',
        'line-width': 8,
      },
    });

    // Add main route line
    map.addLayer({
      id: 'route-line',
      type: 'line',
      source: 'route',
      layout: {
        'line-join': 'round',
        'line-cap': 'round',
      },
      paint: {
        'line-color': '#2DD4BF', // Arctic Teal
        'line-width': 4,
      },
    });

    // Add colored segments for alerts
    alerts.forEach((alert, index) => {
      const segmentId = `alert-segment-${index}`;
      const { startCoordinates, endCoordinates } = alert.affectedSegment;

      // Find the route segment that matches the alert
      const segmentCoords = findRouteSegment(
        coordinates,
        startCoordinates,
        endCoordinates
      );

      if (segmentCoords.length >= 2) {
        map.addSource(segmentId, {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: segmentCoords,
            },
          },
        });

        map.addLayer({
          id: segmentId,
          type: 'line',
          source: segmentId,
          layout: {
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': SEVERITY_COLORS[alert.severity],
            'line-width': 4,
          },
        });
      }
    });
  }, [isStyleLoaded]);

  // Create delivery marker element
  const createDeliveryMarkerElement = useCallback((sequence: number, status: string): HTMLElement => {
    const el = document.createElement('div');
    el.className = 'delivery-marker';
    el.style.cssText = `
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background-color: ${DELIVERY_STATUS_COLORS[status] || DELIVERY_STATUS_COLORS.pending};
      border: 3px solid white;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: bold;
      font-size: 14px;
      cursor: pointer;
      transition: transform 0.2s ease;
    `;
    el.innerHTML = `${sequence}`;
    el.addEventListener('mouseenter', () => {
      el.style.transform = 'scale(1.1)';
    });
    el.addEventListener('mouseleave', () => {
      el.style.transform = 'scale(1)';
    });
    return el;
  }, []);

  // Create border marker element
  const createBorderMarkerElement = useCallback((fromCountry: string, toCountry: string): HTMLElement => {
    const el = document.createElement('div');
    el.className = 'border-marker';
    el.style.cssText = `
      width: 40px;
      height: 32px;
      border-radius: 8px;
      background-color: #1e293b;
      border: 2px solid #3b82f6;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      cursor: pointer;
      transition: transform 0.2s ease;
    `;
    const flags: Record<string, string> = {
      SE: '🇸🇪',
      NO: '🇳🇴',
      FI: '🇫🇮',
      DK: '🇩🇰',
    };
    el.innerHTML = `${flags[fromCountry] || '🏳'}→${flags[toCountry] || '🏳'}`;
    el.addEventListener('mouseenter', () => {
      el.style.transform = 'scale(1.1)';
    });
    el.addEventListener('mouseleave', () => {
      el.style.transform = 'scale(1)';
    });
    return el;
  }, []);

  // Create rest stop marker element
  const createRestStopMarkerElement = useCallback((): HTMLElement => {
    const el = document.createElement('div');
    el.className = 'rest-stop-marker';
    el.style.cssText = `
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background-color: #1e293b;
      border: 2px solid #8b5cf6;
      box-shadow: 0 2px 6px rgba(0,0,0,0.3);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      cursor: pointer;
      transition: transform 0.2s ease;
    `;
    el.innerHTML = '☕';
    el.addEventListener('mouseenter', () => {
      el.style.transform = 'scale(1.1)';
    });
    el.addEventListener('mouseleave', () => {
      el.style.transform = 'scale(1)';
    });
    return el;
  }, []);

  // Create current position (truck) marker element
  const createTruckMarkerElement = useCallback((): HTMLElement => {
    const el = document.createElement('div');
    el.className = 'truck-marker';
    el.style.cssText = `
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background-color: #2DD4BF;
      border: 4px solid white;
      box-shadow: 0 4px 12px rgba(45, 212, 191, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      z-index: 100;
      animation: pulse 2s infinite;
    `;
    el.innerHTML = '🚛';
    
    // Add pulse animation style
    if (!document.getElementById('truck-marker-styles')) {
      const style = document.createElement('style');
      style.id = 'truck-marker-styles';
      style.textContent = `
        @keyframes pulse {
          0%, 100% { box-shadow: 0 4px 12px rgba(45, 212, 191, 0.4); }
          50% { box-shadow: 0 4px 20px rgba(45, 212, 191, 0.6); }
        }
      `;
      document.head.appendChild(style);
    }
    
    return el;
  }, []);

  // Add or update marker
  const setMarker = useCallback((
    id: string,
    coordinates: Coordinates,
    element: HTMLElement,
    onClick?: () => void
  ) => {
    const map = mapRef.current;
    const mapbox = mapboxModuleRef.current;
    if (!map || !mapbox) return;

    // Remove existing marker if it exists
    const existingMarker = markersRef.current.get(id);
    if (existingMarker) {
      existingMarker.remove();
    }

    // Create new marker
    const marker = new mapbox.default.Marker({
      element,
      anchor: 'center',
    })
      .setLngLat(coordinates)
      .addTo(map);

    if (onClick) {
      element.addEventListener('click', onClick);
    }

    markersRef.current.set(id, marker);

    return marker;
  }, []);

  // Remove marker
  const removeMarker = useCallback((id: string) => {
    const marker = markersRef.current.get(id);
    if (marker) {
      marker.remove();
      markersRef.current.delete(id);
    }
  }, []);

  // Update marker position with animation
  const updateMarkerPosition = useCallback((id: string, coordinates: Coordinates, animate: boolean = true) => {
    const map = mapRef.current;
    const marker = markersRef.current.get(id);
    if (!map || !marker) return;

    if (animate) {
      // Use flyTo for smooth animation
      marker.setLngLat(coordinates);
    } else {
      marker.setLngLat(coordinates);
    }
  }, []);

  // Show popup
  const showPopup = useCallback((coordinates: Coordinates, content: string | HTMLElement) => {
    const map = mapRef.current;
    const mapbox = mapboxModuleRef.current;
    if (!map || !mapbox) return;

    // Remove existing popup
    popupRef.current?.remove();

    const popup = new mapbox.default.Popup({
      closeButton: true,
      closeOnClick: true,
      maxWidth: '280px',
      className: 'nordpath-popup',
    })
      .setLngLat(coordinates)
      .setHTML(typeof content === 'string' ? content : '')
      .addTo(map);

    if (typeof content !== 'string') {
      popup.setDOMContent(content);
    }

    popupRef.current = popup;

    return popup;
  }, []);

  // Hide popup
  const hidePopup = useCallback(() => {
    popupRef.current?.remove();
    popupRef.current = null;
  }, []);

  // Fly to coordinates
  const flyTo = useCallback((coordinates: Coordinates, zoom?: number, options?: Record<string, unknown>) => {
    const map = mapRef.current;
    if (!map) return;

    map.flyTo({
      center: coordinates,
      zoom: zoom ?? map.getZoom(),
      duration: 1000,
      ...options,
    });
  }, []);

  // Ease to coordinates
  const easeTo = useCallback((coordinates: Coordinates, zoom?: number, options?: Record<string, unknown>) => {
    const map = mapRef.current;
    if (!map) return;

    map.easeTo({
      center: coordinates,
      zoom: zoom ?? map.getZoom(),
      duration: 500,
      ...options,
    });
  }, []);

  // Fit bounds to show all coordinates
  const fitBounds = useCallback((coordinates: Coordinates[], padding: number = 50) => {
    const map = mapRef.current;
    const mapbox = mapboxModuleRef.current;
    if (!map || !mapbox || coordinates.length === 0) return;

    const bounds = coordinates.reduce(
      (bounds, coord) => bounds.extend(coord as [number, number]),
      new mapbox.default.LngLatBounds(coordinates[0], coordinates[0])
    );

    map.fitBounds(bounds, {
      padding,
      duration: 1000,
    });
  }, []);

  // Zoom controls
  const zoomIn = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    map.zoomIn({ duration: 300 });
  }, []);

  const zoomOut = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    map.zoomOut({ duration: 300 });
  }, []);

  // Set layer visibility
  const setLayerVisibility = useCallback((layerIdPrefix: string, visible: boolean) => {
    const map = mapRef.current;
    if (!map || !isStyleLoaded) return;

    const style = map.getStyle();
    if (!style?.layers) return;

    style.layers.forEach((layer) => {
      if (layer.id.startsWith(layerIdPrefix)) {
        map.setLayoutProperty(layer.id, 'visibility', visible ? 'visible' : 'none');
      }
    });
  }, [isStyleLoaded]);

  // Toggle marker visibility
  const setMarkersVisibility = useCallback((type: 'delivery' | 'border' | 'restStop', visible: boolean) => {
    markersRef.current.forEach((marker, id) => {
      if (id.startsWith(type)) {
        const el = marker.getElement();
        el.style.display = visible ? 'flex' : 'none';
      }
    });
  }, []);

  // Get current zoom level
  const getZoom = useCallback(() => {
    return mapRef.current?.getZoom() ?? initialZoom;
  }, [initialZoom]);

  // Get map instance (for advanced usage)
  const getMap = useCallback(() => mapRef.current, []);

  return {
    map: mapRef.current,
    isMapReady,
    isStyleLoaded,
    addRouteLine,
    createDeliveryMarkerElement,
    createBorderMarkerElement,
    createRestStopMarkerElement,
    createTruckMarkerElement,
    setMarker,
    removeMarker,
    updateMarkerPosition,
    showPopup,
    hidePopup,
    flyTo,
    easeTo,
    fitBounds,
    zoomIn,
    zoomOut,
    setLayerVisibility,
    setMarkersVisibility,
    getZoom,
    getMap,
  };
}

// Helper function to find route segment that matches alert coordinates
function findRouteSegment(
  routeCoordinates: Coordinates[],
  startCoord: Coordinates,
  endCoord: Coordinates
): Coordinates[] {
  // Find the indices of the closest points on the route to start and end
  let startIdx = 0;
  let endIdx = routeCoordinates.length - 1;
  let minStartDist = Infinity;
  let minEndDist = Infinity;

  routeCoordinates.forEach((coord, idx) => {
    const startDist = Math.sqrt(
      Math.pow(coord[0] - startCoord[0], 2) + Math.pow(coord[1] - startCoord[1], 2)
    );
    const endDist = Math.sqrt(
      Math.pow(coord[0] - endCoord[0], 2) + Math.pow(coord[1] - endCoord[1], 2)
    );

    if (startDist < minStartDist) {
      minStartDist = startDist;
      startIdx = idx;
    }
    if (endDist < minEndDist) {
      minEndDist = endDist;
      endIdx = idx;
    }
  });

  // Ensure startIdx < endIdx
  if (startIdx > endIdx) {
    [startIdx, endIdx] = [endIdx, startIdx];
  }

  return routeCoordinates.slice(startIdx, endIdx + 1);
}

export default useMap;
