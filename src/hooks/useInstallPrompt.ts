// ============================================================================
// Install Prompt Hook - Manages PWA installation prompt
// ============================================================================

import { useState, useEffect, useCallback } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface UseInstallPromptReturn {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  showPrompt: () => Promise<boolean>;
  dismissPrompt: () => void;
  shouldShowBanner: boolean;
}

const INSTALL_DISMISSED_KEY = 'nordpath-install-dismissed';
const INSTALL_DISMISSED_EXPIRY = 7 * 24 * 60 * 60 * 1000; // 7 days in ms
const MIN_USAGE_TIME = 2 * 60 * 1000; // 2 minutes in ms

export function useInstallPrompt(): UseInstallPromptReturn {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [hasUsedApp, setHasUsedApp] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  // Check if already installed
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check display mode
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
    // Check iOS standalone
    const isIOSStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    setIsInstalled(isStandalone || isIOSStandalone);

    // Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIOSDevice);

    // Check if user previously dismissed
    const dismissed = localStorage.getItem(INSTALL_DISMISSED_KEY);
    if (dismissed) {
      const dismissedTime = parseInt(dismissed, 10);
      if (Date.now() - dismissedTime < INSTALL_DISMISSED_EXPIRY) {
        setIsDismissed(true);
      } else {
        localStorage.removeItem(INSTALL_DISMISSED_KEY);
      }
    }

    // Track usage time
    const usageTimer = setTimeout(() => {
      setHasUsedApp(true);
    }, MIN_USAGE_TIME);

    return () => clearTimeout(usageTimer);
  }, []);

  // Listen for beforeinstallprompt event
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleBeforeInstall = (e: Event) => {
      // Prevent Chrome 67+ from automatically showing the prompt
      e.preventDefault();
      // Store the event so it can be triggered later
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Trigger the install prompt
  const showPrompt = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt) {
      return false;
    }

    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;

      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
        return true;
      }

      return false;
    } catch (error) {
      console.error('Error showing install prompt:', error);
      return false;
    }
  }, [deferredPrompt]);

  // Dismiss the install prompt
  const dismissPrompt = useCallback(() => {
    setIsDismissed(true);
    localStorage.setItem(INSTALL_DISMISSED_KEY, Date.now().toString());
  }, []);

  // Calculate if banner should be shown
  const shouldShowBanner =
    !isInstalled &&
    !isDismissed &&
    hasUsedApp &&
    (!!deferredPrompt || isIOS);

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    showPrompt,
    dismissPrompt,
    shouldShowBanner,
  };
}
