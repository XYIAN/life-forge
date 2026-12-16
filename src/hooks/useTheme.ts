import { useEffect, useSyncExternalStore } from 'react';
import { plainStringCodec, useStoredState, type StorageCodec } from './use-stored-state';

type Theme = 'light' | 'dark';

const prefersDarkQuery = '(prefers-color-scheme: dark)';

function subscribeToPrefersDark(listener: () => void) {
  const query = window.matchMedia(prefersDarkQuery);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

export function useTheme() {
  // A saved choice wins; otherwise follow the system preference (light on the server).
  const [savedTheme, saveTheme] = useStoredState<Theme | null>(
    'theme',
    null,
    parsed => (parsed === 'dark' || parsed === 'light' ? parsed : null),
    plainStringCodec as unknown as StorageCodec<Theme | null>
  );
  const prefersDark = useSyncExternalStore(
    subscribeToPrefersDark,
    () => window.matchMedia(prefersDarkQuery).matches,
    () => false
  );
  const theme: Theme = savedTheme ?? (prefersDark ? 'dark' : 'light');
  const isDark = theme === 'dark';

  useEffect(() => {
    // Apply theme to document
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const toggleTheme = () => {
    saveTheme(theme === 'light' ? 'dark' : 'light');
  };

  const setLightTheme = () => {
    saveTheme('light');
  };

  const setDarkTheme = () => {
    saveTheme('dark');
  };

  return {
    theme,
    isDark,
    toggleTheme,
    setLightTheme,
    setDarkTheme,
  };
}
