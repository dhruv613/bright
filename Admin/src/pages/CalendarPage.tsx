import React, { useMemo, useState } from 'react';
import { Box, Button, Chip, IconButton, Typography, useTheme } from '@mui/material';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { useBookings, useSettings, useWorkers } from '@/hooks/useAdminData';
import type { Booking } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';
import { BookingDetailDrawer } from '@/components/bookings/BookingDetailDrawer';
import { AssignWorkerDialog } from '@/components/bookings/AssignWorkerDialog';
import { RescheduleDialog } from '@/components/bookings/RescheduleDialog';
import { CancelBookingDialog } from '@/components/bookings/CancelBookingDialog';
import { ConfirmPaymentDialog } from '@/components/bookings/ConfirmPaymentDialog';
import { BookingStatusChip } from '@/components/common/StatusChip';
import { formatIstDate, formatSlotTime, getTodayIst, shiftDateStr } from '@/utils/format';
import { BRAND } from '@/theme/palette';

const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
const START_MIN = 480;
const TOTAL_MIN = 600; // 08:00 to 18:00

export const CalendarPage: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { data: bookings = [] } = useBookings();
  const { data: workers = [] } = useWorkers();
  const { data: settings } = useSettings();

  const todayIst = getTodayIst();
  const [date, setDate] = useState(todayIst);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [assignState, setAssignState] = useState<{ booking: Booking; isReassign: boolean } | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<Booking | null>(null);

  const buffer = settings?.travelBufferMinutes ?? 20;

  const dayBookings = useMemo(
    () => bookings.filter((b) => b.bookingDate === date && b.status !== 'CANCELLED'),
    [bookings, date],
  );

  const unassigned = dayBookings.filter((b) => b.status === 'REQUESTED');
  const selectedBooking = bookings.find((b) => b.id === selectedBookingId) ?? null;

  return (
    <Box>
      <PageHeader
        title="Booking Calendar"
        subtitle="Daily worker timeline (08:00 AM – 06:00 PM IST) including 20-minute travel buffers"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Booking Calendar' }]}
        action={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <IconButton size="small" onClick={() => setDate(shiftDateStr(date, -1))} aria-label="Previous day">
              <IconChevronLeft size={18} />
            </IconButton>
            <Button variant="outlined" size="small" onClick={() => setDate(todayIst)}>
              {date === todayIst ? `Today · ${formatIstDate(date)}` : formatIstDate(date, true)}
            </Button>
            <IconButton size="small" onClick={() => setDate(shiftDateStr(date, 1))} aria-label="Next day">
              <IconChevronRight size={18} />
            </IconButton>
          </Box>
        }
      />

      {/* Unassigned Strip */}
      {unassigned.length > 0 && (
        <AppCard
          title={`Unassigned Requests (${unassigned.length})`}
          subtitle="Click a card to inspect or send a 10-minute worker offer"
          sx={{ mb: 3 }}
        >
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
            {unassigned.map((b) => (
              <Box
                key={b.id}
                onClick={() => setSelectedBookingId(b.id)}
                sx={{
                  p: 1.5,
                  borderRadius: '12px',
                  border: `1.5px dashed ${isDark ? 'rgba(251,113,133,0.45)' : '#FBC3B5'}`,
                  bgcolor: isDark ? 'rgba(251,113,133,0.08)' : '#FFF6F4',
                  cursor: 'pointer',
                  minWidth: 210,
                }}
              >
                <Typography fontWeight={700} fontSize="0.83rem">
                  {b.id} · {formatSlotTime(b.slotMinutes)}
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  {b.customerName} · {b.serviceName} ({b.durationMinutes}m)
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {b.locality}
                </Typography>
              </Box>
            ))}
          </Box>
        </AppCard>
      )}

      {/* Horizontal Scrollable Worker Timeline */}
      <AppCard title={`Schedule Lanes · ${formatIstDate(date, true)}`} subtitle="Solid block = wash duration · Striped tail = 20m travel buffer">
        <Box sx={{ overflowX: 'auto', pb: 1 }}>
          <Box sx={{ minWidth: 880 }}>
            {/* Hour Header */}
            <Box sx={{ display: 'flex', pl: '170px', mb: 1.5 }}>
              {HOURS.slice(0, -1).map((h) => (
                <Box key={h} sx={{ flex: 1, fontSize: '0.72rem', fontWeight: 600, color: 'text.secondary' }}>
                  {formatSlotTime(h * 60)}
                </Box>
              ))}
            </Box>

            {/* Worker Rows */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
              {workers.map((worker) => {
                const onLeave = worker.leaves.find((l) => date >= l.startDate && date <= l.endDate);
                const jobs = dayBookings.filter(
                  (b) =>
                    b.assignedWorkerId === worker.id ||
                    (b.status === 'OFFERED' && b.activeOffer?.workerId === worker.id),
                );
                return (
                  <Box key={worker.id} sx={{ display: 'flex', alignItems: 'center' }}>
                    <Box sx={{ width: 170, pr: 2, flexShrink: 0 }}>
                      <Typography fontWeight={700} fontSize="0.85rem" noWrap>
                        {worker.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {formatSlotTime(worker.shiftStartMinutes)}–{formatSlotTime(worker.shiftEndMinutes)}
                      </Typography>
                      {onLeave && (
                        <Chip size="small" color="error" label="On Leave" sx={{ mt: 0.35, height: 18, fontSize: '0.65rem' }} />
                      )}
                    </Box>

                    <Box
                      sx={{
                        position: 'relative',
                        flex: 1,
                        height: 62,
                        borderRadius: '12px',
                        bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#F4F7FB',
                        border: `1px solid ${theme.palette.divider}`,
                        overflow: 'hidden',
                      }}
                    >
                      {/* Vertical hour lines */}
                      {HOURS.slice(1, -1).map((h) => (
                        <Box
                          key={h}
                          sx={{
                            position: 'absolute',
                            top: 0,
                            bottom: 0,
                            left: `${((h * 60 - START_MIN) / TOTAL_MIN) * 100}%`,
                            borderLeft: `1px dashed ${theme.palette.divider}`,
                          }}
                        />
                      ))}

                      {jobs.map((job) => {
                        const leftPct = Math.max(0, ((job.slotMinutes - START_MIN) / TOTAL_MIN) * 100);
                        const washWidthPct = (job.durationMinutes / TOTAL_MIN) * 100;
                        const bufferWidthPct = (buffer / TOTAL_MIN) * 100;
                        const bg =
                          job.status === 'OFFERED'
                            ? '#FFE082'
                            : job.status === 'COMPLETED'
                              ? isDark ? 'rgba(52,211,153,0.28)' : '#DFFFF3'
                              : job.status === 'IN_PROGRESS'
                                ? isDark ? 'rgba(34,211,238,0.28)' : '#CFFAFE'
                                : isDark ? 'rgba(96,165,250,0.28)' : '#E5F3FB';

                        return (
                          <Box
                            key={job.id}
                            onClick={() => setSelectedBookingId(job.id)}
                            sx={{
                              position: 'absolute',
                              top: 6,
                              bottom: 6,
                              left: `${leftPct}%`,
                              width: `${washWidthPct + bufferWidthPct}%`,
                              display: 'flex',
                              borderRadius: '9px',
                              overflow: 'hidden',
                              cursor: 'pointer',
                              border: `1px solid ${job.status === 'OFFERED' ? BRAND.goldDark : 'rgba(17,28,45,0.12)'}`,
                              transition: 'transform 140ms ease',
                              '&:hover': { transform: 'scale(1.02)', zIndex: 5 },
                            }}
                          >
                            <Box
                              sx={{
                                width: `${(washWidthPct / (washWidthPct + bufferWidthPct)) * 100}%`,
                                bgcolor: bg,
                                color: job.status === 'OFFERED' ? BRAND.black : 'text.primary',
                                px: 0.9,
                                py: 0.4,
                                overflow: 'hidden',
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'center',
                              }}
                            >
                              <Typography noWrap fontSize="0.7rem" fontWeight={700}>
                                {job.id} · {job.customerName}
                              </Typography>
                              <Typography noWrap fontSize="0.64rem" sx={{ opacity: 0.85 }}>
                                {job.locality} · {job.durationMinutes}m
                              </Typography>
                            </Box>
                            <Box
                              sx={{
                                flex: 1,
                                bgcolor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(17,28,45,0.08)',
                                backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 3px, rgba(0,0,0,0.07) 3px, rgba(0,0,0,0.07) 6px)',
                              }}
                              title={`${buffer}m travel buffer`}
                            />
                          </Box>
                        );
                      })}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Box>

        <Box sx={{ mt: 2.5, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {(['OFFERED', 'CONFIRMED', 'EN_ROUTE', 'IN_PROGRESS', 'COMPLETED'] as const).map((s) => (
            <BookingStatusChip key={s} status={s} />
          ))}
        </Box>
      </AppCard>

      <BookingDetailDrawer
        open={Boolean(selectedBooking)}
        booking={selectedBooking}
        workers={workers}
        onClose={() => setSelectedBookingId(null)}
        onAssign={(b, isReassign) => setAssignState({ booking: b, isReassign })}
        onReschedule={(b) => setRescheduleTarget(b)}
        onCancel={(b) => setCancelTarget(b)}
        onConfirmPayment={(b) => setPaymentTarget(b)}
      />
      <AssignWorkerDialog
        open={Boolean(assignState)}
        booking={assignState?.booking ?? null}
        isReassign={assignState?.isReassign}
        workers={workers}
        allBookings={bookings}
        bufferMinutes={buffer}
        onClose={() => setAssignState(null)}
      />
      <RescheduleDialog open={Boolean(rescheduleTarget)} booking={rescheduleTarget} onClose={() => setRescheduleTarget(null)} />
      <CancelBookingDialog open={Boolean(cancelTarget)} booking={cancelTarget} onClose={() => setCancelTarget(null)} />
      <ConfirmPaymentDialog open={Boolean(paymentTarget)} booking={paymentTarget} workers={workers} onClose={() => setPaymentTarget(null)} />
    </Box>
  );
};
