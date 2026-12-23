import type { Components, Theme } from '@mui/material';
import { BRAND } from './palette';

export const getComponentOverrides = (theme: Theme): Components<Omit<Theme, 'components'>> => {
  const isDark = theme.palette.mode === 'dark';

  return {
    MuiCssBaseline: {
      styleOverrides: {
        'html, body, #root': {
          minHeight: '100%',
        },
        body: {
          backgroundColor: theme.palette.background.default,
          color: theme.palette.text.primary,
          fontFamily: "'Plus Jakarta Sans', Helvetica, Arial, sans-serif",
          overflowX: 'clip',
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
        },
        '*': {
          boxSizing: 'border-box',
        },
        '::-webkit-scrollbar': {
          width: 7,
          height: 7,
        },
        '::-webkit-scrollbar-track': {
          backgroundColor: 'transparent',
        },
        '::-webkit-scrollbar-thumb': {
          backgroundColor: isDark ? 'rgba(148,163,184,0.28)' : 'rgba(17,28,45,0.18)',
          borderRadius: 999,
        },
      },
    },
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
    // Gold text on white is unreadable; the gold indicator stays, the label darkens.
    MuiTab: {
      styleOverrides: {
        root: isDark ? {} : { '&.Mui-selected': { color: '#855C00' } },
      },
    },
    MuiCard: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          borderRadius: 18,
          backgroundColor: theme.palette.background.paper,
          backgroundImage: 'none',
          border: isDark ? '1px solid rgba(255,255,255,0.06)' : 'none',
          boxShadow: isDark
            ? '0 4px 18px rgba(0, 0, 0, 0.32)'
            : '0 2px 10px rgba(37, 83, 185, 0.07)',
          transition: 'box-shadow 250ms ease, transform 220ms ease, border-color 250ms ease',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 10,
          textTransform: 'none',
          fontWeight: 600,
          padding: '8px 16px',
          transition: 'all 180ms ease',
        },
        containedPrimary: {
          backgroundColor: BRAND.gold,
          color: BRAND.black,
          '&:hover': {
            backgroundColor: BRAND.goldDark,
          },
        },
        outlined: {
          borderColor: theme.palette.divider,
          color: theme.palette.text.primary,
          '&:hover': {
            borderColor: isDark ? 'rgba(255,193,7,0.5)' : '#CBD5E1',
            backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F6F9FC',
          },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          transition: 'background-color 160ms ease, color 160ms ease',
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderColor: theme.palette.divider,
          padding: '13px 16px',
          fontSize: '0.8125rem',
        },
        head: {
          fontWeight: 600,
          fontSize: '0.75rem',
          color: theme.palette.text.secondary,
          whiteSpace: 'nowrap',
          backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#F8FAFC',
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          transition: 'background-color 150ms ease',
          '&:last-of-type td': {
            borderBottom: 0,
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 18,
          backgroundColor: isDark ? BRAND.surfaceElevatedDark : '#FFFFFF',
          border: isDark ? '1px solid rgba(255,255,255,0.08)' : 'none',
          boxShadow: isDark
            ? '0 24px 60px rgba(0,0,0,0.6)'
            : '0 20px 50px rgba(17, 28, 45, 0.16)',
        },
      },
    },
    MuiPopover: {
      styleOverrides: {
        paper: {
          borderRadius: 16,
          backgroundColor: isDark ? BRAND.surfaceElevatedDark : '#FFFFFF',
          border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid #EEF2F7',
          boxShadow: isDark
            ? '0 18px 44px rgba(0,0,0,0.55)'
            : '0 12px 34px rgba(37, 83, 185, 0.14)',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.palette.divider,
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: isDark ? 'rgba(255,193,7,0.45)' : '#B8C4D4',
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: BRAND.gold,
            borderWidth: 1.5,
          },
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          borderRadius: 8,
          fontSize: '0.75rem',
          fontWeight: 500,
          backgroundColor: isDark ? '#F1F5F9' : '#111C2D',
          color: isDark ? '#0B1220' : '#FFFFFF',
        },
      },
    },
  };
};
