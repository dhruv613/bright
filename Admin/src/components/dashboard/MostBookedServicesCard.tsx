import React, { useMemo } from 'react';
import { Box, Chip, LinearProgress, Typography, useTheme } from '@mui/material';
import type { Booking, WashPackage } from '@/types';
import { AppCard } from '@/components/common/AppCard';
import { formatInr } from '@/utils/format';
import { BRAND } from '@/theme/palette';

interface MostBookedServicesCardProps {
  bookings: Booking[];
  packages: WashPackage[];
}

export const MostBookedServicesCard: React.FC<MostBookedServicesCardProps> = ({
  bookings,
  packages,
}) => {
  const isDark = useTheme().palette.mode === 'dark';

  const serviceStats = useMemo(() => {
    const valid = bookings.filter((b) => b.status !== 'CANCELLED');
    const total = Math.max(1, valid.length);
    const palette = [BRAND.gold, '#00679F', '#0F764D', '#7C3AED'];

    return packages
      .map((pkg, idx) => {
        const matches = valid.filter((b) => b.serviceId === pkg.id);
        const completedVal = matches
          .filter((b) => b.status === 'COMPLETED')
          .reduce((s, b) => s + b.amountInr, 0);
        return {
          ...pkg,
          count: matches.length,
          pct: Math.round((matches.length / total) * 100),
          completedVal,
          color: palette[idx % palette.length],
        };
      })
      .sort((a, b) => b.count - a.count);
  }, [bookings, packages]);

  const topLocalities = useMemo(() => {
    const map = new Map<string, number>();
    bookings
      .filter((b) => b.status !== 'CANCELLED')
      .forEach((b) => map.set(b.locality, (map.get(b.locality) ?? 0) + 1));
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [bookings]);

  return (
    <AppCard
      title="Most Booked Services"
      subtitle="Package demand & top Mehsana demo localities"
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.25 }}>
        {serviceStats.map((svc) => (
          <Box key={svc.id}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 0.75 }}>
              <Box>
                <Typography fontSize="0.88rem" fontWeight={700}>
                  {svc.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {svc.count} bookings · Completed value {formatInr(svc.completedVal)}
                </Typography>
              </Box>
              <Typography fontSize="0.86rem" fontWeight={700}>
                {svc.pct}%
              </Typography>
            </Box>
            <LinearProgress
              aria-label={`${svc.name} share of bookings`}
              variant="determinate"
              value={svc.pct}
              sx={{
                height: 8,
                borderRadius: 999,
                bgcolor: isDark ? 'rgba(255,255,255,0.08)' : '#EEF2F7',
                '& .MuiLinearProgress-bar': {
                  borderRadius: 999,
                  bgcolor: svc.color,
                },
              }}
            />
          </Box>
        ))}

        <Box sx={{ pt: 1 }}>
          <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, color: 'text.secondary', mb: 1 }}>
            TOP MEHSANA LOCALITIES (DEMO)
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.85 }}>
            {topLocalities.map(([area, count]) => (
              <Chip
                key={area}
                size="small"
                label={`${area} · ${count}`}
                sx={{
                  bgcolor: isDark ? 'rgba(255,255,255,0.05)' : '#F4F7FB',
                  color: 'text.primary',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                }}
              />
            ))}
          </Box>
        </Box>
      </Box>
    </AppCard>
  );
};
