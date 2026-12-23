import React from 'react';
import { Box, Typography, useTheme } from '@mui/material';
import { BRAND } from '@/theme/palette';

export const BrightLogo: React.FC<{ collapsed?: boolean; size?: 'sm' | 'md' | 'lg' }> = ({
  collapsed = false,
  size = 'md',
}) => {
  const isDark = useTheme().palette.mode === 'dark';
  const markSize = size === 'sm' ? 32 : size === 'lg' ? 42 : 36;
  const wordSize = size === 'sm' ? '1.05rem' : size === 'lg' ? '1.35rem' : '1.15rem';

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25, userSelect: 'none', minWidth: 0 }}>
      <Box
        sx={{
          width: markSize,
          height: markSize,
          borderRadius: '11px',
          bgcolor: BRAND.black,
          border: isDark ? '1px solid rgba(255, 193, 7, 0.35)' : 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          boxShadow: '0 4px 12px rgba(17, 17, 17, 0.16)',
        }}
      >
        <svg width={markSize * 0.62} height={markSize * 0.62} viewBox="0 0 24 24" fill="none">
          <path
            d="M4 15.2L6.2 9.4C6.7 8.1 7.9 7.2 9.3 7.2H14.7C16.1 7.2 17.3 8.1 17.8 9.4L20 15.2V18C20 18.6 19.5 19.2 18.8 19.2H17.2C16.6 19.2 16 18.6 16 18V17.2H8V18C8 18.6 7.4 19.2 6.8 19.2H5.2C4.5 19.2 4 18.6 4 18V15.2Z"
            fill={BRAND.gold}
          />
          <path d="M7.8 9.4H16.2L17.2 12H6.8L7.8 9.4Z" fill={BRAND.black} />
          <circle cx="8" cy="14.5" r="1.3" fill={BRAND.black} />
          <circle cx="16" cy="14.5" r="1.3" fill={BRAND.black} />
          <path d="M19.5 4L20.1 5.6L21.7 6.2L20.1 6.8L19.5 8.4L18.9 6.8L17.3 6.2L18.9 5.6L19.5 4Z" fill="#FFFFFF" />
        </svg>
      </Box>
      {!collapsed && (
        <Box
          data-logo
          sx={{
            lineHeight: 1,
            minWidth: 0,
            // The phone header has no room for the wordmark on 320px screens.
            ...(size === 'sm' && { '@media (max-width: 359.95px)': { display: 'none' } }),
          }}
        >
          <Typography
            component="div"
            sx={{ fontWeight: 800, fontSize: wordSize, letterSpacing: '0.02em', lineHeight: 1.05, whiteSpace: 'nowrap' }}
          >
            <Box component="span" sx={{ color: isDark ? '#FFFFFF' : BRAND.black }}>
              BRIG
            </Box>
            <Box component="span" sx={{ color: BRAND.gold }}>
              HT
            </Box>
          </Typography>
          <Typography
            component="div"
            sx={{
              fontSize: '0.62rem',
              fontWeight: 700,
              letterSpacing: '0.09em',
              color: 'text.secondary',
              mt: 0.3,
              whiteSpace: 'nowrap',
              textTransform: 'uppercase',
            }}
          >
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
              Doorstep{' '}
            </Box>
            Worker
          </Typography>
        </Box>
      )}
    </Box>
  );
};
