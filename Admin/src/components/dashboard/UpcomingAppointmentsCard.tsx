import React from 'react';
import { Box, Typography, useTheme } from '@mui/material';
import { IconMapPin } from '@tabler/icons-react';
import type { Booking, Worker } from '@/types';
import { AppCard } from '@/components/common/AppCard';
import { BookingStatusChip } from '@/components/common/StatusChip';
import { formatIstDate, formatSlotTime, getTodayIst } from '@/utils/format';
import { BRAND } from '@/theme/palette';

interface UpcomingAppointmentsCardProps {
  bookings: Booking[];
  workers: Worker[];
  onOpenBooking: (b: Booking) => void;
}

export const UpcomingAppointmentsCard: React.FC<UpcomingAppointmentsCardProps> = ({
  bookings,
  workers,
  onOpenBooking,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const todayIst = getTodayIst();

  const upcoming = bookings
    .filter(
      (b) =>
        b.bookingDate >= todayIst &&
        ['REQUESTED', 'OFFERED', 'CONFIRMED', 'EN_ROUTE'].includes(b.status),
    )
    .sort((a, b) => a.bookingDate.localeCompare(b.bookingDate) || a.slotMinutes - b.slotMinutes)
    .slice(0, 5);

  const getWorkerName = (b: Booking) => {
    if (b.status === 'OFFERED' && b.activeOffer) {
      return `Offer: ${workers.find((w) => w.id === b.activeOffer?.workerId)?.name ?? 'Worker'}`;
    }
    if (b.assignedWorkerId) {
      return workers.find((w) => w.id === b.assignedWorkerId)?.name ?? 'Assigned';
    }
    return 'Unassigned';
  };

  return (
    <AppCard title="Upcoming Appointments" subtitle="Next scheduled doorstep visits (IST)">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.35 }}>
        {upcoming.map((b) => (
          <Box
            key={b.id}
            onClick={() => onOpenBooking(b)}
            sx={{
              p: 1.35,
              borderRadius: '12px',
              border: `1px solid ${theme.palette.divider}`,
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              cursor: 'pointer',
              '&:hover': { bgcolor: 'action.hover', borderColor: BRAND.gold },
            }}
          >
            <Box
              sx={{
                minWidth: 74,
                py: 0.75,
                px: 1,
                borderRadius: '10px',
                bgcolor: isDark ? 'rgba(255,193,7,0.12)' : '#FFF6D6',
                color: isDark ? BRAND.gold : BRAND.black,
                textAlign: 'center',
                flexShrink: 0,
              }}
            >
              <Typography fontSize="0.74rem" fontWeight={800} lineHeight={1.2}>
                {formatSlotTime(b.slotMinutes)}
              </Typography>
              <Typography fontSize="0.64rem" fontWeight={600} sx={{ opacity: 0.8 }}>
                {b.bookingDate === todayIst ? 'Today' : formatIstDate(b.bookingDate)}
              </Typography>
            </Box>

            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap fontSize="0.84rem" fontWeight={700}>
                {b.customerName} · {b.vehicleModel}
              </Typography>
              <Typography noWrap variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.35 }}>
                <IconMapPin size={12} /> {b.locality} · {getWorkerName(b)}
              </Typography>
            </Box>

            <Box sx={{ display: { xs: 'none', sm: 'block' }, flexShrink: 0 }}>
              <BookingStatusChip status={b.status} />
            </Box>
          </Box>
        ))}
        {upcoming.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
            No upcoming visits scheduled.
          </Typography>
        )}
      </Box>
    </AppCard>
  );
};
