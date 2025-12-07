// ============================================================================
// Theme Hook - Manages theme state and auto-detection
// ============================================================================

import { useEffect, useCallback } from 'react';
import { useSettingsStore } from '@/stores/settingsStore';
import type { ThemeOption } from '@/types';

export function useTheme() {
  const theme = useSettingsStore((state) => state.theme);
  const updateSetting = useSettingsStore((state) => state.updateSetting);

  // Apply theme to document
  const applyTheme = useCallback((newTheme: ThemeOption) => {
    if (typeof document === 'undefined') return;

    const html = document.documentElement;
    
    if (newTheme === 'dark') {
      html.classList.add('dark');
      html.classList.remove('light');
    } else if (newTheme === 'light') {
      html.classList.remove('dark');
      html.classList.add('light');
    } else {
      // Auto - respect system preference
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (prefersDark) {
        html.classList.add('dark');
        html.classList.remove('light');
      } else {
        html.classList.remove('dark');
        html.classList.add('light');
      }
    }
  }, []);

  // Set theme
  const setTheme = useCallback((newTheme: ThemeOption) => {
    updateSetting('theme', newTheme);
    applyTheme(newTheme);
  }, [updateSetting, applyTheme]);

  // Initialize theme on mount
  useEffect(() => {
    applyTheme(theme);
  }, [theme, applyTheme]);

  // Listen for system theme changes when in auto mode
  useEffect(() => {
    if (typeof window === 'undefined' || theme !== 'auto') return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleChange = () => {
      applyTheme('auto');
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme, applyTheme]);

  // Get resolved theme (what's actually displayed)
  const resolvedTheme = useCallback((): 'dark' | 'light' => {
    if (theme === 'auto') {
      if (typeof window === 'undefined') return 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return theme;
  }, [theme]);

  return {
    theme,
    setTheme,
    resolvedTheme: resolvedTheme(),
    isDark: resolvedTheme() === 'dark',
    isLight: resolvedTheme() === 'light',
    isAuto: theme === 'auto',
  };
}
