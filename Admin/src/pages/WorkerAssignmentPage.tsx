import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Stack,
  Typography,
  useTheme,
} from '@mui/material';
import { IconBan, IconClock, IconMapPin, IconRefresh, IconUsers } from '@tabler/icons-react';
import {
  useBookings,
  useSettings,
  useWithdrawOfferRound,
  useWorkers,
} from '@/hooks/useAdminData';
import type { Booking } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';
import { OfferOutcomeChip } from '@/components/common/StatusChip';
import { AssignWorkerDialog } from '@/components/bookings/AssignWorkerDialog';
import { formatCountdown, formatInr, formatIstDate, formatSlotTime } from '@/utils/format';
import { BRAND } from '@/theme/palette';

export const WorkerAssignmentPage: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { data: bookings = [] } = useBookings();
  const { data: workers = [] } = useWorkers();
  const { data: settings } = useSettings();
  const withdrawRound = useWithdrawOfferRound();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [assignTarget, setAssignTarget] = useState<Booking | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const unassignedQueue = bookings
    .filter((b) => b.status === 'REQUESTED')
    .sort((a, b) => a.bookingDate.localeCompare(b.bookingDate) || a.slotMinutes - b.slotMinutes);

  const activeRounds = bookings.filter((b) => b.status === 'OFFERED' && (b.activeRound || b.activeOffer));

  const recentAttempts = bookings
    .flatMap((b) => b.attempts.map((a) => ({ ...a, bookingId: b.id, locality: b.locality })))
    .sort((a, b) => b.sentAtIso.localeCompare(a.sentAtIso))
    .slice(0, 12);

  const getWorkerName = (id: string) => workers.find((w) => w.id === id)?.name ?? id;

  return (
    <Box>
      <PageHeader
        title="Worker Assignment"
        subtitle="Shared nearby-worker broadcast rounds — first valid acceptance committed by PostgreSQL wins"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Worker Assignment' }]}
      />

      <Alert severity="info" icon={<IconUsers size={18} />} sx={{ mb: 3, borderRadius: '14px' }}>
        <strong>Shared Dispatch Rule:</strong> One active round goes to all eligible nearby workers
        with a shared <strong>{settings?.offerExpiryMinutes ?? 10}-minute</strong> window. Pending
        invitations do not block worker calendars. Workers respond live from the Worker panel.
      </Alert>

      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) minmax(0, 1fr)' },
          mb: 3,
        }}
      >
        {/* Unassigned Queue */}
        <AppCard
          title={`Unassigned Queue (${unassignedQueue.length})`}
          subtitle="Bookings ready to broadcast to eligible nearby workers"
        >
          {unassignedQueue.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
              Dispatch queue is clear!
            </Typography>
          ) : (
            <Stack spacing={1.75}>
              {unassignedQueue.map((b) => {
                const returned = b.attempts.length > 0 || Boolean(b.needsReassignment);
                return (
                  <Box
                    key={b.id}
                    sx={{
                      p: 2,
                      borderRadius: '14px',
                      border: `1px solid ${returned ? (isDark ? 'rgba(251,146,60,0.45)' : '#FDBA74') : theme.palette.divider}`,
                      bgcolor: returned ? (isDark ? 'rgba(251,146,60,0.06)' : '#FFF7ED') : 'transparent',
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                          <Typography fontWeight={700} fontSize="0.92rem">
                            {b.id} · {b.customerName}
                          </Typography>
                          {returned && (
                            <Chip
                              size="small"
                              icon={<IconRefresh size={13} />}
                              label="Returned to Queue"
                              color="warning"
                              sx={{ height: 21, fontSize: '0.68rem', fontWeight: 700 }}
                            />
                          )}
                        </Box>
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.35 }}>
                          {b.vehicleModel} · {b.serviceName} ({b.durationMinutes}m) · {formatInr(b.amountInr)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.25 }}>
                          <IconMapPin size={13} /> {b.locality} · <IconClock size={13} /> {formatIstDate(b.bookingDate)} {formatSlotTime(b.slotMinutes)}
                        </Typography>
                      </Box>
                      <Button variant="contained" size="small" onClick={() => setAssignTarget(b)}>
                        {returned ? 'Rebroadcast' : 'Broadcast Offer'}
                      </Button>
                    </Box>

                    {b.accessUncertain && (
                      <Typography sx={{ fontSize: '0.73rem', color: 'warning.main', fontWeight: 600, mt: 1 }}>
                        ⚠ Check parking/water/power permission before sending workers
                      </Typography>
                    )}
                    {b.attempts.length > 0 && (
                      <Box sx={{ mt: 1.25, display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                        {b.attempts.slice(0, 6).map((att) => (
                          <Chip
                            key={att.id}
                            size="small"
                            variant="outlined"
                            label={`${att.workerName ?? getWorkerName(att.workerId)}: ${att.outcome.replace(/_/g, ' ')}`}
                            sx={{ fontSize: '0.68rem' }}
                          />
                        ))}
                      </Box>
                    )}
                  </Box>
                );
              })}
            </Stack>
          )}
        </AppCard>

        {/* Active Shared Rounds with Live Server Countdown */}
        <AppCard
          title={`Active Dispatch Rounds (${activeRounds.length})`}
          subtitle="Live recipient responses — waiting for first valid worker acceptance"
        >
          {activeRounds.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
              No dispatch rounds are currently open.
            </Typography>
          ) : (
            <Stack spacing={1.75}>
              {activeRounds.map((b) => {
                const round = b.activeRound;
                const expiresAt = round?.expiresAtIso ?? b.activeOffer?.expiresAtIso ?? '';
                const cd = formatCountdown(expiresAt, nowMs);
                return (
                  <Box
                    key={b.id}
                    sx={{
                      p: 2,
                      borderRadius: '14px',
                      border: `1.5px solid ${BRAND.gold}`,
                      bgcolor: isDark ? 'rgba(255,193,7,0.06)' : '#FFFDF2',
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1, mb: 1.25 }}>
                      <Box>
                        <Typography fontWeight={700} fontSize="0.92rem">
                          {b.id} · Round {round?.roundNumber ?? 1}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block">
                          {b.serviceName} · {b.locality} · {formatIstDate(b.bookingDate)} {formatSlotTime(b.slotMinutes)}
                        </Typography>
                        {round && (
                          <Typography variant="caption" color="text.secondary">
                            {round.recipientCount} invited · {round.pendingCount} pending · {round.declinedCount} declined
                          </Typography>
                        )}
                      </Box>
                      <Chip
                        icon={<IconClock size={14} />}
                        label={cd.label}
                        sx={{
                          bgcolor: cd.urgent ? '#FFEDE9' : BRAND.gold,
                          color: cd.urgent ? '#B93A22' : BRAND.black,
                          fontWeight: 800,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      />
                    </Box>

                    {round && (
                      <Stack spacing={0.75} sx={{ mb: 1.5 }}>
                        {round.recipients.map((rec) => (
                          <Box
                            key={rec.invitationId}
                            sx={{
                              px: 1.25,
                              py: 0.75,
                              borderRadius: '10px',
                              border: `1px solid ${theme.palette.divider}`,
                              bgcolor: theme.palette.background.paper,
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 1,
                            }}
                          >
                            <Box sx={{ minWidth: 0 }}>
                              <Typography fontSize="0.82rem" fontWeight={600}>
                                {rec.workerName}
                              </Typography>
                              {rec.reason && (
                                <Typography variant="caption" color="text.secondary" noWrap>
                                  {rec.reason}
                                </Typography>
                              )}
                            </Box>
                            <OfferOutcomeChip outcome={rec.outcome} />
                          </Box>
                        ))}
                      </Stack>
                    )}

                    <Button
                      size="small"
                      variant="outlined"
                      color="warning"
                      startIcon={<IconBan size={15} />}
                      disabled={withdrawRound.isPending}
                      onClick={() => withdrawRound.mutate({ bookingId: b.id, reason: 'Withdrawn by dispatcher' })}
                    >
                      Withdraw Round
                    </Button>
                  </Box>
                );
              })}
            </Stack>
          )}
        </AppCard>
      </Box>

      {/* Offer Attempt Log */}
      <AppCard title="Recent Invitation Outcomes" subtitle="ACCEPTED, DECLINED, TIMED OUT, WITHDRAWN, and TAKEN BY OTHER are preserved separately">
        <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } }}>
          {recentAttempts.map((att) => (
            <Box
              key={att.id}
              sx={{
                p: 1.5,
                borderRadius: '12px',
                border: `1px solid ${theme.palette.divider}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 0.5,
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                <Typography fontWeight={700} fontSize="0.82rem">
                  {att.bookingId}
                </Typography>
                <OfferOutcomeChip outcome={att.outcome} />
              </Box>
              <Typography fontSize="0.8rem" fontWeight={600}>
                {att.workerName ?? getWorkerName(att.workerId)}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap>
                {att.reason || att.locality}
              </Typography>
            </Box>
          ))}
        </Box>
      </AppCard>

      <AssignWorkerDialog
        open={Boolean(assignTarget)}
        booking={assignTarget}
        workers={workers}
        allBookings={bookings}
        bufferMinutes={settings?.travelBufferMinutes ?? 20}
        onClose={() => setAssignTarget(null)}
      />
    </Box>
  );
};
