import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useTheme,
} from '@mui/material';
import { IconCash, IconLock, IconQrcode } from '@tabler/icons-react';
import type { Booking, PaymentMethod, Worker } from '@/types';
import { formatInr } from '@/utils/format';
import { useConfirmPayment } from '@/hooks/useAdminData';
import { BRAND } from '@/theme/palette';

interface ConfirmPaymentDialogProps {
  open: boolean;
  booking: Booking | null;
  workers: Worker[];
  onClose: () => void;
}

export const ConfirmPaymentDialog: React.FC<ConfirmPaymentDialogProps> = ({
  open,
  booking,
  workers,
  onClose,
}) => {
  const isDark = useTheme().palette.mode === 'dark';
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [collectorWorkerId, setCollectorWorkerId] = useState<string>('');
  const [note, setNote] = useState('');
  const confirmPayment = useConfirmPayment();

  useEffect(() => {
    if (booking) {
      setMethod(booking.paymentMethod ?? 'UPI');
      setCollectorWorkerId(booking.paymentReportedByWorkerId ?? booking.actualWorkerId ?? booking.assignedWorkerId ?? '');
      setNote('');
    }
  }, [booking]);

  if (!booking) return null;

  const alreadyPaid = booking.paymentStatus === 'PAID';

  const handleConfirm = () => {
    confirmPayment.mutate(
      {
        bookingId: booking.id,
        method,
        collectorWorkerId: collectorWorkerId || null,
        note,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog open={open} onClose={confirmPayment.isPending ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, pb: 0.75 }}>Confirm Payment · {booking.id}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '8px !important' }}>
        {alreadyPaid ? (
          <Alert severity="success" icon={<IconLock size={18} />} sx={{ borderRadius: 2 }}>
            Payment already confirmed ({booking.paymentMethod}). Duplicate confirmations are blocked.
          </Alert>
        ) : (
          <>
            <Box
              sx={{
                p: 2,
                borderRadius: '12px',
                bgcolor: isDark ? 'rgba(255,193,7,0.1)' : '#FFF8E1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Box>
                <Typography variant="caption" color="text.secondary">
                  {booking.customerName} · {booking.serviceName}
                </Typography>
                <Typography fontWeight={700} fontSize="0.9rem">
                  Amount to confirm
                </Typography>
              </Box>
              <Typography variant="h4" fontWeight={800}>
                {formatInr(booking.amountInr)}
              </Typography>
            </Box>

            <Box>
              <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, mb: 0.75, color: 'text.secondary' }}>
                Payment Method
              </Typography>
              <ToggleButtonGroup
                fullWidth
                exclusive
                value={method}
                onChange={(_, val: PaymentMethod | null) => val && setMethod(val)}
                size="small"
              >
                <ToggleButton
                  value="UPI"
                  sx={{
                    gap: 1,
                    fontWeight: 600,
                    '&.Mui-selected': { bgcolor: BRAND.gold, color: BRAND.black, '&:hover': { bgcolor: BRAND.goldDark } },
                  }}
                >
                  <IconQrcode size={18} /> UPI
                </ToggleButton>
                <ToggleButton
                  value="CASH"
                  sx={{
                    gap: 1,
                    fontWeight: 600,
                    '&.Mui-selected': { bgcolor: BRAND.gold, color: BRAND.black, '&:hover': { bgcolor: BRAND.goldDark } },
                  }}
                >
                  <IconCash size={18} /> Cash
                </ToggleButton>
              </ToggleButtonGroup>
            </Box>

            <FormControl fullWidth size="small">
              <InputLabel id="confirmpaymentdialog-select-1">Collected By</InputLabel>
              <Select
labelId="confirmpaymentdialog-select-1"
                value={collectorWorkerId}
                label="Collected By"
                onChange={(e) => setCollectorWorkerId(e.target.value)}
              >
                <MenuItem value="">Admin Desk (Direct UPI / Office)</MenuItem>
                {workers.map((w) => (
                  <MenuItem key={w.id} value={w.id}>
                    {w.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField
              fullWidth
              size="small"
              label="Reference / Note (optional)"
              placeholder="e.g. Received via GPay after wash"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />

            <Typography variant="caption" color="text.secondary">
              Only admin confirmation counts towards official Cash/UPI collections. Completed service
              value remains separate from receipt date.
            </Typography>
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={onClose} disabled={confirmPayment.isPending}>
          Close
        </Button>
        {!alreadyPaid && (
          <Button variant="contained" onClick={handleConfirm} disabled={confirmPayment.isPending}>
            {confirmPayment.isPending ? 'Confirming...' : `Confirm ${formatInr(booking.amountInr)}`}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};
