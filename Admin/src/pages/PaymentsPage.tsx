import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import {
  IconCash,
  IconDownload,
  IconLock,
  IconQrcode,
  IconReceiptRupee,
  IconWallet,
} from '@tabler/icons-react';
import { useSearchParams } from 'react-router-dom';
import { useBookings, useWorkers } from '@/hooks/useAdminData';
import type { Booking } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';
import { StatCard } from '@/components/common/StatCard';
import { BookingStatusChip, PaymentStatusChip } from '@/components/common/StatusChip';
import { ConfirmPaymentDialog } from '@/components/bookings/ConfirmPaymentDialog';
import { DEMO_TODAY_IST, formatInr, formatIstDate } from '@/utils/format';
import { exportToCsv } from '@/utils/csv';

export const PaymentsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { data: bookings = [] } = useBookings();
  const { data: workers = [] } = useWorkers();

  const [statusFilter, setStatusFilter] = useState<string>(
    searchParams.get('filter') === 'unpaid' ? 'UNPAID' : 'ALL',
  );
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [paymentTarget, setPaymentTarget] = useState<Booking | null>(null);

  const stats = useMemo(() => {
    const completed = bookings.filter((b) => b.status === 'COMPLETED');
    const paid = bookings.filter((b) => b.paymentStatus === 'PAID');
    const cash = paid.filter((b) => b.paymentMethod === 'CASH').reduce((s, b) => s + b.amountInr, 0);
    const upi = paid.filter((b) => b.paymentMethod === 'UPI').reduce((s, b) => s + b.amountInr, 0);
    const pendingReview = completed
      .filter((b) => b.paymentStatus === 'PENDING_REVIEW')
      .reduce((s, b) => s + b.amountInr, 0);
    const outstanding = completed
      .filter((b) => b.paymentStatus !== 'PAID')
      .reduce((s, b) => s + b.amountInr, 0);

    return {
      completedServiceValue: completed.reduce((s, b) => s + b.amountInr, 0),
      cash,
      upi,
      totalCollected: cash + upi,
      pendingReview,
      outstanding,
    };
  }, [bookings]);

  const rows = useMemo(
    () =>
      bookings
        .filter((b) => b.status === 'COMPLETED' || b.paymentStatus !== 'UNPAID')
        .filter((b) => {
          if (statusFilter === 'UNPAID' && b.paymentStatus === 'PAID') return false;
          if (statusFilter !== 'ALL' && statusFilter !== 'UNPAID' && b.paymentStatus !== statusFilter) return false;
          if (methodFilter !== 'ALL' && b.paymentMethod !== methodFilter) return false;
          return true;
        })
        .sort((a, b) => (b.completedDateIst ?? b.bookingDate).localeCompare(a.completedDateIst ?? a.bookingDate)),
    [bookings, methodFilter, statusFilter],
  );

  const getWorkerName = (id?: string | null) =>
    workers.find((w) => w.id === id)?.name ?? (id ? 'Worker' : 'Admin Desk');

  const handleExport = () => {
    exportToCsv(
      `bright-payments-${DEMO_TODAY_IST}.csv`,
      ['Booking ID', 'Completed Date', 'Paid Date', 'Service', 'Status', 'Payment Status', 'Method', 'Collector', 'Amount INR'],
      rows.map((b) => [
        b.id,
        b.completedDateIst ?? b.bookingDate,
        b.paidDateIst ?? '',
        b.serviceName,
        b.status,
        b.paymentStatus,
        b.paymentMethod ?? '',
        b.paymentStatus === 'PAID' ? getWorkerName(b.collectorWorkerId) : '',
        b.amountInr,
      ]),
    );
  };

  return (
    <Box>
      <PageHeader
        title="Payments"
        subtitle="Cash & UPI confirmation ledger — completed service value kept separate from confirmed collections"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Payments' }]}
        action={
          <Button variant="outlined" startIcon={<IconDownload size={17} />} onClick={handleExport}>
            Export CSV
          </Button>
        }
      />

      <Alert severity="info" sx={{ mb: 3, borderRadius: '14px' }}>
        Only <strong>Admin-confirmed</strong> Cash or UPI receipts count toward collections.
        Duplicate confirmation on already-paid jobs is strictly blocked.
      </Alert>

      <Box
        sx={{
          display: 'grid',
          gap: 2.5,
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
          mb: 3,
        }}
      >
        <StatCard
          title="Completed Service Value"
          value={formatInr(stats.completedServiceValue)}
          caption="Sum by completion date"
          tone="blue"
          icon={<IconReceiptRupee size={22} />}
        />
        <StatCard
          title="Confirmed Collections"
          value={formatInr(stats.totalCollected)}
          caption={`UPI ${formatInr(stats.upi)} · Cash ${formatInr(stats.cash)}`}
          tone="green"
          icon={<IconQrcode size={22} />}
        />
        <StatCard
          title="Pending Admin Review"
          value={formatInr(stats.pendingReview)}
          caption="Reported by worker"
          tone="gold"
          icon={<IconCash size={22} />}
        />
        <StatCard
          title="Outstanding Balances"
          value={formatInr(stats.outstanding)}
          caption="Completed, not yet confirmed"
          tone="coral"
          icon={<IconWallet size={22} />}
        />
      </Box>

      <AppCard
        title={`Payment Records (${rows.length})`}
        noPadding
        action={
          <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>
            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel id="paymentspage-select-1">Payment Status</InputLabel>
              <Select labelId="paymentspage-select-1" value={statusFilter} label="Payment Status" onChange={(e) => setStatusFilter(e.target.value)}>
                <MenuItem value="ALL">All Records</MenuItem>
                <MenuItem value="UNPAID">Unpaid & Review</MenuItem>
                <MenuItem value="PENDING_REVIEW">Pending Review</MenuItem>
                <MenuItem value="PAID">Confirmed Paid</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 130 }}>
              <InputLabel id="paymentspage-select-2">Method</InputLabel>
              <Select labelId="paymentspage-select-2" value={methodFilter} label="Method" onChange={(e) => setMethodFilter(e.target.value)}>
                <MenuItem value="ALL">All Methods</MenuItem>
                <MenuItem value="UPI">UPI</MenuItem>
                <MenuItem value="CASH">Cash</MenuItem>
              </Select>
            </FormControl>
          </Box>
        }
      >
        <TableContainer>
          {/* The action column stays in view: the table is wider than a laptop screen. */}
          <Table
            sx={{
              minWidth: 860,
              '& th:last-of-type, & td:last-of-type': {
                position: 'sticky',
                right: 0,
                bgcolor: 'background.paper',
                boxShadow: '-8px 0 8px -8px rgba(15, 23, 42, 0.18)',
              },
            }}
          >
            <TableHead>
              <TableRow>
                <TableCell>Booking</TableCell>
                <TableCell>Customer & Service</TableCell>
                <TableCell>Completed Date</TableCell>
                <TableCell>Receipt Date</TableCell>
                <TableCell>Collector</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell>Booking Status</TableCell>
                <TableCell>Payment</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((b) => (
                <TableRow key={b.id} hover>
                  <TableCell>
                    <Typography fontWeight={700} fontSize="0.82rem" noWrap>{b.id}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography fontWeight={600} fontSize="0.82rem">{b.customerName}</Typography>
                    <Typography variant="caption" color="text.secondary">{b.serviceName}</Typography>
                  </TableCell>
                  <TableCell>{formatIstDate(b.completedDateIst ?? b.bookingDate)}</TableCell>
                  <TableCell>
                    {b.paidDateIst ? (
                      <Typography fontWeight={600} fontSize="0.81rem">
                        {formatIstDate(b.paidDateIst)}
                      </Typography>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell>
                    {b.paymentStatus === 'PAID' ? getWorkerName(b.collectorWorkerId) : b.paymentReportedByWorkerId ? `${getWorkerName(b.paymentReportedByWorkerId)} (reported)` : '—'}
                  </TableCell>
                  <TableCell align="right">
                    <Typography fontWeight={700}>{formatInr(b.amountInr)}</Typography>
                  </TableCell>
                  <TableCell><BookingStatusChip status={b.status} /></TableCell>
                  <TableCell><PaymentStatusChip status={b.paymentStatus} method={b.paymentMethod} /></TableCell>
                  <TableCell align="right">
                    {b.paymentStatus === 'PAID' ? (
                      <Chip
                        size="small"
                        icon={<IconLock size={13} />}
                        label="Locked"
                        variant="outlined"
                        sx={{ fontWeight: 600, fontSize: '0.7rem' }}
                      />
                    ) : (
                      <Button size="small" variant="contained" onClick={() => setPaymentTarget(b)}>
                        Confirm
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </AppCard>

      <ConfirmPaymentDialog
        open={Boolean(paymentTarget)}
        booking={paymentTarget}
        workers={workers}
        onClose={() => setPaymentTarget(null)}
      />
    </Box>
  );
};
