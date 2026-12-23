import React, { createContext, useContext, useMemo, useState } from 'react';
import { createTheme, CssBaseline, ThemeProvider, type PaletteMode } from '@mui/material';
import { BRAND, getPalette } from './palette';

const STORAGE_KEY = 'bright_worker_theme_mode';

interface ThemeModeCtx {
  mode: PaletteMode;
  toggleMode: () => void;
}

const ThemeModeContext = createContext<ThemeModeCtx>({
  mode: 'light',
  toggleMode: () => undefined,
});

export const useThemeMode = () => useContext(ThemeModeContext);

export const ThemeModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<PaletteMode>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const toggleMode = () => {
    setMode((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const theme = useMemo(() => {
    const isDark = mode === 'dark';
    return createTheme({
      palette: getPalette(mode),
      typography: {
        fontFamily: "'Plus Jakarta Sans', Helvetica, Arial, sans-serif",
        h4: { fontWeight: 700, fontSize: '1.25rem', lineHeight: 1.35 },
        h5: { fontWeight: 600, fontSize: '1.1rem', lineHeight: 1.4 },
        h6: { fontWeight: 600, fontSize: '0.975rem', lineHeight: 1.45 },
        button: { fontWeight: 600, textTransform: 'none' },
      },
      components: {
        MuiAlert: {
          styleOverrides: {
            root: ({ theme, ownerState }) =>
              theme.palette.mode === 'dark' && (ownerState.variant ?? 'standard') === 'standard'
                ? {
                    color: theme.palette.text.primary,
                    backgroundColor: theme.palette[ownerState.severity ?? 'success'].light,
                  }
                : {},
          },
        },
        MuiCard: {
          defaultProps: { elevation: 0 },
          styleOverrides: {
            root: {
              borderRadius: 18,
              backgroundColor: isDark ? BRAND.surfaceDark : '#FFFFFF',
              backgroundImage: 'none',
              border: isDark ? '1px solid rgba(255,255,255,0.06)' : 'none',
              boxShadow: isDark
                ? '0 4px 18px rgba(0, 0, 0, 0.32)'
                : '0 2px 10px rgba(37, 83, 185, 0.07)',
            },
          },
        },
        MuiButton: {
          defaultProps: { disableElevation: true },
          styleOverrides: {
            root: {
              borderRadius: 10,
              fontWeight: 600,
              minHeight: 40,
            },
            // Gold text on white is unreadable, so light mode uses the darker readable gold.
            outlinedPrimary: isDark
              ? {}
              : { color: BRAND.goldReadableLight, borderColor: BRAND.goldReadableLight },
            textPrimary: isDark ? {} : { color: BRAND.goldReadableLight },
            containedPrimary: {
              backgroundColor: BRAND.gold,
              color: BRAND.black,
              '&:hover': { backgroundColor: BRAND.goldDark },
            },
          },
        },
        MuiDialog: {
          styleOverrides: {
            paper: {
              borderRadius: 18,
              backgroundColor: isDark ? BRAND.surfaceElevatedDark : '#FFFFFF',
            },
          },
        },
        MuiOutlinedInput: {
          styleOverrides: {
            root: { borderRadius: 10 },
          },
        },
      },
    });
  }, [mode]);

  return (
    <ThemeModeContext.Provider value={{ mode, toggleMode }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemeModeContext.Provider>
  );
};
