import React, { useMemo, useState } from 'react';
import { ToggleButton, ToggleButtonGroup, useTheme } from '@mui/material';
import type { ApexOptions } from 'apexcharts';
import type { Booking } from '@/types';
import { AppCard } from '@/components/common/AppCard';
import { AppChart } from '@/components/common/AppChart';
import { formatInr, formatIstDate, formatIstMonth, getTodayIst, shiftIstDate } from '@/utils/format';
import { BRAND } from '@/theme/palette';

type RangeKey = 'daily' | 'weekly' | 'monthly';

interface RevenueOverviewChartProps {
  bookings: Booking[];
}

export const RevenueOverviewChart: React.FC<RevenueOverviewChartProps> = ({ bookings }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [range, setRange] = useState<RangeKey>('daily');

  const chartData = useMemo(() => {
    const todayIst = getTodayIst();
    if (range === 'daily') {
      const days = [-6, -5, -4, -3, -2, -1, 0].map((offset) => shiftIstDate(todayIst, offset));
      return {
        labels: days.map((d) => formatIstDate(d)),
        completedValue: days.map((d) =>
          bookings
            .filter((b) => b.status === 'COMPLETED' && (b.completedDateIst ?? b.bookingDate) === d)
            .reduce((s, b) => s + b.amountInr, 0),
        ),
        collectedValue: days.map((d) =>
          bookings
            .filter((b) => b.paymentStatus === 'PAID' && b.paidDateIst === d)
            .reduce((s, b) => s + b.amountInr, 0),
        ),
      };
    }
    if (range === 'weekly') {
      // Four rolling 7-day windows ending today.
      const weeks = [3, 2, 1, 0].map((back) => {
        const start = shiftIstDate(todayIst, -7 * back - 6);
        const end = shiftIstDate(todayIst, -7 * back);
        return {
          label: `${formatIstDate(start)} – ${formatIstDate(end)}`,
          filter: (d: string) => d >= start && d <= end,
        };
      });
      return {
        labels: weeks.map((w) => w.label),
        completedValue: weeks.map((w) =>
          bookings
            .filter((b) => b.status === 'COMPLETED' && w.filter(b.completedDateIst ?? b.bookingDate))
            .reduce((s, b) => s + b.amountInr, 0),
        ),
        collectedValue: weeks.map((w) =>
          bookings
            .filter((b) => b.paymentStatus === 'PAID' && w.filter(b.paidDateIst ?? ''))
            .reduce((s, b) => s + b.amountInr, 0),
        ),
      };
    }
    const thisMonth = todayIst.slice(0, 7);
    const previousMonth = shiftIstDate(`${thisMonth}-01`, -1).slice(0, 7);
    const months = [previousMonth, thisMonth].map((key) => ({ key, label: formatIstMonth(key) }));
    return {
      labels: months.map((m) => m.label),
      completedValue: months.map((m) =>
        bookings
          .filter((b) => b.status === 'COMPLETED' && (b.completedDateIst ?? b.bookingDate).startsWith(m.key))
          .reduce((s, b) => s + b.amountInr, 0),
      ),
      collectedValue: months.map((m) =>
        bookings
          .filter((b) => b.paymentStatus === 'PAID' && (b.paidDateIst ?? '').startsWith(m.key))
          .reduce((s, b) => s + b.amountInr, 0),
      ),
    };
  }, [bookings, range]);

  const series = useMemo(
    () => [
      { name: 'Confirmed Collections (₹)', data: chartData.collectedValue },
      { name: 'Completed Service Value (₹)', data: chartData.completedValue },
    ],
    [chartData],
  );

  const options = useMemo<ApexOptions>(
    () => ({
      chart: {
        zoom: { enabled: false },
      },
      colors: [BRAND.gold, isDark ? '#38BDF8' : '#111C2D'],
      stroke: {
        curve: 'smooth',
        width: 3,
      },
      fill: {
        type: 'gradient',
        gradient: {
          shadeIntensity: 1,
          opacityFrom: isDark ? 0.25 : 0.22,
          opacityTo: 0.02,
          stops: [0, 95, 100],
        },
      },
      dataLabels: { enabled: false },
      markers: { size: range === 'monthly' ? 5 : 3, strokeWidth: 0, hover: { size: 6 } },
      xaxis: {
        categories: chartData.labels,
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: {
          style: { colors: '#94A3B8', fontSize: '12px', fontWeight: 500 },
        },
      },
      yaxis: {
        labels: {
          style: { colors: '#94A3B8', fontSize: '11px' },
          formatter: (val) => `₹${val >= 1000 ? `${(val / 1000).toFixed(1)}k` : Math.round(val)}`,
        },
      },
      grid: {
        borderColor: isDark ? 'rgba(255,255,255,0.07)' : '#E5EAEF',
        strokeDashArray: 3,
        padding: { left: 6, right: 12 },
      },
      legend: {
        position: 'top',
        horizontalAlign: 'left',
        fontSize: '12px',
        fontWeight: 600,
        labels: { colors: theme.palette.text.secondary },
        markers: { size: 6 },
      },
      tooltip: {
        theme: isDark ? 'dark' : 'light',
        y: { formatter: (val) => formatInr(val) },
      },
    }),
    [chartData.labels, isDark, range, theme.palette.text.secondary],
  );

  return (
    <AppCard
      title="Revenue Overview"
      subtitle="Completed service value vs confirmed collections (tracked separately)"
      action={
        <ToggleButtonGroup
          exclusive
          size="small"
          value={range}
          onChange={(_, val: RangeKey | null) => val && setRange(val)}
          sx={{
            bgcolor: isDark ? 'rgba(255,255,255,0.04)' : '#F4F7FB',
            borderRadius: '10px',
            p: 0.35,
            '& .MuiToggleButton-root': {
              border: 0,
              borderRadius: '8px !important',
              px: 1.5,
              py: 0.45,
              fontSize: '0.75rem',
              fontWeight: 600,
              textTransform: 'none',
              color: 'text.secondary',
              '&.Mui-selected': {
                bgcolor: BRAND.gold,
                color: BRAND.black,
                '&:hover': { bgcolor: BRAND.goldDark },
              },
            },
          }}
        >
          <ToggleButton value="daily">Daily</ToggleButton>
          <ToggleButton value="weekly">Weekly</ToggleButton>
          <ToggleButton value="monthly">Monthly</ToggleButton>
        </ToggleButtonGroup>
      }
    >
      <AppChart type="area" height={275} options={options} series={series} />
    </AppCard>
  );
};
