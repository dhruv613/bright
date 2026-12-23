import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import {
  IconBolt,
  IconCheck,
  IconClock,
  IconDroplet,
  IconMapPin,
  IconParking,
  IconPlug,
  IconUsers,
  IconX,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { WQK, useWorkerOffers } from '@/hooks/useWorkerData';
import { WorkerApiError, workerService } from '@/services/workerHttpService';
import {
  formatCountdown,
  formatIstDate,
  getVehicleLabel,
  mapOfferErrorMessage,
  newIdemKey,
} from '@/utils/workerFormat';
import { BRAND } from '@/theme/palette';
import type { WorkerOffer } from '@/types/worker';

const DECLINE_REASONS = ['Scheduling conflict', 'Travel distance', 'Equipment/battery low', 'Personal break'];

export const OffersPage: React.FC = () => {
  const isDark = useTheme().palette.mode === 'dark';
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useWorkerOffers();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ severity: 'success' | 'warning' | 'error' | 'info'; message: string } | null>(null);
  const [declineTarget, setDeclineTarget] = useState<WorkerOffer | null>(null);
  const [declineReason, setDeclineReason] = useState(DECLINE_REASONS[0]);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const handleAccept = async (offer: WorkerOffer) => {
    if (busyId) return;
    setBusyId(offer.invitationId);
    setFeedback(null);
    const key = newIdemKey('accept');
    try {
      const visit = await workerService.acceptOffer(offer.invitationId, key);
      qc.setQueryData(WQK.job(visit.id), visit);
      void qc.invalidateQueries({ queryKey: WQK.offers });
      void qc.invalidateQueries({ queryKey: WQK.jobs });
      void qc.invalidateQueries({ queryKey: WQK.notifications });
      navigate(`/jobs/${visit.id}`);
    } catch (err) {
      const code = err instanceof WorkerApiError ? err.code : undefined;
      const msg = mapOfferErrorMessage(code, err instanceof Error ? err.message : undefined);
      setFeedback({ severity: code === 'ALREADY_CLAIMED' ? 'info' : 'warning', message: msg });
      void qc.invalidateQueries({ queryKey: WQK.offers });
      void qc.invalidateQueries({ queryKey: WQK.jobs });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeclineSubmit = async () => {
    if (!declineTarget || !declineReason.trim()) return;
    setBusyId(declineTarget.invitationId);
    setFeedback(null);
    try {
      await workerService.declineOffer(declineTarget.invitationId, declineReason.trim());
      setFeedback({ severity: 'info', message: 'Offer declined. Other eligible workers can still accept.' });
      setDeclineTarget(null);
      void qc.invalidateQueries({ queryKey: WQK.offers });
    } catch (err) {
      const code = err instanceof WorkerApiError ? err.code : undefined;
      setFeedback({ severity: 'warning', message: mapOfferErrorMessage(code, err instanceof Error ? err.message : undefined) });
      setDeclineTarget(null);
      void qc.invalidateQueries({ queryKey: WQK.offers });
    } finally {
      setBusyId(null);
    }
  };

  const offers = data?.offers ?? [];

  return (
    <Box>
      <Box sx={{ mb: 2.5 }}>
        <Typography variant="h4">Nearby Offers</Typography>
        <Typography variant="body2" color="text.secondary">
          Customer phone, exact address, and notes stay hidden until you win the wash.
        </Typography>
      </Box>

      {feedback && (
        <Alert severity={feedback.severity} onClose={() => setFeedback(null)} sx={{ mb: 2.5, borderRadius: '14px' }}>
          {feedback.message}
        </Alert>
      )}

      {isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      )}

      {isError && (
        <Alert
          severity="error"
          sx={{ borderRadius: '14px' }}
          action={<Button color="inherit" size="small" onClick={() => void refetch()}>Retry</Button>}
        >
          Unable to load nearby offers.
        </Alert>
      )}

      {!isLoading && !isError && offers.length === 0 && (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <IconBolt size={32} color="#94A3B8" />
            <Typography variant="h6" sx={{ mt: 1 }}>
              No nearby offers right now
            </Typography>
            <Typography variant="body2" color="text.secondary">
              New group offers for your mapped Mehsana areas appear here automatically.
            </Typography>
          </CardContent>
        </Card>
      )}

      <Stack spacing={2}>
        {offers.map((offer) => {
          const cd = formatCountdown(offer.expiresAtIso, nowMs);
          const isBusy = busyId === offer.invitationId;
          return (
            <Card
              key={offer.invitationId}
              sx={{
                border: `1.5px solid ${cd.urgent ? '#B93A22' : BRAND.gold}`,
                bgcolor: isDark ? 'rgba(255,193,7,0.05)' : '#FFFDF4',
              }}
            >
              <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.5, mb: 1.5, flexWrap: 'wrap' }}>
                  <Box>
                    <Chip
                      size="small"
                      icon={<IconUsers size={13} />}
                      label={offer.sharedOfferNotice}
                      sx={{
                        mb: 1,
                        bgcolor: isDark ? BRAND.goldSoftDark : BRAND.goldSoftLight,
                        color: isDark ? BRAND.gold : BRAND.goldReadableLight,
                        fontWeight: 700,
                      }}
                    />
                    <Typography variant="h5" fontWeight={800}>
                      {offer.serviceName} · {getVehicleLabel(offer.vehicleCategory)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.6, mt: 0.4, flexWrap: 'wrap' }}>
                      <IconMapPin size={15} /> {offer.locality} · <IconClock size={15} /> {formatIstDate(offer.bookingDate)} · {offer.timeLabel} IST ({offer.durationMinutes} min)
                    </Typography>
                  </Box>
                  <Chip
                    icon={<IconClock size={15} />}
                    label={cd.expired ? 'Expired' : `Respond in ${cd.label}`}
                    sx={{
                      bgcolor: cd.urgent ? '#FFEDE9' : BRAND.gold,
                      color: cd.urgent ? '#B93A22' : BRAND.black,
                      fontWeight: 800,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  />
                </Box>

                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
                  <Chip size="small" icon={<IconParking size={14} />} label={offer.hasParkingPermission ? 'Parking OK' : 'Check parking'} color={offer.hasParkingPermission ? 'success' : 'warning'} variant="outlined" />
                  <Chip size="small" icon={<IconDroplet size={14} />} label={offer.hasWater ? 'Water available' : 'Check water'} color={offer.hasWater ? 'info' : 'warning'} variant="outlined" />
                  <Chip size="small" icon={<IconPlug size={14} />} label={offer.hasPower ? 'Power available' : 'Check power'} color={offer.hasPower ? 'info' : 'warning'} variant="outlined" />
                </Stack>

                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr' }, gap: 1.25 }}>
                  <Button
                    variant="contained"
                    size="large"
                    disabled={isBusy || cd.expired || Boolean(busyId)}
                    startIcon={<IconCheck size={19} />}
                    onClick={() => void handleAccept(offer)}
                    sx={{ minHeight: 48, fontSize: '0.95rem' }}
                  >
                    {isBusy ? 'Checking availability…' : 'Accept wash'}
                  </Button>
                  <Button
                    variant="outlined"
                    size="large"
                    disabled={isBusy || Boolean(busyId)}
                    startIcon={<IconX size={18} />}
                    onClick={() => {
                      setDeclineReason(DECLINE_REASONS[0]);
                      setDeclineTarget(offer);
                    }}
                    sx={{ minHeight: 48 }}
                  >
                    Decline
                  </Button>
                </Box>
              </CardContent>
            </Card>
          );
        })}
      </Stack>

      <Dialog open={Boolean(declineTarget)} onClose={() => setDeclineTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Decline offer?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Only your invitation closes. Other eligible nearby workers can still accept.
          </Typography>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
            {DECLINE_REASONS.map((r) => (
              <Chip
                key={r}
                label={r}
                onClick={() => setDeclineReason(r)}
                color={declineReason === r ? 'primary' : 'default'}
                variant={declineReason === r ? 'filled' : 'outlined'}
              />
            ))}
          </Stack>
          <TextField
            fullWidth
            size="small"
            label="Reason"
            value={declineReason}
            onChange={(e) => setDeclineReason(e.target.value)}
            required
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="outlined" onClick={() => setDeclineTarget(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            disabled={!declineReason.trim() || Boolean(busyId)}
            onClick={() => void handleDeclineSubmit()}
          >
            Confirm Decline
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
