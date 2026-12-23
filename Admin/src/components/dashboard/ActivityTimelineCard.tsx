import React, { useMemo } from 'react';
import { Box, Typography, useTheme } from '@mui/material';
import type { Booking } from '@/types';
import { AppCard } from '@/components/common/AppCard';
import { formatIstDateTime } from '@/utils/format';
import { BRAND } from '@/theme/palette';

interface ActivityTimelineCardProps {
  bookings: Booking[];
  onOpenBooking: (b: Booking) => void;
}

export const ActivityTimelineCard: React.FC<ActivityTimelineCardProps> = ({
  bookings,
  onOpenBooking,
}) => {
  const theme = useTheme();

  const timeline = useMemo(() => {
    const items = bookings.flatMap((b) =>
      b.events.map((ev) => ({
        ...ev,
        booking: b,
      })),
    );
    return items
      .sort((a, b) => b.timestampIso.localeCompare(a.timestampIso))
      .slice(0, 7);
  }, [bookings]);

  return (
    <AppCard title="Recent Activity" subtitle="Latest dispatch, wash, and payment audit events">
      <Box sx={{ display: 'flex', flexDirection: 'column' }}>
        {timeline.map((item, idx) => {
          const dotColor =
            item.tone === 'success'
              ? '#0F764D'
              : item.tone === 'error'
                ? '#B93A22'
                : item.tone === 'warning'
                  ? '#E5A000'
                  : item.tone === 'gold'
                    ? BRAND.gold
                    : item.tone === 'info'
                      ? '#00679F'
                      : '#94A3B8';

          return (
            <Box
              key={`${item.booking.id}_${item.id}`}
              onClick={() => onOpenBooking(item.booking)}
              sx={{
                display: 'flex',
                gap: 1.75,
                cursor: 'pointer',
                borderRadius: '10px',
                px: 1,
                py: 0.75,
                mx: -1,
                '&:hover': { bgcolor: 'action.hover' },
              }}
            >
              <Box sx={{ minWidth: 96, flexShrink: 0, textAlign: 'right', pt: 0.1 }}>
                <Typography sx={{ fontSize: '0.7rem', color: 'text.secondary', fontWeight: 500 }}>
                  {formatIstDateTime(item.timestampIso)}
                </Typography>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', pt: 0.55 }}>
                <Box
                  sx={{
                    width: 11,
                    height: 11,
                    borderRadius: '50%',
                    border: `2.5px solid ${dotColor}`,
                    bgcolor: 'background.paper',
                    flexShrink: 0,
                  }}
                />
                {idx < timeline.length - 1 && (
                  <Box sx={{ width: 1.5, flex: 1, minHeight: 22, bgcolor: theme.palette.divider, mt: 0.5 }} />
                )}
              </Box>

              <Box sx={{ minWidth: 0, flex: 1, pb: 0.75 }}>
                <Typography fontSize="0.83rem" fontWeight={600} sx={{ color: 'text.primary' }}>
                  {item.action}{' '}
                  <Box component="span" sx={{ color: 'text.secondary', fontWeight: 500 }}>
                    · {item.booking.id}
                  </Box>
                </Typography>
                <Typography noWrap fontSize="0.74rem" color="text.secondary">
                  {item.detail ? `${item.detail} · ` : ''}
                  {item.actor}
                </Typography>
              </Box>
            </Box>
          );
        })}
      </Box>
    </AppCard>
  );
};
