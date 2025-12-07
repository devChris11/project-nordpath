// ============================================================================
// Current Time Hook - Updates time display every minute
// ============================================================================

import { useState, useEffect, useCallback } from 'react';
import { useSettingsStore } from '@/stores/settingsStore';
import type { Language } from '@/types';

// Locale mapping for date formatting
const languageLocales: Record<Language, string> = {
  en: 'en-GB',
  sv: 'sv-SE',
  no: 'nb-NO',
  fi: 'fi-FI',
  da: 'da-DK',
};

interface UseCurrentTimeReturn {
  time: string;
  date: string;
  rawDate: Date;
}

export function useCurrentTime(): UseCurrentTimeReturn {
  const [currentTime, setCurrentTime] = useState(new Date());
  const timeFormat = useSettingsStore((state) => state.timeFormat);
  const language = useSettingsStore((state) => state.language);

  useEffect(() => {
    // Update immediately to sync with minute boundary
    const now = new Date();
    setCurrentTime(now);

    // Calculate milliseconds until the next minute
    const msUntilNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds();

    // Set a timeout to sync with minute boundary
    const syncTimeout = setTimeout(() => {
      setCurrentTime(new Date());

      // Then set interval to update every minute
      const interval = setInterval(() => {
        setCurrentTime(new Date());
      }, 60000);

      // Store interval for cleanup
      (window as unknown as { __timeInterval: NodeJS.Timeout }).__timeInterval = interval;
    }, msUntilNextMinute);

    return () => {
      clearTimeout(syncTimeout);
      if ((window as unknown as { __timeInterval: NodeJS.Timeout }).__timeInterval) {
        clearInterval((window as unknown as { __timeInterval: NodeJS.Timeout }).__timeInterval);
      }
    };
  }, []);

  const formatTime = useCallback(
    (date: Date): string => {
      const locale = languageLocales[language] || 'en-GB';
      return date.toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: timeFormat === '12h',
      });
    },
    [timeFormat, language]
  );

  const formatDate = useCallback(
    (date: Date): string => {
      const locale = languageLocales[language] || 'en-GB';
      return date.toLocaleDateString(locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      });
    },
    [language]
  );

  return {
    time: formatTime(currentTime),
    date: formatDate(currentTime),
    rawDate: currentTime,
  };
}
