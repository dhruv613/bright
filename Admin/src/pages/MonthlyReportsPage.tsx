import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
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
  useTheme,
} from '@mui/material';
import type { ApexOptions } from 'apexcharts';
import {
  IconCheck,
  IconDownload,
  IconReceiptRupee,
  IconReportMoney,
  IconWallet,
} from '@tabler/icons-react';
import { useMonthlyReport } from '@/hooks/useAdminData';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';
import { StatCard } from '@/components/common/StatCard';
import { AppChart } from '@/components/common/AppChart';
import { formatInr, formatIstMonth, getCurrentIstMonth } from '@/utils/format';
import { API_CONFIG, adminService } from '@/services';
import { exportToCsv } from '@/utils/csv';
import { BRAND } from '@/theme/palette';

const shiftMonth = (ym: string, delta: number): string => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

export const MonthlyReportsPage: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const currentMonth = API_CONFIG.useMocks ? '2026-12' : getCurrentIstMonth();
  const prevMonth = shiftMonth(currentMonth, -1);
  const [month, setMonth] = useState(currentMonth);
  const [workerFilter, setWorkerFilter] = useState('ALL');
  const { data: report } = useMonthlyReport(month);

  const chartOptions = useMemo<ApexOptions>(
    () => ({
      colors: [BRAND.gold, isDark ? '#38BDF8' : '#111C2D'],
      plotOptions: { bar: { borderRadius: 7, columnWidth: '46%' } },
      dataLabels: { enabled: false },
      xaxis: {
        categories: report?.serviceRevenue.map((s) => s.serviceName) ?? [],
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: { style: { colors: '#94A3B8', fontSize: '12px' } },
      },
      yaxis: {
        labels: {
          style: { colors: '#94A3B8', fontSize: '11px' },
          formatter: (val) => `₹${Math.round(val)}`,
        },
      },
      grid: { borderColor: isDark ? 'rgba(255,255,255,0.07)' : '#E5EAEF', strokeDashArray: 3 },
      tooltip: { theme: isDark ? 'dark' : 'light', y: { formatter: (v) => formatInr(v) } },
    }),
    [isDark, report?.serviceRevenue],
  );

  const series = useMemo(
    () => [
      {
        name: 'Completed Service Value (₹)',
        data: report?.serviceRevenue.map((s) => s.completedValue) ?? [],
      },
    ],
    [report?.serviceRevenue],
  );

  const offerRows = (report?.workerOffers ?? []).filter(
    (w) => workerFilter === 'ALL' || w.workerId === workerFilter,
  );
  const deliveryRows = (report?.workerDelivery ?? []).filter(
    (w) => workerFilter === 'ALL' || w.workerId === workerFilter,
  );

  const handleExport = () => {
    if (!report) return;
    if (!API_CONFIG.useMocks) {
      void adminService.downloadMonthlyCsv(month, workerFilter);
      return;
    }
    exportToCsv(
      `bright-monthly-report-${month}.csv`,
      ['Worker', 'Offered', 'Accepted', 'Declined', 'Timed Out', 'Withdrawn', 'Pending', 'Acceptance %', 'Jobs Finished', 'Avg Min', 'Completed Value INR', 'Collected INR'],
      report.workerOffers.map((o) => {
        const d = report.workerDelivery.find((x) => x.workerId === o.workerId);
        return [
          o.workerName,
          o.offered,
          o.accepted,
          o.declined,
          o.timedOut,
          o.withdrawn,
          o.pending,
          o.acceptanceRate === null ? '—' : `${o.acceptanceRate}%`,
          d?.jobsFinished ?? 0,
          d?.avgMinutesPerWash ?? '—',
          d?.completedValue ?? 0,
          d?.paymentCollected ?? 0,
        ];
      }),
    );
  };

  return (
    <Box>
      <PageHeader
        title="Monthly Reports"
        subtitle="Worker offer acceptance, delivery performance, and service-wise revenue (Asia/Kolkata)"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Monthly Reports' }]}
        action={
          <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>
            <FormControl size="small" sx={{ minWidth: 165 }}>
              <InputLabel id="monthlyreportspage-select-1">Month</InputLabel>
              <Select labelId="monthlyreportspage-select-1" value={month} label="Month" onChange={(e) => setMonth(e.target.value)}>
                <MenuItem value={currentMonth}>{formatIstMonth(currentMonth)}</MenuItem>
                <MenuItem value={prevMonth}>{formatIstMonth(prevMonth)}</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 155 }}>
              <InputLabel id="monthlyreportspage-select-2">Worker</InputLabel>
              <Select labelId="monthlyreportspage-select-2" value={workerFilter} label="Worker" onChange={(e) => setWorkerFilter(e.target.value)}>
                <MenuItem value="ALL">All Workers</MenuItem>
                {(report?.workerOffers ?? []).map((w) => (
                  <MenuItem key={w.workerId} value={w.workerId}>{w.workerName}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button variant="contained" startIcon={<IconDownload size={16} />} onClick={handleExport}>
              Export CSV
            </Button>
          </Box>
        }
      />

      {report && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
            <StatCard
              title="Completed Jobs"
              value={report.completedJobs}
              caption={`Out of ${report.totalBookings} bookings in ${formatIstMonth(month)}`}
              tone="blue"
              icon={<IconCheck size={22} />}
            />
            <StatCard
              title="Completed Service Value"
              value={formatInr(report.completedValue)}
              caption="Attributed by completion date"
              tone="purple"
              icon={<IconReportMoney size={22} />}
            />
            <StatCard
              title="Confirmed Collections"
              value={formatInr(report.totalCollected)}
              caption={`UPI ${formatInr(report.upiCollected)} · Cash ${formatInr(report.cashCollected)}`}
              tone="gold"
              icon={<IconReceiptRupee size={22} />}
            />
            <StatCard
              title="Outstanding"
              value={formatInr(report.outstandingAmount)}
              caption="Completed jobs still unpaid"
              tone="coral"
              icon={<IconWallet size={22} />}
            />
          </Box>

          {/* Service-wise Revenue Chart + Breakdown */}
          <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 7fr) minmax(0, 5fr)' } }}>
            <AppCard title="Service-Wise Completed Value" subtitle={`${formatIstMonth(month)} (demo rates)`}>
              <AppChart type="bar" height={255} options={chartOptions} series={series} />
            </AppCard>
            <AppCard title="Package Revenue Share" noPadding>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Package</TableCell>
                      <TableCell align="center">Completed</TableCell>
                      <TableCell align="right">Value</TableCell>
                      <TableCell align="right">Share</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {report.serviceRevenue.map((s) => (
                      <TableRow key={s.serviceId} hover>
                        <TableCell sx={{ fontWeight: 700 }}>{s.serviceName}</TableCell>
                        <TableCell align="center">{s.completedCount}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600 }}>{formatInr(s.completedValue)}</TableCell>
                        <TableCell align="right">{s.sharePercent}%</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </AppCard>
          </Box>

          {/* Monthly Worker Offer Performance */}
          <AppCard
            title="Monthly Worker Offer Performance"
            subtitle="Acceptance = Accepted ÷ (Accepted + Declined + Timed Out). Shows — for zero denominator."
            noPadding
          >
            <TableContainer>
              <Table sx={{ minWidth: 760 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Worker</TableCell>
                    <TableCell align="center">Offered</TableCell>
                    <TableCell align="center">Accepted</TableCell>
                    <TableCell align="center">Declined</TableCell>
                    <TableCell align="center">Timed Out</TableCell>
                    <TableCell align="center">Withdrawn</TableCell>
                    <TableCell align="center">Taken Other</TableCell>
                    <TableCell align="center">Pending</TableCell>
                    <TableCell align="right">Acceptance Rate</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {offerRows.map((row) => (
                    <TableRow key={row.workerId} hover>
                      <TableCell sx={{ fontWeight: 700 }}>{row.workerName}</TableCell>
                      <TableCell align="center">{row.offered}</TableCell>
                      <TableCell align="center" sx={{ color: 'success.main', fontWeight: 700 }}>{row.accepted}</TableCell>
                      <TableCell align="center" sx={{ color: row.declined > 0 ? 'error.main' : 'text.secondary' }}>{row.declined}</TableCell>
                      <TableCell align="center" sx={{ color: row.timedOut > 0 ? 'warning.main' : 'text.secondary' }}>{row.timedOut}</TableCell>
                      <TableCell align="center">{row.withdrawn}</TableCell>
                      <TableCell align="center">{row.takenByOther ?? 0}</TableCell>
                      <TableCell align="center">{row.pending}</TableCell>
                      <TableCell align="right">
                        <Typography fontWeight={800}>
                          {row.acceptanceRate === null ? '—' : `${row.acceptanceRate}%`}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </AppCard>

          {/* Monthly Worker Delivery Performance */}
          <AppCard
            title="Monthly Delivery & Collections by Worker"
            subtitle="Completions attributed to performing worker; collections attributed to recorded collector"
            noPadding
          >
            <TableContainer>
              <Table sx={{ minWidth: 680 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Worker</TableCell>
                    <TableCell align="center">Jobs Finished</TableCell>
                    <TableCell align="center">Avg Minutes / Wash</TableCell>
                    <TableCell align="right">Completed Service Value</TableCell>
                    <TableCell align="right">Payment Collected</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {deliveryRows.map((row) => (
                    <TableRow key={row.workerId} hover>
                      <TableCell sx={{ fontWeight: 700 }}>{row.workerName}</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 700 }}>{row.jobsFinished}</TableCell>
                      <TableCell align="center">{row.avgMinutesPerWash === null ? '—' : `${row.avgMinutesPerWash} min`}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>{formatInr(row.completedValue)}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, color: 'success.main' }}>{formatInr(row.paymentCollected)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </AppCard>
        </Box>
      )}
    </Box>
  );
};
