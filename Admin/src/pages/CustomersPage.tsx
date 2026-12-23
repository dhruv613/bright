import React, { useMemo, useState } from 'react';
import {
  Avatar,
  Box,
  Chip,
  Drawer,
  IconButton,
  InputAdornment,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import { IconSearch, IconX } from '@tabler/icons-react';
import { useBookings, useCustomers } from '@/hooks/useAdminData';
import type { CustomerSummary } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';
import { BookingStatusChip, PaymentStatusChip } from '@/components/common/StatusChip';
import { formatInr, formatIstDate, formatSlotTime, getVehicleLabel } from '@/utils/format';
import { BRAND } from '@/theme/palette';

export const CustomersPage: React.FC = () => {
  const theme = useTheme();
  const { data: customers = [] } = useCustomers();
  const { data: bookings = [] } = useBookings();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<CustomerSummary | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.localities.some((l) => l.toLowerCase().includes(q)) ||
        c.vehicles.some((v) => v.model.toLowerCase().includes(q)),
    );
  }, [customers, search]);

  const customerBookings = useMemo(() => {
    if (!selected) return [];
    return bookings
      .filter((b) => selected.bookingIds.includes(b.id))
      .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate));
  }, [bookings, selected]);

  return (
    <Box>
      <PageHeader
        title="Customers"
        subtitle="Synthetic Mehsana demo customer profiles aggregated from booking history"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Customers' }]}
      />

      <AppCard
        title={`Customer Directory (${filtered.length})`}
        subtitle="Click any row to inspect wash history and payment balance"
        noPadding
        action={
          <TextField
            size="small"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, vehicle, locality..."
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <IconSearch size={16} />
                </InputAdornment>
              ),
            }}
            sx={{ width: { xs: '100%', sm: 250 } }}
          />
        }
      >
        <TableContainer>
          <Table sx={{ minWidth: 780 }}>
            <TableHead>
              <TableRow>
                <TableCell>Customer</TableCell>
                <TableCell>Vehicles</TableCell>
                <TableCell>Localities</TableCell>
                <TableCell align="center">Bookings</TableCell>
                <TableCell align="right">Paid</TableCell>
                <TableCell align="right">Outstanding</TableCell>
                <TableCell>Last Visit</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((c) => (
                <TableRow key={c.key} hover sx={{ cursor: 'pointer' }} onClick={() => setSelected(c)}>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                      <Avatar sx={{ width: 34, height: 34, bgcolor: BRAND.gold, color: BRAND.black, fontSize: '0.78rem', fontWeight: 700 }}>
                        {c.name.slice(0, 1)}
                      </Avatar>
                      <Box>
                        <Typography fontWeight={600} fontSize="0.83rem">{c.name}</Typography>
                        <Typography variant="caption" color="text.secondary">{c.phone}</Typography>
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {c.vehicles.map((v) => (
                        <Chip key={v.model} size="small" label={v.model} sx={{ fontSize: '0.7rem' }} />
                      ))}
                    </Box>
                  </TableCell>
                  <TableCell>{c.localities.join(', ')}</TableCell>
                  <TableCell align="center">
                    <Typography fontWeight={700}>{c.totalBookings}</Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography fontWeight={600} color="success.main">
                      {formatInr(c.totalPaid)}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography fontWeight={600} color={c.outstandingAmount > 0 ? 'error.main' : 'text.secondary'}>
                      {formatInr(c.outstandingAmount)}
                    </Typography>
                  </TableCell>
                  <TableCell>{formatIstDate(c.lastVisitDate)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </AppCard>

      <Drawer
        anchor="right"
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        sx={{ '& .MuiDrawer-paper': { width: { xs: '100vw', sm: 420 }, p: 0 } }}
      >
        {selected && (
          <>
            <Box sx={{ p: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${theme.palette.divider}` }}>
              <Box>
                <Typography variant="h6" fontWeight={700}>{selected.name}</Typography>
                <Typography variant="caption" color="text.secondary">{selected.phone}</Typography>
              </Box>
              <IconButton onClick={() => setSelected(null)}><IconX size={20} /></IconButton>
            </Box>
            <Box sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.5, overflowY: 'auto' }}>
              {customerBookings.map((b) => (
                <Box key={b.id} sx={{ p: 1.75, borderRadius: '12px', border: `1px solid ${theme.palette.divider}` }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75 }}>
                    <Typography fontWeight={700} fontSize="0.86rem">{b.id}</Typography>
                    <BookingStatusChip status={b.status} />
                  </Box>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {b.vehicleModel} ({getVehicleLabel(b.vehicleCategory)}) · {b.serviceName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {formatIstDate(b.bookingDate)} · {formatSlotTime(b.slotMinutes)} · {b.locality}
                  </Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
                    <Typography fontWeight={700}>{formatInr(b.amountInr)}</Typography>
                    <PaymentStatusChip status={b.paymentStatus} method={b.paymentMethod} />
                  </Box>
                </Box>
              ))}
            </Box>
          </>
        )}
      </Drawer>
    </Box>
  );
};
