import type { ThemeOptions } from '@mui/material';

export const typography: ThemeOptions['typography'] = {
  fontFamily: "'Plus Jakarta Sans', Helvetica, Arial, sans-serif",
  h1: { fontWeight: 700, fontSize: '2rem', lineHeight: 1.25, letterSpacing: '-0.02em' },
  h2: { fontWeight: 700, fontSize: '1.625rem', lineHeight: 1.3, letterSpacing: '-0.015em' },
  h3: { fontWeight: 700, fontSize: '1.375rem', lineHeight: 1.35, letterSpacing: '-0.01em' },
  h4: { fontWeight: 700, fontSize: '1.25rem', lineHeight: 1.35, letterSpacing: '-0.01em' },
  h5: { fontWeight: 600, fontSize: '1.125rem', lineHeight: 1.4 },
  h6: { fontWeight: 600, fontSize: '0.975rem', lineHeight: 1.45 },
  subtitle1: { fontWeight: 600, fontSize: '0.875rem', lineHeight: 1.5 },
  subtitle2: { fontWeight: 400, fontSize: '0.8125rem', lineHeight: 1.5 },
  body1: { fontWeight: 400, fontSize: '0.875rem', lineHeight: 1.5 },
  body2: { fontWeight: 400, fontSize: '0.8125rem', lineHeight: 1.5 },
  button: { fontWeight: 600, fontSize: '0.84rem', textTransform: 'none', lineHeight: 1.4 },
  caption: { fontWeight: 500, fontSize: '0.75rem', lineHeight: 1.4 },
  overline: { fontWeight: 700, fontSize: '0.7rem', letterSpacing: '0.06em', lineHeight: 1.6 },
};
