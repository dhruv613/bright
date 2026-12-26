import React, { useMemo, useState } from 'react';
import { Box, Button, Typography, useTheme } from '@mui/material';
import {
  IconCalendarEvent,
  IconCar,
  IconCheck,
  IconClockHour4,
  IconPlus,
  IconReceiptRupee,
  IconUserCheck,
  IconUsers,
  IconWallet,
} from '@tabler/icons-react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  useBookings,
  useCustomers,
  useServiceAreas,
  useSettings,
  useWashPackages,
  useWorkers,
} from '@/hooks/useAdminData';
import type { Booking } from '@/types';
import { StatCard } from '@/components/common/StatCard';
import { DashboardSkeleton } from '@/components/common/Skeletons';
import { ErrorState } from '@/components/common/EmptyState';
import { AttentionQueueCard } from '@/components/dashboard/AttentionQueueCard';
import { RevenueOverviewChart } from '@/components/dashboard/RevenueOverviewChart';
import { CashVsUpiChart } from '@/components/dashboard/CashVsUpiChart';
import { BookingStatusDonut } from '@/components/dashboard/BookingStatusDonut';
import { WorkerAvailabilityCard } from '@/components/dashboard/WorkerAvailabilityCard';
import { UpcomingAppointmentsCard } from '@/components/dashboard/UpcomingAppointmentsCard';
import { MostBookedServicesCard } from '@/components/dashboard/MostBookedServicesCard';
import { ActivityTimelineCard } from '@/components/dashboard/ActivityTimelineCard';
import { RecentBookingsTable } from '@/components/dashboard/RecentBookingsTable';
import { BookingDetailDrawer } from '@/components/bookings/BookingDetailDrawer';
import { AssignWorkerDialog } from '@/components/bookings/AssignWorkerDialog';
import { ManualBookingDialog } from '@/components/bookings/ManualBookingDialog';
import { RescheduleDialog } from '@/components/bookings/RescheduleDialog';
import { CancelBookingDialog } from '@/components/bookings/CancelBookingDialog';
import { ConfirmPaymentDialog } from '@/components/bookings/ConfirmPaymentDialog';
import { formatInr, formatIstDate, getTodayIst, greetingForNow } from '@/utils/format';
import { BRAND } from '@/theme/palette';

export const DashboardPage: React.FC = () => {
  const isDark = useTheme().palette.mode === 'dark';
  const navigate = useNavigate();

  const bookingsQuery = useBookings();
  const workersQuery = useWorkers();
  const packagesQuery = useWashPackages();
  const areasQuery = useServiceAreas();
  const customersQuery = useCustomers();
  const settingsQuery = useSettings();

  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [assignState, setAssignState] = useState<{ booking: Booking; isReassign: boolean } | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<Booking | null>(null);

  const bookings = bookingsQuery.data ?? [];
  const workers = workersQuery.data ?? [];
  const packages = packagesQuery.data ?? [];
  const areas = areasQuery.data ?? [];
  const customers = customersQuery.data ?? [];
  const bufferMinutes = settingsQuery.data?.travelBufferMinutes ?? 20;

  const selectedBooking = useMemo(
    () => bookings.find((b) => b.id === selectedBookingId) ?? null,
    [bookings, selectedBookingId],
  );

  const todayIst = getTodayIst();

  const kpis = useMemo(() => {
    const todays = bookings.filter((b) => b.bookingDate === todayIst);
    const pendingAssignments = bookings.filter(
      (b) => b.status === 'REQUESTED' || b.status === 'OFFERED',
    ).length;
    const activeWashes = todays.filter(
      (b) => b.status === 'EN_ROUTE' || b.status === 'IN_PROGRESS',
    ).length;
    // Count by completion date, as the reports do: a wash can finish on a different day than booked.
    const completedWashes = bookings.filter(
      (b) => b.status === 'COMPLETED' && (b.completedDateIst ?? b.bookingDate) === todayIst,
    ).length;
    const todaysCollections = bookings
      .filter((b) => b.paymentStatus === 'PAID' && b.paidDateIst === todayIst)
      .reduce((s, b) => s + b.amountInr, 0);
    const outstandingPayments = bookings
      .filter((b) => b.status === 'COMPLETED' && b.paymentStatus !== 'PAID')
      .reduce((s, b) => s + b.amountInr, 0);
    const availableWorkers = workers.filter(
      (w) =>
        w.active &&
        !w.leaves.some((l) => todayIst >= l.startDate && todayIst <= l.endDate),
    ).length;

    return {
      todaysBookings: todays.length,
      pendingAssignments,
      activeWashes,
      completedWashes,
      todaysCollections,
      outstandingPayments,
      availableWorkers,
      totalWorkers: workers.filter((w) => w.active).length,
      totalCustomers: customers.length,
    };
  }, [bookings, workers, customers.length, todayIst]);

  if (bookingsQuery.isLoading || workersQuery.isLoading) {
    return <DashboardSkeleton />;
  }

  if (bookingsQuery.isError) {
    return <ErrorState onRetry={() => void bookingsQuery.refetch()} />;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Welcome / Action Bar */}
        <Box
          sx={{
            p: { xs: 2.25, sm: 3 },
            borderRadius: '18px',
            bgcolor: 'background.paper',
            border: isDark ? '1px solid rgba(255,255,255,0.06)' : 'none',
            boxShadow: isDark
              ? '0 4px 18px rgba(0, 0, 0, 0.32)'
              : '0 2px 10px rgba(37, 83, 185, 0.07)',
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            alignItems: { xs: 'flex-start', md: 'center' },
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography variant="h4" sx={{ fontSize: { xs: '1.25rem', sm: '1.45rem' } }}>
                {greetingForNow()}, Operations Desk
              </Typography>
              <Box
                component="span"
                sx={{
                  px: 1.1,
                  py: 0.25,
                  borderRadius: '999px',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  bgcolor: isDark ? 'rgba(255,193,7,0.16)' : '#FFF6D6',
                  color: isDark ? BRAND.gold : '#855C00',
                }}
              >
                Mehsana Live Ops
              </Box>
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4 }}>
              BRIGHT Door Step Car Wash · Group offer, first accept wins · Currency: INR (₹) · Timezone: Asia/Kolkata
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap', width: { xs: '100%', sm: 'auto' } }}>
            <Button
              variant="outlined"
              startIcon={<IconUserCheck size={17} />}
              onClick={() => navigate('/assignments')}
              sx={{ flex: { xs: 1, sm: 'unset' }, whiteSpace: 'nowrap', px: { xs: 1.5, sm: 2 } }}
            >
              Dispatch Queue
            </Button>
            <Button
              variant="contained"
              startIcon={<IconPlus size={17} />}
              onClick={() => setManualOpen(true)}
              sx={{ flex: { xs: 1, sm: 'unset' }, whiteSpace: 'nowrap', px: { xs: 1.5, sm: 2 } }}
            >
              Manual Booking
            </Button>
          </Box>
        </Box>

        {/* 8 KPI Statistics Cards */}
        <Box
          sx={{
            display: 'grid',
            gap: { xs: 1.75, sm: 2.5, lg: 3 },
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              md: 'repeat(4, minmax(0, 1fr))',
            },
          }}
        >
          <StatCard
            title="Today's Bookings"
            value={kpis.todaysBookings}
            caption={`Scheduled for ${formatIstDate(todayIst)}`}
            tone="blue"
            icon={<IconCalendarEvent size={22} />}
            onClick={() => navigate('/bookings?date=today')}
          />
          <StatCard
            title="Pending Assignments"
            value={kpis.pendingAssignments}
            caption="Requested & active offers"
            tone="coral"
            badgeText={kpis.pendingAssignments > 0 ? 'Action' : 'Clear'}
            icon={<IconClockHour4 size={22} />}
            onClick={() => navigate('/assignments')}
          />
          <StatCard
            title="Active Washes"
            value={kpis.activeWashes}
            caption="En Route & In Progress"
            tone="cyan"
            icon={<IconCar size={22} />}
            onClick={() => navigate('/bookings?status=active')}
          />
          <StatCard
            title="Completed Washes"
            value={kpis.completedWashes}
            caption="Finished today (IST)"
            tone="green"
            icon={<IconCheck size={22} />}
            onClick={() => navigate('/bookings?status=COMPLETED')}
          />
          <StatCard
            title="Today's Collections"
            value={formatInr(kpis.todaysCollections)}
            caption="Confirmed Cash + UPI"
            tone="gold"
            badgeText="INR"
            icon={<IconReceiptRupee size={22} />}
            onClick={() => navigate('/payments')}
          />
          <StatCard
            title="Outstanding Payments"
            value={formatInr(kpis.outstandingPayments)}
            caption="Completed, awaiting receipt"
            tone="purple"
            icon={<IconWallet size={22} />}
            onClick={() => navigate('/payments?filter=unpaid')}
          />
          <StatCard
            title="Available Workers"
            value={`${kpis.availableWorkers}/${kpis.totalWorkers}`}
            caption="Active & not on leave"
            tone="green"
            icon={<IconUserCheck size={22} />}
            onClick={() => navigate('/workers')}
          />
          <StatCard
            title="Total Customers"
            value={kpis.totalCustomers}
            caption="Active customer profiles"
            tone="slate"
            icon={<IconUsers size={22} />}
            onClick={() => navigate('/customers')}
          />
        </Box>

        {/* Immediate Attention Queue (ABOVE Charts) */}
        <AttentionQueueCard
          bookings={bookings}
          workers={workers}
          onOpenBooking={(b) => setSelectedBookingId(b.id)}
          onAssign={(b) => setAssignState({ booking: b, isReassign: false })}
          onConfirmPayment={(b) => setPaymentTarget(b)}
        />

        {/* Analytics Row 1: Revenue Overview (7) + Cash vs UPI (5) */}
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 7fr) minmax(0, 5fr)' },
          }}
        >
          <RevenueOverviewChart bookings={bookings} />
          <CashVsUpiChart bookings={bookings} />
        </Box>

        {/* Analytics Row 2: Booking Status Donut + Worker Availability + Upcoming Appointments */}
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            // Three columns only fit names and shift times on wide screens.
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' },
          }}
        >
          <BookingStatusDonut bookings={bookings} />
          <WorkerAvailabilityCard workers={workers} bookings={bookings} />
          <UpcomingAppointmentsCard
            bookings={bookings}
            workers={workers}
            onOpenBooking={(b) => setSelectedBookingId(b.id)}
          />
        </Box>

        {/* Analytics Row 3: Most Booked Services (5) + Activity Timeline (7) */}
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 5fr) minmax(0, 7fr)' },
          }}
        >
          <MostBookedServicesCard bookings={bookings} packages={packages} />
          <ActivityTimelineCard
            bookings={bookings}
            onOpenBooking={(b) => setSelectedBookingId(b.id)}
          />
        </Box>

        {/* Recent Bookings Table */}
        <RecentBookingsTable
          bookings={bookings}
          workers={workers}
          onOpenBooking={(b) => setSelectedBookingId(b.id)}
          onAssign={(b, isReassign) => setAssignState({ booking: b, isReassign })}
          onConfirmPayment={(b) => setPaymentTarget(b)}
          onViewAll={() => navigate('/bookings')}
        />
      </Box>

      {/* Modals & Drawer */}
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
        bufferMinutes={bufferMinutes}
        onClose={() => setAssignState(null)}
      />

      <ManualBookingDialog
        open={manualOpen}
        packages={packages}
        areas={areas}
        onClose={() => setManualOpen(false)}
      />

      <RescheduleDialog
        open={Boolean(rescheduleTarget)}
        booking={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
      />

      <CancelBookingDialog
        open={Boolean(cancelTarget)}
        booking={cancelTarget}
        onClose={() => setCancelTarget(null)}
      />

      <ConfirmPaymentDialog
        open={Boolean(paymentTarget)}
        booking={paymentTarget}
        workers={workers}
        onClose={() => setPaymentTarget(null)}
      />
    </motion.div>
  );
};
