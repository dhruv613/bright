import React, { useEffect, useState } from 'react';
import { Avatar, Box, Button, Chip, Typography, useTheme } from '@mui/material';
import {
  IconAlertTriangle,
  IconClock,
  IconReceiptRupee,
  IconUserPlus,
  IconRefresh,
} from '@tabler/icons-react';
import type { Booking, Worker } from '@/types';
import { AppCard } from '@/components/common/AppCard';
import { formatCountdown, formatInr, formatSlotTime } from '@/utils/format';
import { BRAND } from '@/theme/palette';

interface AttentionQueueCardProps {
  bookings: Booking[];
  workers: Worker[];
  onOpenBooking: (b: Booking) => void;
  onAssign: (b: Booking) => void;
  onConfirmPayment: (b: Booking) => void;
}

export const AttentionQueueCard: React.FC<AttentionQueueCardProps> = ({
  bookings,
  workers,
  onOpenBooking,
  onAssign,
  onConfirmPayment,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const attentionItems = bookings
    .filter(
      (b) =>
        b.status === 'REQUESTED' ||
        b.status === 'OFFERED' ||
        (b.issueReport && !b.issueReport.resolved) ||
        b.paymentStatus === 'PENDING_REVIEW',
    )
    .sort((a, b) => {
      const priority = (x: Booking) => {
        if (x.issueReport && !x.issueReport.resolved) return 0;
        if (x.status === 'REQUESTED' && x.attempts.length > 0) return 1;
        if (x.status === 'OFFERED') return 2;
        if (x.status === 'REQUESTED') return 3;
        return 4;
      };
      return priority(a) - priority(b) || a.slotMinutes - b.slotMinutes;
    });

  const getWorkerName = (id?: string | null) =>
    workers.find((w) => w.id === id)?.name ?? 'Worker';

  return (
    <AppCard
      title="Bookings Requiring Immediate Attention"
      subtitle="Action unassigned requests, expiring offers, payment reviews, and escalated site issues first"
      action={
        <Chip
          label={`${attentionItems.length} action${attentionItems.length === 1 ? '' : 's'} pending`}
          size="small"
          sx={{
            bgcolor:
              attentionItems.length > 0
                ? isDark
                  ? 'rgba(255, 193, 7, 0.16)'
                  : '#FFF6D6'
                : isDark
                  ? 'rgba(52, 211, 153, 0.16)'
                  : '#DFFFF3',
            color:
              attentionItems.length > 0
                ? isDark
                  ? BRAND.gold
                  : '#855C00'
                : '#0F764D',
            fontWeight: 700,
          }}
        />
      }
    >
      {attentionItems.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
          All bookings are assigned and clear right now.
        </Typography>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: {
              xs: '1fr',
              md: 'repeat(2, minmax(0, 1fr))',
            },
          }}
        >
          {attentionItems.map((b) => {
            const hasIssue = Boolean(b.issueReport && !b.issueReport.resolved);
            const hasExpired =
              b.status === 'REQUESTED' &&
              b.attempts.some((a) => a.outcome === 'TIMED_OUT' || a.outcome === 'DECLINED');
            const isOffered = b.status === 'OFFERED' && b.activeOffer;
            const countdown = isOffered ? formatCountdown(b.activeOffer!.expiresAtIso, nowMs) : null;
            const isPaymentReview = b.paymentStatus === 'PENDING_REVIEW';

            const visual = hasIssue
              ? {
                  icon: <IconAlertTriangle size={18} />,
                  bg: isDark ? 'rgba(251,113,133,0.16)' : '#FFEDE9',
                  fg: isDark ? '#FDA4AF' : '#B93A22',
                  tag: 'Issue Escalated',
                }
              : isPaymentReview
                ? {
                    icon: <IconReceiptRupee size={18} />,
                    bg: isDark ? 'rgba(52,211,153,0.16)' : '#DFFFF3',
                    fg: isDark ? '#6EE7B7' : '#0F764D',
                    tag: 'Payment Review',
                  }
                : isOffered
                  ? {
                      icon: <IconClock size={18} />,
                      bg: isDark ? 'rgba(255,193,7,0.18)' : '#FFF6D6',
                      fg: isDark ? BRAND.gold : '#855C00',
                      tag: `Offer · ${countdown?.label ?? ''}`,
                    }
                  : hasExpired
                    ? {
                        icon: <IconRefresh size={18} />,
                        bg: isDark ? 'rgba(251,146,60,0.18)' : '#FFF1E6',
                        fg: isDark ? '#FDBA74' : '#C2410C',
                        tag: 'Expired / Declined',
                      }
                    : {
                        icon: <IconUserPlus size={18} />,
                        bg: isDark ? 'rgba(96,165,250,0.16)' : '#E5F3FB',
                        fg: isDark ? '#93C5FD' : '#00679F',
                        tag: 'Unassigned',
                      };

            return (
              <Box
                key={b.id}
                sx={{
                  p: 1.75,
                  borderRadius: '14px',
                  border: `1px solid ${theme.palette.divider}`,
                  bgcolor: isDark ? 'rgba(255,255,255,0.02)' : '#FAFBFD',
                  display: 'flex',
                  flexDirection: { xs: 'column', sm: 'row' },
                  alignItems: { xs: 'flex-start', sm: 'center' },
                  justifyContent: 'space-between',
                  gap: 1.5,
                  transition: 'border-color 160ms ease, background-color 160ms ease',
                  '&:hover': {
                    borderColor: BRAND.gold,
                    bgcolor: isDark ? 'rgba(255,193,7,0.04)' : '#FFFDF6',
                  },
                }}
              >
                <Box
                  onClick={() => onOpenBooking(b)}
                  sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, minWidth: 0, cursor: 'pointer', flex: 1 }}
                >
                  <Avatar sx={{ width: 40, height: 40, bgcolor: visual.bg, color: visual.fg, borderRadius: '12px', flexShrink: 0 }}>
                    {visual.icon}
                  </Avatar>
                  <Box sx={{ minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                      <Typography fontWeight={700} fontSize="0.86rem">
                        {b.id} · {b.customerName}
                      </Typography>
                      <Box
                        component="span"
                        sx={{
                          px: 0.9,
                          py: 0.15,
                          borderRadius: '999px',
                          fontSize: '0.67rem',
                          fontWeight: 700,
                          bgcolor: visual.bg,
                          color: visual.fg,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {visual.tag}
                      </Box>
                    </Box>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
                      {b.serviceName} · {b.vehicleModel} · {b.locality} · {formatSlotTime(b.slotMinutes)}
                    </Typography>
                    <Typography sx={{ fontSize: '0.73rem', color: 'text.secondary', mt: 0.2 }}>
                      {hasIssue
                        ? b.issueReport?.note
                        : isOffered && b.activeOffer
                          ? `Sent to ${getWorkerName(b.activeOffer.workerId)} — awaiting reply`
                          : isPaymentReview
                            ? `Worker reported ${b.paymentMethod} ${formatInr(b.amountInr)} — confirm receipt`
                            : b.accessUncertain
                              ? 'Flagged: check parking/water/power before sending worker'
                              : hasExpired
                                ? 'Previous offer closed — assign another eligible worker'
                                : `Demo snapshot ${formatInr(b.amountInr)} — ready for dispatch`}
                    </Typography>
                  </Box>
                </Box>

                <Box sx={{ flexShrink: 0, width: { xs: '100%', sm: 'auto' } }}>
                  {hasIssue ? (
                    <Button fullWidth size="small" variant="outlined" color="error" onClick={() => onOpenBooking(b)}>
                      Inspect
                    </Button>
                  ) : isPaymentReview ? (
                    <Button fullWidth size="small" variant="contained" onClick={() => onConfirmPayment(b)}>
                      Confirm Paid
                    </Button>
                  ) : isOffered ? (
                    <Button fullWidth size="small" variant="outlined" onClick={() => onOpenBooking(b)}>
                      Track Offer
                    </Button>
                  ) : (
                    <Button fullWidth size="small" variant="contained" onClick={() => onAssign(b)}>
                      {hasExpired ? 'Re-offer' : 'Assign'}
                    </Button>
                  )}
                </Box>
              </Box>
            );
          })}
        </Box>
      )}
    </AppCard>
  );
};
