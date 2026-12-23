import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import {
  IconCalendarEvent,
  IconCash,
  IconCheck,
  IconDownload,
  IconQrcode,
  IconReceiptRupee,
  IconWallet,
} from '@tabler/icons-react';
import { useDailyReport, useWorkers } from '@/hooks/useAdminData';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';
import { StatCard } from '@/components/common/StatCard';
import { PaymentStatusChip } from '@/components/common/StatusChip';
import { DEMO_TODAY_IST, formatInr, formatIstDate, getTodayIst, shiftDateStr } from '@/utils/format';
import { API_CONFIG, adminService } from '@/services';
import { exportToCsv } from '@/utils/csv';

export const DailyReportsPage: React.FC = () => {
  const todayIst = API_CONFIG.useMocks ? DEMO_TODAY_IST : getTodayIst();
  const [date, setDate] = useState(todayIst);
  const { data: report } = useDailyReport(date);
  const { data: workers = [] } = useWorkers();

  const getWorkerName = (id?: string | null) =>
    workers.find((w) => w.id === id)?.name ?? (id ? 'Worker' : 'Admin Desk');

  const handleExport = () => {
    if (!report) return;
    if (!API_CONFIG.useMocks) {
      void adminService.downloadDailyCsv(date);
      return;
    }
    exportToCsv(
      `bright-daily-report-${date}.csv`,
      ['Metric Type', 'Booking ID', 'Service', 'Completed Date', 'Paid Date', 'Method', 'Amount INR'],
      [
        ...report.completedBookings.map((b) => [
          'Completed Service',
          b.id,
          b.serviceName,
          b.completedDateIst ?? b.bookingDate,
          b.paidDateIst ?? '',
          b.paymentMethod ?? '',
          b.amountInr,
        ]),
        ...report.collectionBookings.map((b) => [
          'Confirmed Collection',
          b.id,
          b.serviceName,
          b.completedDateIst ?? b.bookingDate,
          b.paidDateIst ?? '',
          b.paymentMethod ?? '',
          b.amountInr,
        ]),
      ],
    );
  };

  return (
    <Box>
      <PageHeader
        title="Daily Reports"
        subtitle="Asia/Kolkata daily operations & money reconciliation (completed value vs actual collections)"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Daily Reports' }]}
        action={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
            <TextField
              type="date"
              size="small"
              label="IST Date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <Button variant="outlined" size="small" onClick={() => setDate(shiftDateStr(todayIst, -1))}>
              Yesterday
            </Button>
            <Button variant="outlined" size="small" onClick={() => setDate(todayIst)}>
              Today
            </Button>
            <Button variant="contained" startIcon={<IconDownload size={16} />} onClick={handleExport}>
              Export CSV
            </Button>
          </Box>
        }
      />

      <Alert severity="info" sx={{ mb: 3, borderRadius: '14px' }}>
        <strong>Reconciliation Rule:</strong> Completed service value is attributed by actual completion
        date (IST). Confirmed collections are attributed by verified receipt date (IST), keeping work
        completed separate from payments received.
      </Alert>

      {report && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Daily Money KPIs */}
          <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
            <StatCard
              title="Completed Service Value"
              value={formatInr(report.money.completedServiceValue)}
              caption={`By completion date (${formatIstDate(date)})`}
              tone="blue"
              icon={<IconReceiptRupee size={22} />}
            />
            <StatCard
              title="Cash Received"
              value={formatInr(report.money.cashReceived)}
              caption="Confirmed cash receipts"
              tone="slate"
              icon={<IconCash size={22} />}
            />
            <StatCard
              title="UPI Received"
              value={formatInr(report.money.upiReceived)}
              caption="Confirmed UPI receipts"
              tone="gold"
              icon={<IconQrcode size={22} />}
            />
            <StatCard
              title="Outstanding (End of Day)"
              value={formatInr(report.money.outstandingAsOfEnd)}
              caption="Unpaid completed jobs"
              tone="coral"
              icon={<IconWallet size={22} />}
            />
          </Box>

          {/* Daily Operations Summary */}
          <AppCard
            title={`Daily Operations · ${formatIstDate(date, true)}`}
            subtitle="Each count uses its own exact timestamp basis (IST)"
          >
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(5, 1fr)' } }}>
              {[
                { label: 'New Requests', basis: 'Created date', value: report.operations.newRequests, icon: <IconCalendarEvent size={18} /> },
                { label: 'Scheduled Visits', basis: 'Slot date', value: report.operations.scheduledVisits, icon: <IconCalendarEvent size={18} /> },
                { label: 'Open Jobs', basis: 'Current active', value: report.operations.openJobs, icon: <IconCalendarEvent size={18} /> },
                { label: 'Completed Jobs', basis: 'Finish date', value: report.operations.completedJobs, icon: <IconCheck size={18} /> },
                { label: 'Cancellations', basis: 'Cancel date', value: report.operations.cancellations, icon: <IconCalendarEvent size={18} /> },
              ].map((item) => (
                <Box key={item.label} sx={{ p: 2, borderRadius: '12px', border: '1px solid', borderColor: 'divider' }}>
                  <Typography fontSize="1.5rem" fontWeight={800}>{item.value}</Typography>
                  <Typography fontSize="0.82rem" fontWeight={700} sx={{ mt: 0.25 }}>{item.label}</Typography>
                  <Typography variant="caption" color="text.secondary">{item.basis}</Typography>
                </Box>
              ))}
            </Box>
          </AppCard>

          {/* Side-by-side Drill Down Tables */}
          <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))' } }}>
            <AppCard
              title={`Completed Services (${report.completedBookings.length})`}
              subtitle={`Total: ${formatInr(report.money.completedServiceValue)}`}
              noPadding
            >
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Booking</TableCell>
                      <TableCell>Service</TableCell>
                      <TableCell>Worker</TableCell>
                      <TableCell>Payment</TableCell>
                      <TableCell align="right">Value</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {report.completedBookings.map((b) => (
                      <TableRow key={b.id} hover>
                        <TableCell sx={{ fontWeight: 700 }}>{b.id}</TableCell>
                        <TableCell>{b.serviceName}</TableCell>
                        <TableCell>{getWorkerName(b.actualWorkerId ?? b.assignedWorkerId)}</TableCell>
                        <TableCell><PaymentStatusChip status={b.paymentStatus} method={b.paymentMethod} /></TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>{formatInr(b.amountInr)}</TableCell>
                      </TableRow>
                    ))}
                    {report.completedBookings.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                          No jobs completed on this date.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </AppCard>

            <AppCard
              title={`Confirmed Collections (${report.collectionBookings.length})`}
              subtitle={`Cash + UPI received on ${formatIstDate(date)}: ${formatInr(report.money.totalCollected)}`}
              noPadding
            >
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Booking</TableCell>
                      <TableCell>Completed On</TableCell>
                      <TableCell>Method</TableCell>
                      <TableCell>Collector</TableCell>
                      <TableCell align="right">Collected</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {report.collectionBookings.map((b) => (
                      <TableRow key={b.id} hover>
                        <TableCell sx={{ fontWeight: 700 }}>{b.id}</TableCell>
                        <TableCell>{formatIstDate(b.completedDateIst ?? b.bookingDate)}</TableCell>
                        <TableCell>{b.paymentMethod}</TableCell>
                        <TableCell>{getWorkerName(b.collectorWorkerId)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>{formatInr(b.amountInr)}</TableCell>
                      </TableRow>
                    ))}
                    {report.collectionBookings.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                          No payments confirmed on this date.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
              <Divider />
              <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between' }}>
                <Typography fontSize="0.82rem" color="text.secondary">Total Confirmed Collections</Typography>
                <Typography fontSize="0.95rem" fontWeight={800}>{formatInr(report.money.totalCollected)}</Typography>
              </Box>
            </AppCard>
          </Box>
        </Box>
      )}
    </Box>
  );
};
