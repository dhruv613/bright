import type { PaletteMode, PaletteOptions } from '@mui/material';

export const BRAND = {
  gold: '#FFC107',
  goldDark: '#E5AC00',
  goldLight: '#FFE082',
  goldSoftLight: '#FFF6D6',
  goldSoftDark: 'rgba(255, 193, 7, 0.16)',
  goldReadableLight: '#855C00',
  black: '#111111',
  inkLight: '#111C2D',
  canvasLight: '#F4F7FB',
  canvasDark: '#0B1220',
  surfaceDark: '#111C2D',
  surfaceElevatedDark: '#162338',
} as const;

export const getPalette = (mode: PaletteMode): PaletteOptions => {
  const isDark = mode === 'dark';

  return {
    mode,
    primary: {
      main: BRAND.gold,
      dark: BRAND.goldDark,
      light: BRAND.goldLight,
      contrastText: BRAND.black,
    },
    secondary: {
      main: isDark ? '#38BDF8' : '#111C2D',
      light: isDark ? '#7DD3FC' : '#2D3C54',
      dark: isDark ? '#0284C7' : '#090F18',
      contrastText: isDark ? '#0B1220' : '#FFFFFF',
    },
    success: {
      main: isDark ? '#34D399' : '#0F764D',
      light: isDark ? 'rgba(52, 211, 153, 0.16)' : '#DFFFF3',
      dark: '#0E6B47',
      contrastText: isDark ? '#062B1C' : '#FFFFFF',
    },
    warning: {
      main: isDark ? '#FBBF24' : '#925800',
      light: isDark ? 'rgba(251, 191, 36, 0.16)' : '#FFF6D6',
      dark: '#9A5B00',
      contrastText: isDark ? '#111111' : '#FFFFFF',
    },
    error: {
      main: isDark ? '#FB7185' : '#B93A22',
      light: isDark ? 'rgba(251, 113, 133, 0.16)' : '#FFEDE9',
      dark: '#B63A24',
      contrastText: isDark ? '#3B0710' : '#FFFFFF',
    },
    info: {
      main: isDark ? '#60A5FA' : '#00679F',
      light: isDark ? 'rgba(96, 165, 250, 0.16)' : '#E5F3FB',
      dark: '#005A92',
      contrastText: isDark ? '#07203F' : '#FFFFFF',
    },
    background: {
      default: isDark ? BRAND.canvasDark : BRAND.canvasLight,
      paper: isDark ? BRAND.surfaceDark : '#FFFFFF',
    },
    text: {
      primary: isDark ? '#F1F5F9' : BRAND.inkLight,
      secondary: isDark ? '#94A3B8' : '#5A6A85',
      disabled: isDark ? '#64748B' : '#94A3B8',
    },
    divider: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E5EAEF',
    action: {
      hover: isDark ? 'rgba(255, 255, 255, 0.04)' : '#F6F9FC',
      selected: isDark ? 'rgba(255, 193, 7, 0.14)' : 'rgba(255, 193, 7, 0.12)',
    },
  };
};
