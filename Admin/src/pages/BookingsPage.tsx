import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  FormControl,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import { IconDownload, IconPlus, IconSearch } from '@tabler/icons-react';
import { useSearchParams } from 'react-router-dom';
import {
  useBookings,
  useServiceAreas,
  useSettings,
  useWashPackages,
  useWorkers,
} from '@/hooks/useAdminData';
import type { Booking, BookingStatus } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';
import { RecentBookingsTable } from '@/components/dashboard/RecentBookingsTable';
import { BookingDetailDrawer } from '@/components/bookings/BookingDetailDrawer';
import { AssignWorkerDialog } from '@/components/bookings/AssignWorkerDialog';
import { ManualBookingDialog } from '@/components/bookings/ManualBookingDialog';
import { RescheduleDialog } from '@/components/bookings/RescheduleDialog';
import { CancelBookingDialog } from '@/components/bookings/CancelBookingDialog';
import { ConfirmPaymentDialog } from '@/components/bookings/ConfirmPaymentDialog';
import { DEMO_TODAY_IST } from '@/utils/format';
import { exportToCsv } from '@/utils/csv';

export const BookingsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { data: bookings = [] } = useBookings();
  const { data: workers = [] } = useWorkers();
  const { data: packages = [] } = useWashPackages();
  const { data: areas = [] } = useServiceAreas();
  const { data: settings } = useSettings();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') ?? 'ALL');
  const [serviceFilter, setServiceFilter] = useState<string>('ALL');
  const [localityFilter, setLocalityFilter] = useState<string>('ALL');
  const [workerFilter, setWorkerFilter] = useState<string>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>(
    searchParams.get('date') === 'today' ? DEMO_TODAY_IST : '',
  );

  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(searchParams.get('focus'));
  const [assignState, setAssignState] = useState<{ booking: Booking; isReassign: boolean } | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<Booking | null>(null);

  useEffect(() => {
    const focus = searchParams.get('focus');
    if (focus) setSelectedBookingId(focus);
  }, [searchParams]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (dateFilter && b.bookingDate !== dateFilter) return false;
      if (statusFilter === 'active' && !['EN_ROUTE', 'IN_PROGRESS'].includes(b.status)) return false;
      if (statusFilter !== 'ALL' && statusFilter !== 'active' && b.status !== (statusFilter as BookingStatus)) return false;
      if (serviceFilter !== 'ALL' && b.serviceId !== serviceFilter) return false;
      if (localityFilter !== 'ALL' && b.locality !== localityFilter) return false;
      if (workerFilter !== 'ALL' && b.assignedWorkerId !== workerFilter && b.actualWorkerId !== workerFilter) return false;
      if (paymentFilter !== 'ALL' && b.paymentStatus !== paymentFilter) return false;
      if (q) {
        return (
          b.id.toLowerCase().includes(q) ||
          b.customerName.toLowerCase().includes(q) ||
          b.customerPhone.toLowerCase().includes(q) ||
          b.vehicleModel.toLowerCase().includes(q) ||
          b.locality.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [bookings, dateFilter, localityFilter, paymentFilter, search, serviceFilter, statusFilter, workerFilter]);

  const selectedBooking = bookings.find((b) => b.id === selectedBookingId) ?? null;

  const handleExport = () => {
    exportToCsv(
      `bright-bookings-${DEMO_TODAY_IST}.csv`,
      ['Booking ID', 'Date', 'Slot Mins', 'Service', 'Category', 'Locality', 'Status', 'Payment Status', 'Method', 'Amount INR'],
      filtered.map((b) => [
        b.id,
        b.bookingDate,
        b.slotMinutes,
        b.serviceName,
        b.vehicleCategory,
        b.locality,
        b.status,
        b.paymentStatus,
        b.paymentMethod ?? '',
        b.amountInr,
      ]),
    );
  };

  return (
    <Box>
      <PageHeader
        title="Bookings"
        subtitle="Manage doorstep wash bookings, lifecycle transitions, assignments, and manual enquiries"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Bookings' }]}
        action={
          <>
            <Button variant="outlined" startIcon={<IconDownload size={17} />} onClick={handleExport}>
              Export CSV
            </Button>
            <Button variant="contained" startIcon={<IconPlus size={17} />} onClick={() => setManualOpen(true)}>
              Manual Booking
            </Button>
          </>
        }
      />

      <AppCard sx={{ mb: 3 }}>
        <Box
          sx={{
            display: 'grid',
            gap: 1.75,
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, minmax(0, 1fr))',
              lg: 'repeat(4, minmax(0, 1fr))',
            },
          }}
        >
          <TextField
            size="small"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, name, phone, car..."
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <IconSearch size={16} />
                </InputAdornment>
              ),
            }}
          />
          <FormControl size="small">
            <InputLabel id="bookingspage-select-1">Status</InputLabel>
            <Select labelId="bookingspage-select-1" value={statusFilter} label="Status" onChange={(e) => setStatusFilter(e.target.value)}>
              <MenuItem value="ALL">All Statuses</MenuItem>
              <MenuItem value="active">Active (En Route / In Progress)</MenuItem>
              <MenuItem value="REQUESTED">Requested</MenuItem>
              <MenuItem value="OFFERED">Offered</MenuItem>
              <MenuItem value="CONFIRMED">Confirmed</MenuItem>
              <MenuItem value="EN_ROUTE">En Route</MenuItem>
              <MenuItem value="IN_PROGRESS">In Progress</MenuItem>
              <MenuItem value="COMPLETED">Completed</MenuItem>
              <MenuItem value="CANCELLED">Cancelled</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small">
            <InputLabel id="bookingspage-select-2">Service Package</InputLabel>
            <Select labelId="bookingspage-select-2" value={serviceFilter} label="Service Package" onChange={(e) => setServiceFilter(e.target.value)}>
              <MenuItem value="ALL">All Packages</MenuItem>
              {packages.map((p) => (
                <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small">
            <InputLabel id="bookingspage-select-3">Locality</InputLabel>
            <Select labelId="bookingspage-select-3" value={localityFilter} label="Locality" onChange={(e) => setLocalityFilter(e.target.value)}>
              <MenuItem value="ALL">All Localities</MenuItem>
              {areas.map((a) => (
                <MenuItem key={a.id} value={a.name}>{a.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small">
            <InputLabel id="bookingspage-select-4">Worker</InputLabel>
            <Select labelId="bookingspage-select-4" value={workerFilter} label="Worker" onChange={(e) => setWorkerFilter(e.target.value)}>
              <MenuItem value="ALL">All Workers</MenuItem>
              {workers.map((w) => (
                <MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small">
            <InputLabel id="bookingspage-select-5">Payment Status</InputLabel>
            <Select labelId="bookingspage-select-5" value={paymentFilter} label="Payment Status" onChange={(e) => setPaymentFilter(e.target.value)}>
              <MenuItem value="ALL">All Payments</MenuItem>
              <MenuItem value="PAID">Paid</MenuItem>
              <MenuItem value="PENDING_REVIEW">Pending Review</MenuItem>
              <MenuItem value="UNPAID">Unpaid</MenuItem>
            </Select>
          </FormControl>
          <TextField
            type="date"
            size="small"
            label="Filter Date (IST)"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            InputLabelProps={{ shrink: true }}
          />
          <Button
            variant="outlined"
            onClick={() => {
              setSearch('');
              setStatusFilter('ALL');
              setServiceFilter('ALL');
              setLocalityFilter('ALL');
              setWorkerFilter('ALL');
              setPaymentFilter('ALL');
              setDateFilter('');
            }}
          >
            Reset Filters ({filtered.length})
          </Button>
        </Box>
      </AppCard>

      {filtered.length === 0 ? (
        <AppCard>
          <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
            No bookings match the selected filters.
          </Typography>
        </AppCard>
      ) : (
        <RecentBookingsTable
          bookings={filtered}
          workers={workers}
          onOpenBooking={(b) => setSelectedBookingId(b.id)}
          onAssign={(b, isReassign) => setAssignState({ booking: b, isReassign })}
          onConfirmPayment={(b) => setPaymentTarget(b)}
        />
      )}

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
        bufferMinutes={settings?.travelBufferMinutes ?? 20}
        onClose={() => setAssignState(null)}
      />
      <ManualBookingDialog open={manualOpen} packages={packages} areas={areas} onClose={() => setManualOpen(false)} />
      <RescheduleDialog open={Boolean(rescheduleTarget)} booking={rescheduleTarget} onClose={() => setRescheduleTarget(null)} />
      <CancelBookingDialog open={Boolean(cancelTarget)} booking={cancelTarget} onClose={() => setCancelTarget(null)} />
      <ConfirmPaymentDialog open={Boolean(paymentTarget)} booking={paymentTarget} workers={workers} onClose={() => setPaymentTarget(null)} />
    </Box>
  );
};
