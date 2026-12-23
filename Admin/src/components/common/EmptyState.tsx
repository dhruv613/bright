import React from 'react';
import { Box, Button, Typography, useTheme } from '@mui/material';
import { IconAlertTriangle, IconInbox } from '@tabler/icons-react';

export const EmptyState: React.FC<{
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}> = ({ title, description, actionLabel, onAction, icon }) => {
  const isDark = useTheme().palette.mode === 'dark';
  return (
    <Box
      sx={{
        py: 5,
        px: 2,
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 1.25,
      }}
    >
      <Box
        sx={{
          width: 52,
          height: 52,
          borderRadius: '16px',
          bgcolor: isDark ? 'rgba(255,193,7,0.12)' : '#FFF6D6',
          color: isDark ? '#FFC107' : '#855C00',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon ?? <IconInbox size={26} stroke={1.7} />}
      </Box>
      <Typography variant="subtitle1" sx={{ color: 'text.primary' }}>
        {title}
      </Typography>
      {description && (
        <Typography variant="body2" sx={{ color: 'text.secondary', maxWidth: 360 }}>
          {description}
        </Typography>
      )}
      {actionLabel && onAction && (
        <Button variant="contained" size="small" sx={{ mt: 0.5 }} onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </Box>
  );
};

export const ErrorState: React.FC<{
  title?: string;
  description?: string;
  onRetry?: () => void;
}> = ({
  title = 'Unable to load data',
  description = 'Something went wrong while fetching records. Please try again.',
  onRetry,
}) => (
  <Box
    sx={{
      py: 5,
      px: 2,
      textAlign: 'center',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 1.25,
    }}
  >
    <Box
      sx={{
        width: 52,
        height: 52,
        borderRadius: '16px',
        bgcolor: 'error.light',
        color: 'error.main',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <IconAlertTriangle size={26} stroke={1.7} />
    </Box>
    <Typography variant="subtitle1">{title}</Typography>
    <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 360 }}>
      {description}
    </Typography>
    {onRetry && (
      <Button variant="outlined" size="small" onClick={onRetry}>
        Retry
      </Button>
    )}
  </Box>
);
