import React, { createContext, useContext, useMemo, useState, useEffect } from 'react';
import { ThemeProvider, CssBaseline, createTheme, type PaletteMode } from '@mui/material';
import { getPalette } from './palette';
import { typography } from './typography';
import { getComponentOverrides } from './components';

interface ThemeModeContextValue {
  mode: PaletteMode;
  toggleMode: () => void;
  setMode: (mode: PaletteMode) => void;
}

const ThemeModeContext = createContext<ThemeModeContextValue | undefined>(undefined);

const STORAGE_KEY = 'bright_admin_theme_mode';

export const ThemeModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setModeState] = useState<PaletteMode>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
    document.documentElement.dataset.theme = mode;
  }, [mode]);

  const setMode = (next: PaletteMode) => setModeState(next);
  const toggleMode = () => setModeState((prev) => (prev === 'light' ? 'dark' : 'light'));

  const theme = useMemo(() => {
    const base = createTheme({
      palette: getPalette(mode),
      typography,
      shape: { borderRadius: 12 },
    });
    return createTheme(base, {
      components: getComponentOverrides(base),
    });
  }, [mode]);

  const value = useMemo(() => ({ mode, toggleMode, setMode }), [mode]);

  return (
    <ThemeModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemeModeContext.Provider>
  );
};

export const useThemeMode = (): ThemeModeContextValue => {
  const ctx = useContext(ThemeModeContext);
  if (!ctx) {
    throw new Error('useThemeMode must be used within ThemeModeProvider');
  }
  return ctx;
};
