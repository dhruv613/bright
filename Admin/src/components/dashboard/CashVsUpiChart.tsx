import React, { useMemo } from 'react';
import { Box, Typography, useTheme } from '@mui/material';
import type { ApexOptions } from 'apexcharts';
import type { Booking } from '@/types';
import { AppCard } from '@/components/common/AppCard';
import { AppChart } from '@/components/common/AppChart';
import { formatInr, getTodayIst, shiftIstDate } from '@/utils/format';
import { BRAND } from '@/theme/palette';

interface CashVsUpiChartProps {
  bookings: Booking[];
}

export const CashVsUpiChart: React.FC<CashVsUpiChartProps> = ({ bookings }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const stats = useMemo(() => {
    const todayIst = getTodayIst();
    const days = [-6, -5, -4, -3, -2, -1, 0].map((offset) => shiftIstDate(todayIst, offset));
    const labels = days.map((d) => 'SMTWTFS'[new Date(`${d}T12:00:00Z`).getUTCDay()]);

    const upiDaily = days.map((d) =>
      bookings
        .filter((b) => b.paymentStatus === 'PAID' && b.paidDateIst === d && b.paymentMethod === 'UPI')
        .reduce((s, b) => s + b.amountInr, 0),
    );
    const cashDaily = days.map((d) =>
      bookings
        .filter((b) => b.paymentStatus === 'PAID' && b.paidDateIst === d && b.paymentMethod === 'CASH')
        .reduce((s, b) => s + b.amountInr, 0),
    );

    const upiTotal = upiDaily.reduce((s, v) => s + v, 0);
    const cashTotal = cashDaily.reduce((s, v) => s + v, 0);
    const grandTotal = upiTotal + cashTotal;
    const upiPct = grandTotal > 0 ? Math.round((upiTotal / grandTotal) * 100) : 0;
    const cashPct = grandTotal > 0 ? 100 - upiPct : 0;

    return { labels, upiDaily, cashDaily, upiTotal, cashTotal, grandTotal, upiPct, cashPct };
  }, [bookings]);

  const series = useMemo(
    () => [
      { name: 'UPI', data: stats.upiDaily },
      { name: 'Cash', data: stats.cashDaily },
    ],
    [stats.upiDaily, stats.cashDaily],
  );

  // Spike Payments card capsule-style stacked column chart
  const options = useMemo<ApexOptions>(
    () => ({
      chart: {
        stacked: true,
      },
      colors: [BRAND.gold, isDark ? '#38BDF8' : '#111C2D'],
      plotOptions: {
        bar: {
          horizontal: false,
          columnWidth: '34%',
          borderRadius: 5,
          borderRadiusApplication: 'around',
          borderRadiusWhenStacked: 'all',
        },
      },
      dataLabels: { enabled: false },
      legend: { show: false },
      grid: { show: false, padding: { left: 0, right: 0, top: -10, bottom: -6 } },
      xaxis: {
        categories: stats.labels,
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: { style: { colors: '#94A3B8', fontSize: '12px', fontWeight: 500 } },
      },
      yaxis: { show: false },
      tooltip: {
        theme: isDark ? 'dark' : 'light',
        y: { formatter: (val) => formatInr(val) },
      },
    }),
    [isDark, stats.labels],
  );

  return (
    <AppCard
      title="Cash vs UPI"
      subtitle="Last 7 days confirmed receipts"
      action={
        <Box sx={{ textAlign: 'right' }}>
          <Typography sx={{ fontSize: '1.35rem', fontWeight: 700, lineHeight: 1.15 }}>
            {formatInr(stats.grandTotal)}
          </Typography>
          <Box
            component="span"
            sx={{
              display: 'inline-block',
              mt: 0.4,
              px: 0.9,
              py: 0.15,
              borderRadius: '999px',
              fontSize: '0.68rem',
              fontWeight: 700,
              bgcolor: isDark ? 'rgba(52,211,153,0.16)' : '#DFFFF3',
              color: isDark ? '#6EE7B7' : '#0F764D',
              border: `1px solid ${isDark ? 'rgba(52,211,153,0.35)' : '#9CE8C9'}`,
            }}
          >
            Confirmed
          </Box>
        </Box>
      }
    >
      <Box sx={{ mt: -1 }}>
        <AppChart type="bar" height={170} options={options} series={series} />
      </Box>

      {/* Spike-style hollow ring legend rows */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              sx={{
                width: 12,
                height: 12,
                borderRadius: '50%',
                border: `2.5px solid ${BRAND.gold}`,
              }}
            />
            <Typography fontSize="0.85rem" fontWeight={600}>
              UPI Payments
            </Typography>
          </Box>
          <Box sx={{ textAlign: 'right' }}>
            <Typography fontSize="0.85rem" fontWeight={700}>
              {stats.upiPct}%{' '}
              <Box component="span" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.78rem' }}>
                ({formatInr(stats.upiTotal)})
              </Box>
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              sx={{
                width: 12,
                height: 12,
                borderRadius: '50%',
                border: `2.5px solid ${isDark ? '#38BDF8' : '#111C2D'}`,
              }}
            />
            <Typography fontSize="0.85rem" fontWeight={600}>
              Cash Payments
            </Typography>
          </Box>
          <Typography fontSize="0.85rem" fontWeight={700}>
            {stats.cashPct}%{' '}
            <Box component="span" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.78rem' }}>
              ({formatInr(stats.cashTotal)})
            </Box>
          </Typography>
        </Box>
      </Box>
    </AppCard>
  );
};
