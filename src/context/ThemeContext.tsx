import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Appearance, AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '@/constants/theme';

export type ThemePreference = 'light' | 'dark' | 'system';

interface ThemeContextType {
  themePreference: ThemePreference;
  systemColorScheme: 'light' | 'dark';
  setThemePreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
  colors: typeof Colors.light;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextType>({
  themePreference: 'system',
  systemColorScheme: 'light',
  setThemePreference: () => {},
  toggleTheme: () => {},
  colors: Colors.light,
  isDark: false,
});

const THEME_STORAGE_KEY = '@app_theme_mode_v2';

function readSystemScheme(): 'light' | 'dark' {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  }
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

function applyNativeColorScheme(pref: ThemePreference) {
  if (Platform.OS === 'web') return;
  try {
    Appearance.setColorScheme(pref === 'system' ? 'auto' : pref);
  } catch {
    // Ignore if Appearance.setColorScheme is unsupported on this runtime.
  }
}

export function ThemeContextProvider({ children }: { children: React.ReactNode }) {
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('system');
  const [systemColorScheme, setSystemColorScheme] = useState<'light' | 'dark'>(readSystemScheme);
  const preferenceRef = useRef<ThemePreference>('system');

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (!active) return;
        const resolved: ThemePreference =
          saved === 'dark' || saved === 'light' || saved === 'system' ? saved : 'system';
        preferenceRef.current = resolved;
        setThemePreferenceState(resolved);
        applyNativeColorScheme(resolved);
        if (resolved === 'system') {
          setSystemColorScheme(readSystemScheme());
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = (event: MediaQueryListEvent) => {
        setSystemColorScheme(event.matches ? 'dark' : 'light');
      };
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    }

    const appearanceSub = Appearance.addChangeListener(({ colorScheme }) => {
      if (preferenceRef.current === 'system') {
        setSystemColorScheme(colorScheme === 'dark' ? 'dark' : 'light');
      }
    });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && preferenceRef.current === 'system') {
        setSystemColorScheme(readSystemScheme());
      }
    });

    return () => {
      appearanceSub.remove();
      appStateSub.remove();
    };
  }, []);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    preferenceRef.current = pref;
    setThemePreferenceState(pref);
    applyNativeColorScheme(pref);
    if (pref === 'system') {
      setSystemColorScheme(readSystemScheme());
    }
    AsyncStorage.setItem(THEME_STORAGE_KEY, pref).catch(() => {});
  }, []);

  const effectiveMode = themePreference === 'system' ? systemColorScheme : themePreference;
  const isDark = effectiveMode === 'dark';

  const toggleTheme = useCallback(() => {
    setThemePreference(isDark ? 'light' : 'dark');
  }, [isDark, setThemePreference]);

  const colors = isDark ? Colors.dark : Colors.light;

  return (
    <ThemeContext.Provider
      value={{ themePreference, systemColorScheme, setThemePreference, toggleTheme, colors, isDark }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeContext);
}
