import React from 'react';
import { Avatar, Box, Chip, Typography, useTheme } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import type { Booking, Worker } from '@/types';
import { AppCard } from '@/components/common/AppCard';
import { getWorkerLiveStatus } from '@/utils/eligibility';
import { formatSlotTime, getTodayIst } from '@/utils/format';
import { BRAND } from '@/theme/palette';

interface WorkerAvailabilityCardProps {
  workers: Worker[];
  bookings: Booking[];
}

export const WorkerAvailabilityCard: React.FC<WorkerAvailabilityCardProps> = ({
  workers,
  bookings,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const navigate = useNavigate();

  return (
    <AppCard
      title="Worker Availability"
      subtitle="Live shift & wash status in Mehsana"
      action={
        <Typography
          onClick={() => navigate('/workers')}
          sx={{ fontSize: '0.78rem', fontWeight: 600, color: isDark ? BRAND.gold : '#855C00', cursor: 'pointer' }}
        >
          Manage
        </Typography>
      }
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {workers.map((worker) => {
          const todayIst = getTodayIst();
          const live = getWorkerLiveStatus(worker, bookings, todayIst);
          const todayDone = bookings.filter(
            (b) =>
              b.bookingDate === todayIst &&
              b.status === 'COMPLETED' &&
              (b.actualWorkerId ?? b.assignedWorkerId) === worker.id,
          ).length;

          const chipBg =
            live.color === 'success'
              ? isDark ? 'rgba(52,211,153,0.16)' : '#DFFFF3'
              : live.color === 'info'
                ? isDark ? 'rgba(96,165,250,0.16)' : '#E5F3FB'
                : live.color === 'warning'
                  ? isDark ? 'rgba(255,193,7,0.16)' : '#FFF6D6'
                  : live.color === 'error'
                    ? isDark ? 'rgba(251,113,133,0.16)' : '#FFEDE9'
                    : isDark ? 'rgba(148,163,184,0.14)' : '#F1F5F9';

          const chipFg =
            live.color === 'success'
              ? isDark ? '#6EE7B7' : '#0F764D'
              : live.color === 'info'
                ? isDark ? '#93C5FD' : '#00679F'
                : live.color === 'warning'
                  ? isDark ? BRAND.gold : '#855C00'
                  : live.color === 'error'
                    ? isDark ? '#FDA4AF' : '#B93A22'
                    : '#64748B';

          return (
            <Box
              key={worker.id}
              onClick={() => navigate('/workers')}
              sx={{
                p: 1.35,
                borderRadius: '12px',
                border: `1px solid ${theme.palette.divider}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.25,
                cursor: 'pointer',
                '&:hover': { bgcolor: 'action.hover' },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                <Avatar
                  sx={{
                    width: 40,
                    height: 40,
                    bgcolor: worker.avatarColor,
                    color: worker.avatarColor === BRAND.gold ? BRAND.black : '#FFFFFF',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {worker.avatarInitials}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap fontWeight={700} fontSize="0.86rem">
                    {worker.name}
                  </Typography>
                  <Typography noWrap variant="caption" color="text.secondary">
                    {formatSlotTime(worker.shiftStartMinutes)}–{formatSlotTime(worker.shiftEndMinutes)} · {todayDone} done today
                  </Typography>
                </Box>
              </Box>
              <Chip
                size="small"
                label={live.label}
                sx={{
                  bgcolor: chipBg,
                  color: chipFg,
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  height: 24,
                  flexShrink: 0,
                }}
              />
            </Box>
          );
        })}
      </Box>
    </AppCard>
  );
};
