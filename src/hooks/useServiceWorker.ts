// ============================================================================
// Service Worker Hook - Manages service worker registration and updates
// ============================================================================

import { useState, useEffect, useCallback } from 'react';

interface UseServiceWorkerReturn {
  isRegistered: boolean;
  isUpdateAvailable: boolean;
  isOfflineReady: boolean;
  registration: ServiceWorkerRegistration | null;
  updateServiceWorker: () => void;
  error: Error | null;
}

export function useServiceWorker(): UseServiceWorkerReturn {
  const [isRegistered, setIsRegistered] = useState(false);
  const [isUpdateAvailable, setIsUpdateAvailable] = useState(false);
  const [isOfflineReady, setIsOfflineReady] = useState(false);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const registerServiceWorker = async () => {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
        });

        setRegistration(reg);
        setIsRegistered(true);

        // Check if there's an update available
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;

          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                // New version available
                setIsUpdateAvailable(true);
              } else if (newWorker.state === 'activated') {
                // New version activated
                setIsOfflineReady(true);
              }
            });
          }
        });

        // Check if already active
        if (reg.active) {
          setIsOfflineReady(true);
        }

        // Check for updates periodically (every hour)
        const checkForUpdates = setInterval(() => {
          reg.update().catch(console.error);
        }, 60 * 60 * 1000);

        return () => clearInterval(checkForUpdates);
      } catch (err) {
        console.error('Service worker registration failed:', err);
        setError(err instanceof Error ? err : new Error('Service worker registration failed'));
      }
    };

    // Register on load
    if (document.readyState === 'complete') {
      registerServiceWorker();
    } else {
      window.addEventListener('load', registerServiceWorker);
      return () => window.removeEventListener('load', registerServiceWorker);
    }
  }, []);

  // Handle service worker update
  const updateServiceWorker = useCallback(() => {
    if (!registration?.waiting) return;

    // Tell the waiting service worker to skip waiting
    registration.waiting.postMessage({ type: 'SKIP_WAITING' });

    // Reload the page once the new service worker takes over
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      window.location.reload();
    });
  }, [registration]);

  return {
    isRegistered,
    isUpdateAvailable,
    isOfflineReady,
    registration,
    updateServiceWorker,
    error,
  };
}
