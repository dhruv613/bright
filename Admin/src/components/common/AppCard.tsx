import React from 'react';
import { Box, Card, CardContent, Typography, type SxProps, type Theme } from '@mui/material';

interface AppCardProps {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  sx?: SxProps<Theme>;
  contentSx?: SxProps<Theme>;
  noPadding?: boolean;
}

export const AppCard: React.FC<AppCardProps> = ({
  title,
  subtitle,
  action,
  children,
  sx,
  contentSx,
  noPadding = false,
}) => {
  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', ...sx }}>
      {(title || action) && (
        <Box
          sx={{
            px: { xs: 2.25, sm: 3 },
            pt: { xs: 2.25, sm: 2.75 },
            pb: subtitle ? 1.5 : 1,
            display: 'flex',
            alignItems: { xs: 'flex-start', sm: 'center' },
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1.5,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            {title && (
              <Typography variant="h5" sx={{ color: 'text.primary', fontWeight: 600 }}>
                {title}
              </Typography>
            )}
            {subtitle && (
              <Typography variant="subtitle2" sx={{ color: 'text.secondary', mt: 0.25 }}>
                {subtitle}
              </Typography>
            )}
          </Box>
          {action && <Box sx={{ flexShrink: 0, maxWidth: '100%' }}>{action}</Box>}
        </Box>
      )}
      <CardContent
        sx={{
          flexGrow: 1,
          p: noPadding ? 0 : { xs: 2.25, sm: 3 },
          pt: title || action ? (noPadding ? 0 : 1) : undefined,
          '&:last-child': {
            pb: noPadding ? 0 : { xs: 2.25, sm: 2.75 },
          },
          ...contentSx,
        }}
      >
        {children}
      </CardContent>
    </Card>
  );
};
