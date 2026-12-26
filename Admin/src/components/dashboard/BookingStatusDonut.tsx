import React, { useMemo } from 'react';
import { Box, Typography, useTheme } from '@mui/material';
import type { ApexOptions } from 'apexcharts';
import { useNavigate } from 'react-router-dom';
import type { Booking, BookingStatus } from '@/types';
import { AppCard } from '@/components/common/AppCard';
import { AppChart } from '@/components/common/AppChart';
import { getTodayIst } from '@/utils/format';

interface BookingStatusDonutProps {
  bookings: Booking[];
}

const STATUS_META: { key: BookingStatus; label: string; color: string }[] = [
  { key: 'REQUESTED', label: 'Requested', color: '#B93A22' },
  { key: 'OFFERED', label: 'Offered', color: '#FFC107' },
  { key: 'CONFIRMED', label: 'Confirmed', color: '#00679F' },
  { key: 'EN_ROUTE', label: 'En Route', color: '#7C3AED' },
  { key: 'IN_PROGRESS', label: 'In Progress', color: '#0891B2' },
  { key: 'COMPLETED', label: 'Completed', color: '#0F764D' },
  { key: 'CANCELLED', label: 'Cancelled', color: '#94A3B8' },
];

export const BookingStatusDonut: React.FC<BookingStatusDonutProps> = ({ bookings }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const navigate = useNavigate();

  const todayRows = useMemo(() => {
    const todayIst = getTodayIst();
    const todays = bookings.filter((b) => b.bookingDate === todayIst);
    return {
      total: todays.length,
      items: STATUS_META.map((meta) => ({
        ...meta,
        count: todays.filter((b) => b.status === meta.key).length,
      })).filter((row) => row.count > 0),
    };
  }, [bookings]);

  const series = useMemo(() => todayRows.items.map((r) => r.count), [todayRows.items]);

  const options = useMemo<ApexOptions>(
    () => ({
      labels: todayRows.items.map((r) => r.label),
      colors: todayRows.items.map((r) => r.color),
      stroke: { width: 0 },
      dataLabels: { enabled: false },
      legend: { show: false },
      plotOptions: {
        pie: {
          donut: {
            size: '78%',
            labels: {
              show: true,
              name: {
                show: true,
                fontSize: '12px',
                color: theme.palette.text.secondary,
                offsetY: 20,
              },
              value: {
                show: true,
                fontSize: '26px',
                fontWeight: 700,
                color: theme.palette.text.primary,
                offsetY: -12,
              },
              total: {
                show: true,
                label: "Today's Jobs",
                fontSize: '12px',
                color: theme.palette.text.secondary,
                formatter: () => String(todayRows.total),
              },
            },
          },
        },
      },
      tooltip: {
        theme: isDark ? 'dark' : 'light',
      },
    }),
    [isDark, theme.palette.text.primary, theme.palette.text.secondary, todayRows],
  );

  return (
    <AppCard
      title="Booking Status"
      subtitle="Today's bookings breakdown — click to filter"
    >
      <Box sx={{ display: 'flex', justifyContent: 'center', mb: 1.5 }}>
        <AppChart type="donut" height={185} options={options} series={series} />
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 0.75 }}>
        {todayRows.items.map((row) => (
          <Box
            key={row.key}
            onClick={() => navigate(`/bookings?status=${row.key}`)}
            sx={{
              px: 1,
              py: 0.65,
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              '&:hover': { bgcolor: 'action.hover' },
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: row.color, flexShrink: 0 }} />
              <Typography noWrap fontSize="0.76rem" color="text.secondary" fontWeight={500}>
                {row.label}
              </Typography>
            </Box>
            <Typography fontSize="0.78rem" fontWeight={700}>
              {row.count}
            </Typography>
          </Box>
        ))}
      </Box>
    </AppCard>
  );
};
