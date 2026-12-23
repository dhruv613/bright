import React, { useEffect, useState } from 'react';
import {
  Alert,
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
} from '@mui/material';
import type { Booking } from '@/types';
import { formatSlotTime } from '@/utils/format';
import { useRescheduleBooking } from '@/hooks/useAdminData';

const SLOTS = Array.from({ length: 19 }, (_, i) => 480 + i * 30);

interface RescheduleDialogProps {
  open: boolean;
  booking: Booking | null;
  onClose: () => void;
}

export const RescheduleDialog: React.FC<RescheduleDialogProps> = ({ open, booking, onClose }) => {
  const [date, setDate] = useState('');
  const [slotMinutes, setSlotMinutes] = useState(600);
  const [reason, setReason] = useState('');
  const reschedule = useRescheduleBooking();

  useEffect(() => {
    if (booking) {
      setDate(booking.bookingDate);
      setSlotMinutes(booking.slotMinutes);
      setReason('');
    }
  }, [booking]);

  if (!booking) return null;

  const handleSubmit = () => {
    reschedule.mutate(
      { bookingId: booking.id, newDate: date, newSlotMinutes: slotMinutes, reason },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog open={open} onClose={reschedule.isPending ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Reschedule · {booking.id}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '12px !important' }}>
        <Alert severity="info" sx={{ borderRadius: 2, fontSize: '0.78rem' }}>
          Rescheduling keeps full history and reopens the booking in the <strong>Requested</strong>{' '}
          queue so worker capacity is rechecked.
        </Alert>
        <TextField
          type="date"
          size="small"
          label="New Date (IST)"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          InputLabelProps={{ shrink: true }}
          fullWidth
        />
        <FormControl size="small" fullWidth>
          <InputLabel id="rescheduledialog-select-1">New Time Slot</InputLabel>
          <Select
labelId="rescheduledialog-select-1"
            value={slotMinutes}
            label="New Time Slot"
            onChange={(e) => setSlotMinutes(Number(e.target.value))}
          >
            {SLOTS.map((m) => (
              <MenuItem key={m} value={m}>
                {formatSlotTime(m)}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <TextField
          size="small"
          label="Reason"
          placeholder="e.g. Customer requested evening slot"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          fullWidth
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={onClose} disabled={reschedule.isPending}>
          Cancel
        </Button>
        <Button variant="contained" onClick={handleSubmit} disabled={!date || reschedule.isPending}>
          {reschedule.isPending ? 'Saving...' : 'Save New Time'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
