import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  IconButton,
  InputAdornment,
  Menu,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  IconDotsVertical,
  IconEye,
  IconNavigation,
  IconReceiptRupee,
  IconSearch,
  IconUserPlus,
} from '@tabler/icons-react';
import type { Booking, BookingStatus, Worker } from '@/types';
import { AppCard } from '@/components/common/AppCard';
import { BookingStatusChip, PaymentStatusChip } from '@/components/common/StatusChip';
import { formatInr, formatIstDate, formatSlotTime, getVehicleLabel } from '@/utils/format';
import { buildGoogleMapsDirectionsUrl } from '@/utils/maps';
import { BRAND } from '@/theme/palette';

interface RecentBookingsTableProps {
  bookings: Booking[];
  workers: Worker[];
  onOpenBooking: (b: Booking) => void;
  onAssign: (b: Booking, isReassign: boolean) => void;
  onConfirmPayment: (b: Booking) => void;
  onViewAll?: () => void;
}

const FILTER_CHIPS: { key: 'ALL' | BookingStatus; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'REQUESTED', label: 'Requested' },
  { key: 'OFFERED', label: 'Offered' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'COMPLETED', label: 'Completed' },
];

export const RecentBookingsTable: React.FC<RecentBookingsTableProps> = ({
  bookings,
  workers,
  onOpenBooking,
  onAssign,
  onConfirmPayment,
  onViewAll,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | BookingStatus>('ALL');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(6);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [menuBooking, setMenuBooking] = useState<Booking | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings
      .filter((b) => {
        if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
        if (!q) return true;
        return (
          b.id.toLowerCase().includes(q) ||
          b.customerName.toLowerCase().includes(q) ||
          b.customerPhone.toLowerCase().includes(q) ||
          b.vehicleModel.toLowerCase().includes(q) ||
          b.locality.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate) || b.id.localeCompare(a.id));
  }, [bookings, search, statusFilter]);

  const paginated = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  const getWorkerName = (b: Booking) => {
    if (b.status === 'OFFERED' && b.activeOffer) {
      return `Offer: ${workers.find((w) => w.id === b.activeOffer?.workerId)?.name ?? 'Worker'}`;
    }
    if (b.assignedWorkerId) {
      return workers.find((w) => w.id === b.assignedWorkerId)?.name ?? 'Assigned';
    }
    return 'Unassigned';
  };

  return (
    <AppCard
      title="Recent Bookings"
      subtitle="Live bookings across Mehsana service zones"
      noPadding
      action={
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
          <TextField
            size="small"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search ID, name, area..."
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <IconSearch size={16} />
                </InputAdornment>
              ),
            }}
            sx={{ width: { xs: '100%', sm: 220 } }}
          />
          {onViewAll && (
            <Button variant="outlined" size="small" onClick={onViewAll}>
              View All
            </Button>
          )}
        </Box>
      }
    >
      {/* Status quick chips */}
      <Box sx={{ px: { xs: 2, sm: 3 }, pb: 1.5, pt: 0.5, display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
        {FILTER_CHIPS.map((c) => {
          const active = statusFilter === c.key;
          return (
            <Chip
              key={c.key}
              label={c.label}
              size="small"
              onClick={() => {
                setStatusFilter(c.key);
                setPage(0);
              }}
              sx={{
                height: 26,
                fontSize: '0.74rem',
                fontWeight: 600,
                bgcolor: active
                  ? BRAND.gold
                  : isDark
                    ? 'rgba(255,255,255,0.05)'
                    : '#F4F7FB',
                color: active ? BRAND.black : 'text.secondary',
                '&:hover': {
                  bgcolor: active ? BRAND.goldDark : undefined,
                },
              }}
            />
          );
        })}
      </Box>

      {/* Mobile Cards View */}
      {isMobile ? (
        <Box sx={{ px: 2, pb: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          {paginated.map((b) => (
            <Box
              key={b.id}
              onClick={() => onOpenBooking(b)}
              sx={{
                p: 1.75,
                borderRadius: '14px',
                border: `1px solid ${theme.palette.divider}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 1,
                cursor: 'pointer',
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                <Typography fontWeight={700} fontSize="0.88rem">
                  {b.id} · {b.customerName}
                </Typography>
                <BookingStatusChip status={b.status} />
              </Box>
              <Typography variant="caption" color="text.secondary">
                {b.vehicleModel} ({getVehicleLabel(b.vehicleCategory)}) · {b.serviceName}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatIstDate(b.bookingDate)} · {formatSlotTime(b.slotMinutes)} · {b.locality}
              </Typography>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 0.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography fontWeight={800} fontSize="0.92rem">
                    {formatInr(b.amountInr)}
                  </Typography>
                  <PaymentStatusChip status={b.paymentStatus} method={b.paymentMethod} />
                </Box>
                <Button
                  size="small"
                  variant={b.status === 'REQUESTED' ? 'contained' : 'outlined'}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (b.status === 'REQUESTED') onAssign(b, false);
                    else if (b.paymentStatus !== 'PAID' && b.status === 'COMPLETED') onConfirmPayment(b);
                    else onOpenBooking(b);
                  }}
                >
                  {b.status === 'REQUESTED'
                    ? 'Assign'
                    : b.paymentStatus !== 'PAID' && b.status === 'COMPLETED'
                      ? 'Confirm Paid'
                      : 'Details'}
                </Button>
              </Box>
            </Box>
          ))}
        </Box>
      ) : (
        /* Desktop Spike-Styled Table */
        <TableContainer>
          <Table sx={{ minWidth: 920 }}>
            <TableHead>
              <TableRow>
                <TableCell>Booking ID</TableCell>
                <TableCell>Customer</TableCell>
                <TableCell>Vehicle & Service</TableCell>
                <TableCell>Locality</TableCell>
                <TableCell>Schedule (IST)</TableCell>
                <TableCell>Worker</TableCell>
                <TableCell>Amount / Payment</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paginated.map((b) => (
                <TableRow
                  key={b.id}
                  hover
                  onClick={() => onOpenBooking(b)}
                  sx={{ cursor: 'pointer' }}
                >
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    <Typography fontWeight={700} fontSize="0.82rem" noWrap>
                      {b.id}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    <Typography fontWeight={600} fontSize="0.82rem" noWrap>
                      {b.customerName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      {b.customerPhone}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography fontWeight={600} fontSize="0.81rem" noWrap>
                      {b.vehicleModel}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      {b.serviceName} · {b.durationMinutes}m
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Typography fontSize="0.81rem" noWrap>{b.locality}</Typography>
                      <Tooltip title="Open Google Maps directions" arrow>
                        <IconButton
                          size="small"
                          component="a"
                          href={buildGoogleMapsDirectionsUrl(b.address, b.locality, b.coordinates)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e: React.MouseEvent) => e.stopPropagation()}
                          sx={{ p: 0.35, color: 'text.secondary' }}
                        >
                          <IconNavigation size={15} />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    <Typography fontWeight={600} fontSize="0.8rem" noWrap>
                      {formatSlotTime(b.slotMinutes)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      {formatIstDate(b.bookingDate)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography
                      fontSize="0.8rem"
                      fontWeight={b.assignedWorkerId ? 600 : 500}
                      color={b.assignedWorkerId ? 'text.primary' : 'text.secondary'}
                    >
                      {getWorkerName(b)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.45 }}>
                      <Typography fontWeight={700} fontSize="0.82rem">
                        {formatInr(b.amountInr)}
                      </Typography>
                      <PaymentStatusChip status={b.paymentStatus} method={b.paymentMethod} />
                    </Box>
                  </TableCell>
                  <TableCell>
                    <BookingStatusChip status={b.status} />
                  </TableCell>
                  <TableCell align="right">
                    <IconButton
                      size="small"
                      aria-label="Booking actions"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuAnchor(e.currentTarget);
                        setMenuBooking(b);
                      }}
                    >
                      <IconDotsVertical size={17} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <TablePagination
        component="div"
        count={filtered.length}
        page={page}
        rowsPerPage={rowsPerPage}
        rowsPerPageOptions={[6, 10, 20]}
        onPageChange={(_, nextPage) => setPage(nextPage)}
        onRowsPerPageChange={(e) => {
          setRowsPerPage(parseInt(e.target.value, 10));
          setPage(0);
        }}
      />

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
      >
        <MenuItem
          onClick={() => {
            if (menuBooking) onOpenBooking(menuBooking);
            setMenuAnchor(null);
          }}
        >
          <IconEye size={16} style={{ marginRight: 8 }} /> View Details
        </MenuItem>
        {menuBooking?.status === 'REQUESTED' && (
          <MenuItem
            onClick={() => {
              onAssign(menuBooking, false);
              setMenuAnchor(null);
            }}
          >
            <IconUserPlus size={16} style={{ marginRight: 8 }} /> Assign Worker
          </MenuItem>
        )}
        {menuBooking?.status === 'CONFIRMED' && (
          <MenuItem
            onClick={() => {
              onAssign(menuBooking, true);
              setMenuAnchor(null);
            }}
          >
            <IconUserPlus size={16} style={{ marginRight: 8 }} /> Reassign Worker
          </MenuItem>
        )}
        {menuBooking && menuBooking.status !== 'CANCELLED' && menuBooking.paymentStatus !== 'PAID' && (
          <MenuItem
            onClick={() => {
              onConfirmPayment(menuBooking);
              setMenuAnchor(null);
            }}
          >
            <IconReceiptRupee size={16} style={{ marginRight: 8 }} /> Confirm Payment
          </MenuItem>
        )}
      </Menu>
    </AppCard>
  );
};
