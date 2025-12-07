// ============================================================================
// Alert Store - Manages system alerts and notifications
// ============================================================================

import { create } from 'zustand';
import type { Alert, AlertType, AlertSeverity, AlertStoreState } from '@/types';

interface AlertStoreActions {
  addAlert: (alert: Omit<Alert, 'id' | 'timestamp' | 'read' | 'dismissed'>) => void;
  markAsRead: (alertId: string) => void;
  markAllAsRead: () => void;
  dismissAlert: (alertId: string) => void;
  dismissAllByType: (type: AlertType) => void;
  clearAll: () => void;
}

interface AlertStoreGetters {
  getAlertsByType: (type: AlertType) => Alert[];
  getAlertsBySeverity: (severity: AlertSeverity) => Alert[];
  getActiveAlerts: () => Alert[];
}

type AlertStore = AlertStoreState & AlertStoreActions & AlertStoreGetters;

const initialState: AlertStoreState = {
  alerts: [],
  unreadCount: 0,
};

const generateId = () => `alert-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export const useAlertStore = create<AlertStore>()((set, get) => ({
  ...initialState,

  // Actions
  addAlert: (alertData) => {
    const newAlert: Alert = {
      ...alertData,
      id: generateId(),
      timestamp: new Date().toISOString(),
      read: false,
      dismissed: false,
    };

    set((state) => ({
      alerts: [newAlert, ...state.alerts],
      unreadCount: state.unreadCount + 1,
    }));
  },

  markAsRead: (alertId) =>
    set((state) => {
      const alert = state.alerts.find((a) => a.id === alertId);
      const wasUnread = alert && !alert.read;

      return {
        alerts: state.alerts.map((a) =>
          a.id === alertId ? { ...a, read: true } : a
        ),
        unreadCount: wasUnread ? state.unreadCount - 1 : state.unreadCount,
      };
    }),

  markAllAsRead: () =>
    set((state) => ({
      alerts: state.alerts.map((a) => ({ ...a, read: true })),
      unreadCount: 0,
    })),

  dismissAlert: (alertId) =>
    set((state) => ({
      alerts: state.alerts.map((a) =>
        a.id === alertId ? { ...a, dismissed: true, read: true } : a
      ),
      unreadCount: state.alerts.find((a) => a.id === alertId && !a.read)
        ? state.unreadCount - 1
        : state.unreadCount,
    })),

  dismissAllByType: (type) =>
    set((state) => {
      const unreadOfType = state.alerts.filter(
        (a) => a.type === type && !a.read && !a.dismissed
      ).length;

      return {
        alerts: state.alerts.map((a) =>
          a.type === type ? { ...a, dismissed: true, read: true } : a
        ),
        unreadCount: state.unreadCount - unreadOfType,
      };
    }),

  clearAll: () => set(initialState),

  // Getters
  getAlertsByType: (type) => {
    return get().alerts.filter((a) => a.type === type);
  },

  getAlertsBySeverity: (severity) => {
    return get().alerts.filter((a) => a.severity === severity);
  },

  getActiveAlerts: () => {
    return get().alerts.filter((a) => !a.dismissed);
  },
}));

