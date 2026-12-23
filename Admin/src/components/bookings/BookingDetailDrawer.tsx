import React from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  Stack,
  Typography,
  useTheme,
} from '@mui/material';
import {
  IconAlertTriangle,
  IconCalendarEvent,
  IconCar,
  IconCheck,
  IconClock,
  IconDroplet,
  IconMapPin,
  IconNavigation,
  IconParking,
  IconPhone,
  IconPlug,
  IconReceiptRupee,
  IconUser,
  IconUserCheck,
  IconX,
} from '@tabler/icons-react';
import type { Booking, Worker } from '@/types';
import { BookingStatusChip, OfferOutcomeChip, PaymentStatusChip } from '@/components/common/StatusChip';
import {
  formatInr,
  formatIstDate,
  formatIstTimeFromIso,
  formatSlotTime,
  getVehicleLabel,
} from '@/utils/format';
import { buildGoogleMapsDirectionsUrl } from '@/utils/maps';
import {
  useApproveRescheduleRequest,
  useRejectRescheduleRequest,
  useResolveIssue,
  useWithdrawOfferRound,
} from '@/hooks/useAdminData';
import { BRAND } from '@/theme/palette';

interface BookingDetailDrawerProps {
  open: boolean;
  booking: Booking | null;
  workers: Worker[];
  onClose: () => void;
  onAssign: (booking: Booking, isReassign: boolean) => void;
  onReschedule: (booking: Booking) => void;
  onCancel: (booking: Booking) => void;
  onConfirmPayment: (booking: Booking) => void;
}

export const BookingDetailDrawer: React.FC<BookingDetailDrawerProps> = ({
  open,
  booking,
  workers,
  onClose,
  onAssign,
  onReschedule,
  onCancel,
  onConfirmPayment,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const withdrawRound = useWithdrawOfferRound();
  const resolveIssue = useResolveIssue();
  const approveReschedule = useApproveRescheduleRequest();
  const rejectReschedule = useRejectRescheduleRequest();

  if (!booking) return null;

  const getWorkerName = (id?: string | null) =>
    workers.find((w) => w.id === id)?.name ?? (id ? 'Former Worker' : 'Unassigned');

  const mapsUrl = buildGoogleMapsDirectionsUrl(booking.address, booking.locality, booking.coordinates);

  const canAssign = booking.status === 'REQUESTED';
  const canReassign = booking.status === 'CONFIRMED';
  const canReschedule = ['REQUESTED', 'OFFERED', 'CONFIRMED'].includes(booking.status);
  const canCancel = ['REQUESTED', 'OFFERED', 'CONFIRMED'].includes(booking.status);
  const canPay = booking.status === 'COMPLETED' && booking.paymentStatus !== 'PAID';
  const pendingReschedules = (booking.rescheduleRequests ?? []).filter((r) => r.status === 'PENDING');
  const checklist = booking.checklistItems ?? [];
  const completedChecks = checklist.filter((c) => c.completed).length;

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      sx={{
        '& .MuiDrawer-paper': {
          width: { xs: '100vw', sm: 460 },
          bgcolor: 'background.paper',
          backgroundImage: 'none',
          p: 0,
        },
      }}
    >
      {/* Header */}
      <Box
        sx={{
          px: 3,
          py: 2.25,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: `1px solid ${theme.palette.divider}`,
          position: 'sticky',
          top: 0,
          bgcolor: 'background.paper',
          zIndex: 2,
        }}
      >
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="h5" fontWeight={700}>
              {booking.id}
            </Typography>
            <BookingStatusChip status={booking.status} />
          </Box>
          <Typography variant="caption" color="text.secondary">
            {formatIstDate(booking.bookingDate, true)} · {formatSlotTime(booking.slotMinutes)} ({booking.durationMinutes} min)
          </Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="Close booking details">
          <IconX size={20} />
        </IconButton>
      </Box>

      {/* Body */}
      <Box sx={{ p: 3, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {/* Issue Alert */}
        {booking.issueReport && !booking.issueReport.resolved && (
          <Alert
            severity="error"
            icon={<IconAlertTriangle size={18} />}
            sx={{ borderRadius: 2.5 }}
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => resolveIssue.mutate(booking.id)}
              >
                Resolve
              </Button>
            }
          >
            <strong>Escalated Issue:</strong> {booking.issueReport.note}
          </Alert>
        )}

        {/* Access warning */}
        {booking.accessUncertain && (
          <Alert severity="warning" sx={{ borderRadius: 2.5, fontSize: '0.8rem' }}>
            Utilities or parking permission flagged for admin follow-up before dispatch.
          </Alert>
        )}

        {/* Pending Customer Reschedule Requests */}
        {pendingReschedules.map((req) => (
          <Alert
            key={req.id}
            severity="info"
            sx={{ borderRadius: 2.5, fontSize: '0.8rem' }}
            action={
              <Stack direction="row" spacing={0.5}>
                <Button
                  size="small"
                  color="success"
                  variant="contained"
                  disabled={approveReschedule.isPending}
                  onClick={() => approveReschedule.mutate({ bookingId: booking.id, reqId: req.id })}
                >
                  Approve
                </Button>
                <Button
                  size="small"
                  color="inherit"
                  disabled={rejectReschedule.isPending}
                  onClick={() => rejectReschedule.mutate({ bookingId: booking.id, reqId: req.id })}
                >
                  Decline
                </Button>
              </Stack>
            }
          >
            <strong>Customer Reschedule Request:</strong> {formatIstDate(req.requestedDate)} ·{' '}
            {formatSlotTime(req.requestedSlotMinutes)}
            {req.reason ? ` — ${req.reason}` : ''}
          </Alert>
        ))}

        {/* Customer & Vehicle */}
        <Box
          sx={{
            p: 2,
            borderRadius: '14px',
            bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <IconUser size={18} />
              <Box>
                <Typography fontWeight={700} fontSize="0.92rem">
                  {booking.customerName}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}>
                  <IconPhone size={12} /> {booking.customerPhone}
                </Typography>
              </Box>
            </Box>
            <PaymentStatusChip status={booking.paymentStatus} method={booking.paymentMethod} />
          </Box>

          <Divider />

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <IconCar size={18} />
              <Box>
                <Typography fontWeight={600} fontSize="0.86rem">
                  {booking.vehicleModel} ({getVehicleLabel(booking.vehicleCategory)})
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {booking.serviceName} · {booking.durationMinutes} min
                </Typography>
              </Box>
            </Box>
            <Typography variant="h5" fontWeight={800}>
              {formatInr(booking.amountInr)}
            </Typography>
          </Box>

          <Divider />

          <Box>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
              <IconMapPin size={17} style={{ marginTop: 2, flexShrink: 0 }} />
              <Box sx={{ flex: 1 }}>
                <Typography fontWeight={600} fontSize="0.84rem">
                  {booking.locality}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {booking.address}
                  {booking.landmark ? ` · ${booking.landmark}` : ''}
                </Typography>
              </Box>
            </Box>
            <Button
              component="a"
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              size="small"
              variant="outlined"
              startIcon={<IconNavigation size={15} />}
              sx={{ mt: 1.25, borderRadius: '999px' }}
            >
              Open Google Maps Directions
            </Button>
          </Box>
        </Box>

        {/* Access & Utilities */}
        <Box>
          <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, color: 'text.secondary', mb: 1 }}>
            SITE ACCESS & UTILITIES
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Chip
              size="small"
              icon={<IconParking size={14} />}
              label={booking.hasParkingPermission ? 'Parking OK' : 'Permission Needed'}
              color={booking.hasParkingPermission ? 'success' : 'warning'}
              variant="outlined"
            />
            <Chip
              size="small"
              icon={<IconDroplet size={14} />}
              label={booking.hasWater ? 'Water Ready' : 'Water Missing'}
              color={booking.hasWater ? 'info' : 'warning'}
              variant="outlined"
            />
            <Chip
              size="small"
              icon={<IconPlug size={14} />}
              label={booking.hasPower ? 'Power Ready' : 'No Power'}
              color={booking.hasPower ? 'info' : 'warning'}
              variant="outlined"
            />
          </Stack>
          {booking.accessNotes && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Note: {booking.accessNotes}
            </Typography>
          )}
        </Box>

        {/* Assigned Worker & Lifecycle Actions */}
        <Box>
          <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, color: 'text.secondary', mb: 1 }}>
            DISPATCH & ACTIONS
          </Typography>
          <Box
            sx={{
              p: 1.75,
              borderRadius: '12px',
              border: `1px solid ${theme.palette.divider}`,
              mb: 1.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <IconUserCheck size={18} color={BRAND.gold} />
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Assigned Worker
                </Typography>
                <Typography fontWeight={700} fontSize="0.86rem">
                  {booking.status === 'OFFERED' && booking.activeRound
                    ? `Broadcast Round ${booking.activeRound.roundNumber} (${booking.activeRound.pendingCount} pending)`
                    : getWorkerName(booking.assignedWorkerId)}
                </Typography>
              </Box>
            </Box>
            {booking.actualWorkerId && (
              <Chip size="small" label={`Performed: ${getWorkerName(booking.actualWorkerId)}`} />
            )}
          </Box>

          {booking.status === 'OFFERED' && booking.activeRound && (
            <Stack spacing={0.75} sx={{ mb: 1.5 }}>
              {booking.activeRound.recipients.map((rec) => (
                <Box
                  key={rec.invitationId}
                  sx={{
                    px: 1.25,
                    py: 0.75,
                    borderRadius: '10px',
                    border: `1px solid ${theme.palette.divider}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                  }}
                >
                  <Typography fontSize="0.8rem" fontWeight={600}>
                    {rec.workerName}
                  </Typography>
                  <OfferOutcomeChip outcome={rec.outcome} />
                </Box>
              ))}
            </Stack>
          )}

          {checklist.length > 0 && (
            <Box sx={{ mb: 1.5, p: 1.5, borderRadius: '12px', border: `1px solid ${theme.palette.divider}` }}>
              <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: 'text.secondary', mb: 0.75 }}>
                PACKAGE CHECKLIST ({completedChecks}/{checklist.length} DONE)
              </Typography>
              <Stack spacing={0.5}>
                {checklist.map((item) => (
                  <Box key={item.id} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <IconCheck size={14} color={item.completed ? '#0F764D' : '#94A3B8'} />
                    <Typography fontSize="0.79rem" color={item.completed ? 'text.primary' : 'text.secondary'}>
                      {item.label}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </Box>
          )}

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {canAssign && (
              <Button variant="contained" size="small" onClick={() => onAssign(booking, false)}>
                Broadcast Offer
              </Button>
            )}
            {booking.status === 'OFFERED' && (
              <Button
                variant="outlined"
                size="small"
                color="warning"
                disabled={withdrawRound.isPending}
                onClick={() => withdrawRound.mutate({ bookingId: booking.id, reason: 'Withdrawn by admin' })}
              >
                Withdraw Round
              </Button>
            )}
            {canReassign && (
              <Button variant="contained" size="small" onClick={() => onAssign(booking, true)}>
                Reassign
              </Button>
            )}
            {canPay && (
              <Button
                variant="outlined"
                size="small"
                startIcon={<IconReceiptRupee size={16} />}
                onClick={() => onConfirmPayment(booking)}
              >
                Confirm Payment
              </Button>
            )}
            {canReschedule && (
              <Button
                variant="outlined"
                size="small"
                startIcon={<IconCalendarEvent size={16} />}
                onClick={() => onReschedule(booking)}
              >
                Reschedule
              </Button>
            )}
            {canCancel && (
              <Button
                variant="outlined"
                size="small"
                color="error"
                onClick={() => onCancel(booking)}
              >
                Cancel
              </Button>
            )}
          </Stack>
        </Box>

        {/* Offer Attempts */}
        <Box>
          <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, color: 'text.secondary', mb: 1 }}>
            ASSIGNMENT OFFER ATTEMPTS ({booking.attempts.length})
          </Typography>
          {booking.attempts.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No offers sent yet.
            </Typography>
          ) : (
            <Stack spacing={1}>
              {booking.attempts.map((att) => (
                <Box
                  key={att.id}
                  sx={{
                    p: 1.25,
                    borderRadius: '10px',
                    border: `1px solid ${theme.palette.divider}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                  }}
                >
                  <Box>
                    <Typography fontWeight={600} fontSize="0.82rem">
                      {getWorkerName(att.workerId)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Sent {formatIstTimeFromIso(att.sentAtIso)}
                      {att.reason ? ` · ${att.reason}` : ''}
                    </Typography>
                  </Box>
                  <OfferOutcomeChip outcome={att.outcome} />
                </Box>
              ))}
            </Stack>
          )}
        </Box>

        {/* Audit Event Timeline */}
        <Box>
          <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, color: 'text.secondary', mb: 1.25 }}>
            COMPLETE BOOKING HISTORY
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pl: 0.75 }}>
            {[...booking.events].reverse().map((ev, i) => (
              <Box key={ev.id} sx={{ display: 'flex', gap: 1.5, position: 'relative' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Box
                    sx={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      mt: 0.5,
                      bgcolor:
                        ev.tone === 'success'
                          ? '#0F764D'
                          : ev.tone === 'error'
                            ? '#B93A22'
                            : ev.tone === 'warning'
                              ? '#E5A000'
                              : ev.tone === 'gold'
                                ? BRAND.gold
                                : ev.tone === 'info'
                                  ? '#00679F'
                                  : '#94A3B8',
                      flexShrink: 0,
                    }}
                  />
                  {i < booking.events.length - 1 && (
                    <Box sx={{ width: 1.5, flex: 1, bgcolor: theme.palette.divider, mt: 0.5 }} />
                  )}
                </Box>
                <Box sx={{ pb: 1 }}>
                  <Typography fontSize="0.82rem" fontWeight={600}>
                    {ev.action}
                  </Typography>
                  {ev.detail && (
                    <Typography variant="caption" color="text.secondary" display="block">
                      {ev.detail}
                    </Typography>
                  )}
                  <Typography sx={{ fontSize: '0.68rem', color: 'text.disabled', display: 'flex', alignItems: 'center', gap: 0.4, mt: 0.2 }}>
                    <IconClock size={11} /> {ev.actor} · {formatIstTimeFromIso(ev.timestampIso)}
                  </Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    </Drawer>
  );
};
