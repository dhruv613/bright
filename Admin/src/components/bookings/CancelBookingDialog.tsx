import React, { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from '@mui/material';
import type { Booking } from '@/types';
import { useCancelBooking } from '@/hooks/useAdminData';

interface CancelBookingDialogProps {
  open: boolean;
  booking: Booking | null;
  onClose: () => void;
}

export const CancelBookingDialog: React.FC<CancelBookingDialogProps> = ({
  open,
  booking,
  onClose,
}) => {
  const [reason, setReason] = useState('');
  const cancelBooking = useCancelBooking();

  if (!booking) return null;

  const handleConfirm = () => {
    cancelBooking.mutate(
      { bookingId: booking.id, reason: reason.trim() || 'Cancelled by admin' },
      {
        onSuccess: () => {
          setReason('');
          onClose();
        },
      },
    );
  };

  return (
    <Dialog open={open} onClose={cancelBooking.isPending ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Cancel Booking · {booking.id}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '10px !important' }}>
        <Alert severity="warning" sx={{ borderRadius: 2, fontSize: '0.8rem' }}>
          Any active offer will be closed and the worker’s reserved time slot will be released.
          Audit history is preserved.
        </Alert>
        <TextField
          fullWidth
          size="small"
          multiline
          minRows={2}
          label="Cancellation Reason *"
          placeholder="e.g. Customer out of town, rain, no parking access..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={onClose} disabled={cancelBooking.isPending}>
          Keep Booking
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={handleConfirm}
          disabled={!reason.trim() || cancelBooking.isPending}
        >
          {cancelBooking.isPending ? 'Cancelling...' : 'Confirm Cancel'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
