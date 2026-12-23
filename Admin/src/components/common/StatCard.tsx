import React from 'react';
import { Avatar, Box, Card, Typography, useTheme } from '@mui/material';

export type StatTone = 'gold' | 'blue' | 'green' | 'coral' | 'purple' | 'cyan' | 'slate';

interface StatCardProps {
  title: string;
  value: string | number;
  caption: string;
  icon: React.ReactNode;
  tone?: StatTone;
  badgeText?: string;
  onClick?: () => void;
}

const getToneColors = (tone: StatTone, isDark: boolean) => {
  switch (tone) {
    case 'gold':
      return {
        bg: isDark ? 'rgba(255, 193, 7, 0.16)' : '#FFF6D6',
        fg: isDark ? '#FFC107' : '#855C00',
        border: isDark ? 'rgba(255, 193, 7, 0.35)' : '#FFE082',
      };
    case 'green':
      return {
        bg: isDark ? 'rgba(52, 211, 153, 0.16)' : '#DFFFF3',
        fg: isDark ? '#34D399' : '#0F764D',
        border: isDark ? 'rgba(52, 211, 153, 0.35)' : '#9CE8C9',
      };
    case 'coral':
      return {
        bg: isDark ? 'rgba(251, 113, 133, 0.16)' : '#FFEDE9',
        fg: isDark ? '#FB7185' : '#B93A22',
        border: isDark ? 'rgba(251, 113, 133, 0.35)' : '#FBC3B5',
      };
    case 'purple':
      return {
        bg: isDark ? 'rgba(167, 139, 250, 0.16)' : '#F3EEFF',
        fg: isDark ? '#A78BFA' : '#6B3FD1',
        border: isDark ? 'rgba(167, 139, 250, 0.35)' : '#D7C7FA',
      };
    case 'cyan':
      return {
        bg: isDark ? 'rgba(34, 211, 238, 0.16)' : '#E6FAFD',
        fg: isDark ? '#22D3EE' : '#066C7F',
        border: isDark ? 'rgba(34, 211, 238, 0.35)' : '#A5E8F3',
      };
    case 'slate':
      return {
        bg: isDark ? 'rgba(148, 163, 184, 0.14)' : '#F1F5F9',
        fg: isDark ? '#CBD5E1' : '#334155',
        border: isDark ? 'rgba(148, 163, 184, 0.3)' : '#CBD5E1',
      };
    case 'blue':
    default:
      return {
        bg: isDark ? 'rgba(96, 165, 250, 0.16)' : '#E5F3FB',
        fg: isDark ? '#60A5FA' : '#00679F',
        border: isDark ? 'rgba(96, 165, 250, 0.35)' : '#B8E0F7',
      };
  }
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  caption,
  icon,
  tone = 'blue',
  badgeText,
  onClick,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const colors = getToneColors(tone, isDark);

  return (
    <Card
      onClick={onClick}
      sx={{
        p: { xs: 2, sm: 2.5 },
        cursor: onClick ? 'pointer' : 'default',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 1.75,
        '&:hover': onClick
          ? {
              transform: 'translateY(-2px)',
              boxShadow: isDark
                ? '0 10px 26px rgba(0, 0, 0, 0.42)'
                : '0 8px 24px rgba(37, 83, 185, 0.12)',
              borderColor: isDark ? 'rgba(255, 193, 7, 0.25)' : undefined,
            }
          : undefined,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Avatar
          sx={{
            width: 44,
            height: 44,
            bgcolor: colors.bg,
            color: colors.fg,
            borderRadius: '13px',
          }}
        >
          {icon}
        </Avatar>
        {badgeText && (
          <Box
            component="span"
            sx={{
              px: 1.1,
              py: 0.25,
              borderRadius: '999px',
              fontSize: '0.7rem',
              fontWeight: 700,
              bgcolor: colors.bg,
              color: colors.fg,
              border: `1px solid ${colors.border}`,
              whiteSpace: 'nowrap',
            }}
          >
            {badgeText}
          </Box>
        )}
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <Typography
          sx={{
            fontSize: { xs: '1.35rem', sm: '1.6rem' },
            fontWeight: 700,
            lineHeight: 1.2,
            letterSpacing: '-0.02em',
            color: 'text.primary',
          }}
        >
          {value}
        </Typography>
        <Typography
          sx={{
            fontSize: '0.825rem',
            fontWeight: 600,
            color: 'text.primary',
            mt: 0.5,
          }}
        >
          {title}
        </Typography>
        <Typography
          sx={{
            fontSize: '0.74rem',
            color: 'text.secondary',
            mt: 0.15,
            lineHeight: 1.35,
          }}
        >
          {caption}
        </Typography>
      </Box>
    </Card>
  );
};
