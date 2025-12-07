// ============================================================================
// Map Utilities - Helper functions for Mapbox integration
// ============================================================================

import type { DeliveryStop, BorderCrossing, RestStop, Amenity, DeliveryStatus } from '@/types';
import { formatTimeWindow, formatDistance } from './utils';

// Country flag mapping
const FLAGS: Record<string, string> = {
  SE: '🇸🇪',
  NO: '🇳🇴',
  FI: '🇫🇮',
  DK: '🇩🇰',
};

// Amenity icon mapping
const AMENITY_ICONS: Record<Amenity, string> = {
  truck_parking: '🅿️',
  hot_meals: '🍽️',
  showers: '🚿',
  sleeping: '🛏️',
  fika_quality: '☕',
  fuel: '⛽',
  electric_hookup: '🔌',
  wifi: '📶',
};

// Status badge styles
const STATUS_STYLES: Record<DeliveryStatus, { bg: string; text: string; label: string }> = {
  pending: { bg: '#6B7280', text: '#fff', label: 'Pending' },
  in_transit: { bg: '#3B82F6', text: '#fff', label: 'In Transit' },
  arrived: { bg: '#F59E0B', text: '#000', label: 'Arrived' },
  completed: { bg: '#22C55E', text: '#fff', label: 'Completed' },
  issue: { bg: '#DC2626', text: '#fff', label: 'Issue' },
};

// Common popup styles
const POPUP_STYLES = `
  .nordpath-popup .mapboxgl-popup-content {
    background: #1e293b;
    border: 1px solid #334155;
    border-radius: 12px;
    padding: 0;
    box-shadow: 0 10px 25px rgba(0,0,0,0.4);
    color: #f8fafc;
    font-family: system-ui, -apple-system, sans-serif;
  }
  .nordpath-popup .mapboxgl-popup-tip {
    border-top-color: #1e293b;
  }
  .nordpath-popup .mapboxgl-popup-close-button {
    color: #94a3b8;
    font-size: 20px;
    padding: 8px 12px;
  }
  .nordpath-popup .mapboxgl-popup-close-button:hover {
    color: #f8fafc;
    background: transparent;
  }
  .popup-content {
    padding: 12px 16px;
  }
  .popup-title {
    font-weight: 600;
    font-size: 14px;
    margin-bottom: 8px;
    color: #f8fafc;
  }
  .popup-subtitle {
    font-size: 12px;
    color: #94a3b8;
    margin-bottom: 8px;
  }
  .popup-badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 12px;
    font-size: 11px;
    font-weight: 500;
  }
  .popup-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
    font-size: 12px;
    color: #cbd5e1;
  }
  .popup-actions {
    display: flex;
    gap: 8px;
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid #334155;
  }
  .popup-btn {
    flex: 1;
    padding: 8px 12px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    border: none;
    transition: opacity 0.2s;
  }
  .popup-btn:hover {
    opacity: 0.9;
  }
  .popup-btn-primary {
    background: #2DD4BF;
    color: #0f172a;
  }
  .popup-btn-secondary {
    background: #334155;
    color: #f8fafc;
  }
  .popup-rating {
    color: #FCD34D;
  }
  .popup-parking {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .popup-parking-bar {
    height: 6px;
    border-radius: 3px;
    background: #334155;
    flex: 1;
    overflow: hidden;
  }
  .popup-parking-fill {
    height: 100%;
    border-radius: 3px;
    transition: width 0.3s;
  }
  .popup-amenities {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 8px;
  }
  .popup-amenity {
    font-size: 14px;
    padding: 2px;
  }
  .popup-progress {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .popup-progress-bar {
    height: 4px;
    border-radius: 2px;
    background: #334155;
    flex: 1;
    overflow: hidden;
  }
  .popup-progress-fill {
    height: 100%;
    border-radius: 2px;
    background: #22C55E;
  }
`;

// Inject popup styles
export function injectPopupStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('nordpath-popup-styles')) return;
  
  const styleEl = document.createElement('style');
  styleEl.id = 'nordpath-popup-styles';
  styleEl.textContent = POPUP_STYLES;
  document.head.appendChild(styleEl);
}

// Create delivery popup content
export function createDeliveryPopupContent(
  delivery: DeliveryStop,
  distanceFromCurrent: number,
  onViewDetails?: () => void,
  onNavigate?: () => void
): HTMLElement {
  const container = document.createElement('div');
  container.className = 'popup-content';
  
  const status = STATUS_STYLES[delivery.status];
  
  container.innerHTML = `
    <div class="popup-title">${delivery.company}</div>
    <div class="popup-subtitle">
      ${FLAGS[delivery.country] || ''} ${delivery.city} • ${delivery.address}
    </div>
    <span class="popup-badge" style="background: ${status.bg}; color: ${status.text}">
      ${status.label}
    </span>
    <div class="popup-row">
      <span>🕐</span>
      <span>${formatTimeWindow(delivery.scheduledWindow.start, delivery.scheduledWindow.end)}</span>
    </div>
    <div class="popup-row">
      <span>📍</span>
      <span>${formatDistance(distanceFromCurrent)} away</span>
    </div>
    <div class="popup-actions">
      <button class="popup-btn popup-btn-primary" data-action="details">View Details</button>
      <button class="popup-btn popup-btn-secondary" data-action="navigate">Navigate</button>
    </div>
  `;
  
  // Add event listeners
  const detailsBtn = container.querySelector('[data-action="details"]');
  const navigateBtn = container.querySelector('[data-action="navigate"]');
  
  if (detailsBtn && onViewDetails) {
    detailsBtn.addEventListener('click', onViewDetails);
  }
  if (navigateBtn && onNavigate) {
    navigateBtn.addEventListener('click', onNavigate);
  }
  
  return container;
}

// Create border crossing popup content
export function createBorderPopupContent(
  crossing: BorderCrossing,
  documentProgress: { ready: number; total: number },
  onPrepareDocuments?: () => void
): HTMLElement {
  const container = document.createElement('div');
  container.className = 'popup-content';
  
  const progressPercent = documentProgress.total > 0 
    ? (documentProgress.ready / documentProgress.total) * 100 
    : 0;
  
  // Calculate freshness
  const lastUpdated = new Date(crossing.lastUpdated);
  const minutesAgo = Math.floor((Date.now() - lastUpdated.getTime()) / 60000);
  const freshnessText = minutesAgo < 5 ? 'Just updated' : `Updated ${minutesAgo}min ago`;
  
  container.innerHTML = `
    <div class="popup-title">${crossing.name}</div>
    <div class="popup-subtitle">
      ${FLAGS[crossing.fromCountry] || ''} → ${FLAGS[crossing.toCountry] || ''}
    </div>
    <div class="popup-row">
      <span>⏱️</span>
      <span>Wait time: ~${crossing.currentWaitTime}min</span>
    </div>
    <div class="popup-row" style="color: #64748b; font-size: 11px;">
      ${freshnessText}
    </div>
    <div class="popup-row">
      <span>📄</span>
      <span class="popup-progress">
        Documents: ${documentProgress.ready}/${documentProgress.total}
        <span class="popup-progress-bar" style="width: 60px;">
          <span class="popup-progress-fill" style="width: ${progressPercent}%"></span>
        </span>
      </span>
    </div>
    <div class="popup-actions">
      <button class="popup-btn popup-btn-primary" data-action="prepare">Prepare Documents</button>
    </div>
  `;
  
  // Add event listeners
  const prepareBtn = container.querySelector('[data-action="prepare"]');
  
  if (prepareBtn && onPrepareDocuments) {
    prepareBtn.addEventListener('click', onPrepareDocuments);
  }
  
  return container;
}

// Create rest stop popup content
export function createRestStopPopupContent(
  restStop: RestStop,
  distanceFromCurrent: number,
  onNavigate?: () => void,
  onSave?: () => void,
  isSaved?: boolean
): HTMLElement {
  const container = document.createElement('div');
  container.className = 'popup-content';
  
  // Calculate parking availability color
  const parkingPercent = restStop.parkingStatus.total > 0
    ? (restStop.parkingStatus.available / restStop.parkingStatus.total) * 100
    : 0;
  let parkingColor = '#22C55E'; // green
  if (parkingPercent < 30) parkingColor = '#DC2626'; // red
  else if (parkingPercent < 60) parkingColor = '#F59E0B'; // amber
  
  // Generate star rating
  const fullStars = Math.floor(restStop.rating);
  const hasHalfStar = restStop.rating % 1 >= 0.5;
  let stars = '★'.repeat(fullStars);
  if (hasHalfStar) stars += '½';
  stars += '☆'.repeat(5 - fullStars - (hasHalfStar ? 1 : 0));
  
  // Generate amenity icons
  const amenityIcons = restStop.amenities
    .slice(0, 6)
    .map(a => `<span class="popup-amenity" title="${a}">${AMENITY_ICONS[a] || '❓'}</span>`)
    .join('');
  
  container.innerHTML = `
    <div class="popup-title">${restStop.name}</div>
    <div class="popup-subtitle">
      ${FLAGS[restStop.country] || ''} ${restStop.city}
    </div>
    <div class="popup-row">
      <span class="popup-rating">${stars}</span>
      <span style="color: #64748b">(${restStop.reviewCount})</span>
    </div>
    <div class="popup-amenities">
      ${amenityIcons}
      ${restStop.amenities.length > 6 ? `<span style="color: #64748b; font-size: 11px;">+${restStop.amenities.length - 6}</span>` : ''}
    </div>
    <div class="popup-row popup-parking">
      <span>🅿️</span>
      <span>${restStop.parkingStatus.available}/${restStop.parkingStatus.total}</span>
      <span class="popup-parking-bar">
        <span class="popup-parking-fill" style="width: ${parkingPercent}%; background: ${parkingColor}"></span>
      </span>
    </div>
    <div class="popup-row">
      <span>📍</span>
      <span>${formatDistance(distanceFromCurrent)} away</span>
    </div>
    <div class="popup-actions">
      <button class="popup-btn popup-btn-secondary" data-action="navigate">Navigate</button>
      <button class="popup-btn popup-btn-secondary" data-action="save">${isSaved ? '❤️ Saved' : '🤍 Save'}</button>
    </div>
  `;
  
  // Add event listeners
  const navigateBtn = container.querySelector('[data-action="navigate"]');
  const saveBtn = container.querySelector('[data-action="save"]');
  
  if (navigateBtn && onNavigate) {
    navigateBtn.addEventListener('click', onNavigate);
  }
  if (saveBtn && onSave) {
    saveBtn.addEventListener('click', () => {
      onSave();
      // Update button text
      saveBtn.innerHTML = isSaved ? '🤍 Save' : '❤️ Saved';
    });
  }
  
  return container;
}

// Calculate distance between two coordinates (Haversine formula)
export function calculateDistanceFromCoordinates(
  coord1: [number, number],
  coord2: [number, number]
): number {
  const R = 6371; // Earth's radius in km
  const [lon1, lat1] = coord1;
  const [lon2, lat2] = coord2;

  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
