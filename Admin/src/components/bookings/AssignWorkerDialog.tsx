import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import { IconCheck, IconClock, IconMapPin, IconUsers } from '@tabler/icons-react';
import type { Booking, Worker } from '@/types';
import { formatIstDate, formatSlotTime } from '@/utils/format';
import {
  useBroadcastOfferRound,
  useEligibilityPreview,
  useReassignAndBroadcast,
} from '@/hooks/useAdminData';
import { BRAND } from '@/theme/palette';

interface AssignWorkerDialogProps {
  open: boolean;
  booking: Booking | null;
  workers: Worker[];
  allBookings: Booking[];
  bufferMinutes?: number;
  isReassign?: boolean;
  onClose: () => void;
}

export const AssignWorkerDialog: React.FC<AssignWorkerDialogProps> = ({
  open,
  booking,
  bufferMinutes = 20,
  isReassign = false,
  onClose,
}) => {
  const isDark = useTheme().palette.mode === 'dark';
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [reason, setReason] = useState<string>('Reassigned by admin before travel');

  const eligibilityQuery = useEligibilityPreview(open && booking ? booking.id : null);
  const broadcast = useBroadcastOfferRound();
  const reassign = useReassignAndBroadcast();

  const evaluated = useMemo(
    () => eligibilityQuery.data?.workers ?? [],
    [eligibilityQuery.data],
  );

  // Default select every eligible nearby worker when preview arrives.
  useEffect(() => {
    if (open && eligibilityQuery.data) {
      setSelectedIds(
        eligibilityQuery.data.workers.filter((w) => w.eligible).map((w) => w.workerId),
      );
    }
  }, [open, eligibilityQuery.data]);

  if (!booking) return null;

  const loading = broadcast.isPending || reassign.isPending;
  const eligibleCount = evaluated.filter((w) => w.eligible).length;

  const toggleWorker = (workerId: string, eligible: boolean) => {
    if (!eligible) return;
    setSelectedIds((prev) =>
      prev.includes(workerId) ? prev.filter((id) => id !== workerId) : [...prev, workerId],
    );
  };

  const handleConfirm = () => {
    if (selectedIds.length === 0) return;
    if (isReassign) {
      reassign.mutate(
        { bookingId: booking.id, reason: reason.trim() || 'Reassigned by admin', workerIds: selectedIds },
        { onSuccess: () => onClose() },
      );
    } else {
      broadcast.mutate(
        { bookingId: booking.id, workerIds: selectedIds },
        { onSuccess: () => onClose() },
      );
    }
  };

  return (
    <Dialog open={open} onClose={loading ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, pb: 0.5 }}>
        {isReassign ? `Reassign & Broadcast · ${booking.id}` : `Broadcast Group Offer · ${booking.id}`}
      </DialogTitle>
      <DialogContent sx={{ pt: 1 }}>
        <Alert severity="info" icon={<IconUsers size={18} />} sx={{ mb: 2, borderRadius: 2.5, fontSize: '0.8rem' }}>
          One shared <strong>10-minute round</strong> goes to all selected eligible nearby workers.
          The <strong>first valid acceptance</strong> committed by PostgreSQL wins automatically.
        </Alert>

        <Box
          sx={{
            p: 1.75,
            mb: 2,
            borderRadius: '12px',
            bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 2,
            fontSize: '0.8rem',
          }}
        >
          <Box>
            <Typography variant="caption" color="text.secondary">
              Customer / Car
            </Typography>
            <Typography fontWeight={600} fontSize="0.85rem">
              {booking.customerName} · {booking.vehicleModel}
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary">
              Schedule ({bufferMinutes}m buffer included)
            </Typography>
            <Typography fontWeight={600} fontSize="0.85rem" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <IconClock size={14} /> {formatIstDate(booking.bookingDate)} · {formatSlotTime(booking.slotMinutes)} ({booking.durationMinutes}m)
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary">
              Locality
            </Typography>
            <Typography fontWeight={600} fontSize="0.85rem" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <IconMapPin size={14} /> {booking.locality}
            </Typography>
          </Box>
        </Box>

        <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: 'text.secondary', mb: 1 }}>
          ELIGIBLE NEARBY WORKERS ({eligibleCount} QUALIFY · {selectedIds.length} SELECTED)
        </Typography>

        {eligibilityQuery.isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
            <CircularProgress size={24} />
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {evaluated.map((w) => {
              const selected = selectedIds.includes(w.workerId);
              return (
                <Box
                  key={w.workerId}
                  onClick={() => toggleWorker(w.workerId, w.eligible)}
                  sx={{
                    p: 1.5,
                    borderRadius: '12px',
                    border: `1.5px solid ${
                      selected
                        ? BRAND.gold
                        : w.eligible
                          ? isDark
                            ? 'rgba(255,255,255,0.08)'
                            : '#E5EAEF'
                          : isDark
                            ? 'rgba(255,255,255,0.04)'
                            : '#EEF2F7'
                    }`,
                    bgcolor: selected
                      ? isDark
                        ? 'rgba(255,193,7,0.1)'
                        : '#FFFDF2'
                      : 'transparent',
                    opacity: w.eligible ? 1 : 0.62,
                    cursor: w.eligible ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.25,
                  }}
                >
                  <Checkbox
                    checked={selected}
                    disabled={!w.eligible}
                    size="small"
                    sx={{ p: 0.25 }}
                  />
                  <Avatar
                    sx={{
                      width: 38,
                      height: 38,
                      bgcolor: w.avatarColor,
                      color: w.avatarColor === BRAND.gold ? BRAND.black : '#FFFFFF',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                    }}
                  >
                    {w.avatarInitials}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <Typography fontWeight={700} fontSize="0.86rem">
                        {w.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatSlotTime(w.shiftStartMinutes)}–{formatSlotTime(w.shiftEndMinutes)}
                      </Typography>
                    </Box>
                    <Typography
                      sx={{
                        fontSize: '0.75rem',
                        color: w.eligible ? 'success.main' : 'error.main',
                        fontWeight: 500,
                        mt: 0.15,
                      }}
                    >
                      {w.reason}
                    </Typography>
                  </Box>
                  {w.eligible ? (
                    <Chip
                      size="small"
                      icon={<IconCheck size={14} />}
                      label="Eligible"
                      sx={{
                        bgcolor: isDark ? 'rgba(52,211,153,0.15)' : '#DFFFF3',
                        color: isDark ? '#6EE7B7' : '#0F764D',
                        fontSize: '0.7rem',
                        fontWeight: 600,
                      }}
                    />
                  ) : (
                    <Chip
                      size="small"
                      label={w.code.replace('_', ' ')}
                      sx={{ fontSize: '0.68rem', fontWeight: 600 }}
                    />
                  )}
                </Box>
              );
            })}
          </Box>
        )}

        {isReassign && (
          <TextField
            fullWidth
            size="small"
            required
            label="Audit reason for reassignment"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            sx={{ mt: 2 }}
          />
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleConfirm}
          disabled={selectedIds.length === 0 || loading || (isReassign && reason.trim().length < 2)}
        >
          {loading
            ? 'Broadcasting...'
            : isReassign
              ? `Reassign & Broadcast (${selectedIds.length})`
              : `Broadcast to ${selectedIds.length} Worker(s)`}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
