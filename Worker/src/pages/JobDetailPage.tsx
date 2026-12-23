import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  LinearProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconCar,
  IconCheck,
  IconMapPin,
  IconNavigation,
  IconPhone,
  IconReceiptRupee,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { WQK, useWorkerJobDetail } from '@/hooks/useWorkerData';
import { WorkerApiError, workerService } from '@/services/workerHttpService';
import {
  buildDirectionsUrl,
  formatInrPaise,
  formatIstDate,
  getVehicleLabel,
  newIdemKey,
} from '@/utils/workerFormat';
import { PaymentPill, StatusPill } from '@/components/StatusPill';
import type { ActiveVisit, JobSummary, PaymentMethod } from '@/types/worker';

function isActiveVisit(data: ActiveVisit | JobSummary): data is ActiveVisit {
  return data.redacted === false;
}

const ISSUE_TYPES = [
  { value: 'NO_ACCESS', label: 'No parking / gate access' },
  { value: 'CUSTOMER_ABSENT', label: 'Customer absent' },
  { value: 'WEATHER', label: 'Poor weather' },
  { value: 'MISSING_UTILITIES', label: 'Missing water or power' },
  { value: 'OTHER', label: 'Other issue' },
];

export const JobDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, isError, error } = useWorkerJobDetail(id);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ severity: 'success' | 'error' | 'info' | 'warning'; message: string } | null>(null);
  const [serviceNotes, setServiceNotes] = useState('');
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueType, setIssueType] = useState('MISSING_UTILITIES');
  const [issueNote, setIssueNote] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [payNote, setPayNote] = useState('');

  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ py: 5 }}>
          <LinearProgress aria-label="Loading visit details" />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2, textAlign: 'center' }}>
            Loading visit details...
          </Typography>
        </CardContent>
      </Card>
    );
  }

  if (isError || !data) {
    const msg =
      error instanceof WorkerApiError
        ? error.message
        : 'This visit is unavailable or you no longer have access.';
    return (
      <Box>
        <Button startIcon={<IconArrowLeft size={16} />} component={Link} to="/" sx={{ mb: 2 }}>
          Back to Today
        </Button>
        <Alert severity="warning" sx={{ borderRadius: '14px' }}>
          {msg}
        </Alert>
      </Box>
    );
  }

  const refreshAll = () => {
    if (id) void qc.invalidateQueries({ queryKey: WQK.job(id) });
    void qc.invalidateQueries({ queryKey: WQK.jobs });
    void qc.invalidateQueries({ queryKey: WQK.history });
    void qc.invalidateQueries({ queryKey: WQK.payments });
  };

  // Post-completion redacted summary view (NO customer phone/address/notes!)
  if (!isActiveVisit(data)) {
    const handleReportPayment = async () => {
      if (!id) return;
      setBusy(true);
      setFeedback(null);
      try {
        await workerService.reportPayment(id, payMethod, payNote, newIdemKey('pay'));
        setPayOpen(false);
        setFeedback({
          severity: 'success',
          message: `Reported ${payMethod} (${formatInrPaise(data.pricePaise)}) for Admin review.`,
        });
        refreshAll();
      } catch (err) {
        setFeedback({ severity: 'error', message: err instanceof Error ? err.message : 'Unable to report payment.' });
      } finally {
        setBusy(false);
      }
    };

    return (
      <Box sx={{ maxWidth: 680 }}>
        <Button startIcon={<IconArrowLeft size={16} />} component={Link} to="/" sx={{ mb: 2 }}>
          Back to Today
        </Button>
        {feedback && <Alert severity={feedback.severity} sx={{ mb: 2, borderRadius: '14px' }}>{feedback.message}</Alert>}
        <Card>
          <CardContent sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
              <Typography variant="h4">{data.id} · Summary</Typography>
              <StatusPill status={data.status} />
            </Box>
            <Alert severity="success" sx={{ mb: 2.5, borderRadius: '12px' }}>
              Wash completed. Customer contact details have been cleared from this device.
            </Alert>
            <Stack spacing={1} sx={{ mb: 3 }}>
              <Typography variant="body2"><strong>Service:</strong> {data.serviceName} ({getVehicleLabel(data.vehicleCategory)})</Typography>
              <Typography variant="body2"><strong>Date:</strong> {formatIstDate(data.bookingDate)} · {data.timeLabel} IST</Typography>
              <Typography variant="body2"><strong>Area:</strong> {data.locality}</Typography>
              <Typography variant="body2"><strong>Agreed amount:</strong> {formatInrPaise(data.pricePaise)} (not worker wages)</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pt: 0.5 }}>
                <Typography variant="body2"><strong>Payment status:</strong></Typography>
                <PaymentPill status={data.paymentStatus} method={data.paymentMethod} />
              </Box>
            </Stack>

            {data.paymentStatus === 'UNPAID' && (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                <Button
                  variant="contained"
                  startIcon={<IconReceiptRupee size={18} />}
                  onClick={() => {
                    setPayMethod('UPI');
                    setPayOpen(true);
                  }}
                  sx={{ minHeight: 48 }}
                >
                  Report UPI
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<IconReceiptRupee size={18} />}
                  onClick={() => {
                    setPayMethod('CASH');
                    setPayOpen(true);
                  }}
                  sx={{ minHeight: 48 }}
                >
                  Report Cash
                </Button>
                <Button variant="text" onClick={() => navigate('/')} sx={{ minHeight: 48 }}>
                  Skip for now
                </Button>
              </Stack>
            )}
          </CardContent>
        </Card>

        <Dialog open={payOpen} onClose={() => setPayOpen(false)} maxWidth="xs" fullWidth>
          <DialogTitle sx={{ fontWeight: 700 }}>Report {payMethod} Collection</DialogTitle>
          <DialogContent>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Amount: <strong>{formatInrPaise(data.pricePaise)}</strong>. Admin must confirm before it counts as paid.
            </Typography>
            <TextField
              fullWidth
              size="small"
              label="Optional note / reference"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button variant="outlined" onClick={() => setPayOpen(false)}>Cancel</Button>
            <Button variant="contained" disabled={busy} onClick={() => void handleReportPayment()}>
              {busy ? 'Submitting...' : 'Submit for Review'}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    );
  }

  // Active visit view (full details permitted for assigned winner)
  const checklist = data.checklist;
  const doneCount = checklist.filter((c) => c.completed).length;
  const allChecked = checklist.length > 0 && doneCount === checklist.length;
  const progressPct = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0;

  const runStage = async (fn: () => Promise<ActiveVisit>, okMessage: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const updated = await fn();
      if (id) qc.setQueryData(WQK.job(id), updated);
      setFeedback({ severity: 'success', message: okMessage });
      refreshAll();
    } catch (err) {
      setFeedback({ severity: 'error', message: err instanceof Error ? err.message : 'Action failed.' });
      refreshAll();
    } finally {
      setBusy(false);
    }
  };

  const handleToggleChecklist = async (itemKey: string, nextVal: boolean) => {
    if (!id) return;
    setFeedback(null);
    try {
      await workerService.toggleChecklist(id, itemKey, nextVal);
      void qc.invalidateQueries({ queryKey: WQK.job(id) });
    } catch (err) {
      setFeedback({ severity: 'error', message: err instanceof Error ? err.message : 'Could not save checklist item.' });
    }
  };

  const handleFinish = async () => {
    if (!id || !allChecked) return;
    setBusy(true);
    setFeedback(null);
    try {
      const summary = await workerService.finishWash(id, serviceNotes, newIdemKey('finish'));
      // Immediately replace private visit cache with redacted summary!
      qc.setQueryData(WQK.job(id), summary);
      void qc.invalidateQueries({ queryKey: WQK.jobs });
      void qc.invalidateQueries({ queryKey: WQK.history });
    } catch (err) {
      setFeedback({ severity: 'error', message: err instanceof Error ? err.message : 'Could not finish wash.' });
      refreshAll();
    } finally {
      setBusy(false);
    }
  };

  const handleIssueSubmit = async () => {
    if (!id || !issueNote.trim()) return;
    setBusy(true);
    try {
      await workerService.createIssue(id, issueType, issueNote.trim());
      setIssueOpen(false);
      setIssueNote('');
      setFeedback({ severity: 'warning', message: 'Issue escalated to Admin dispatch.' });
      refreshAll();
    } catch (err) {
      setFeedback({ severity: 'error', message: err instanceof Error ? err.message : 'Could not report issue.' });
    } finally {
      setBusy(false);
    }
  };

  const directionsUrl = buildDirectionsUrl(data.address, data.locality, data.coordinates);

  return (
    <Box sx={{ pb: 11, maxWidth: 820 }}>
      <Button startIcon={<IconArrowLeft size={16} />} component={Link} to="/" sx={{ mb: 1.5 }}>
        Back to Today
      </Button>

      {feedback && (
        <Alert severity={feedback.severity} onClose={() => setFeedback(null)} sx={{ mb: 2, borderRadius: '14px' }}>
          {feedback.message}
        </Alert>
      )}

      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
            <Box>
              <Typography variant="h4">{data.id} · {data.serviceName}</Typography>
              <Typography variant="body2" color="text.secondary">
                {formatIstDate(data.bookingDate)} · {data.timeLabel} IST · {formatInrPaise(data.pricePaise)}
              </Typography>
            </Box>
            <StatusPill status={data.status} />
          </Box>

          <Divider sx={{ my: 1.75 }} />

          <Stack spacing={1.25}>
            <Typography fontWeight={700} fontSize="0.95rem">{data.customerName}</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <IconCar size={17} />
              <Typography variant="body2">{data.vehicleModel} ({getVehicleLabel(data.vehicleCategory)})</Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
              <IconMapPin size={17} style={{ marginTop: 2, flexShrink: 0 }} />
              <Typography variant="body2">
                {data.address}
                {data.landmark ? ` · ${data.landmark}` : ''}
                {data.pinCode ? ` — ${data.pinCode}` : ''}
              </Typography>
            </Box>
            {data.accessNotes && (
              <Alert severity="info" sx={{ borderRadius: '12px', py: 0.5 }}>
                <strong>Access notes:</strong> {data.accessNotes}
              </Alert>
            )}
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{ mt: 2.25 }}>
            <Button
              component="a"
              href={`tel:${data.customerPhone.replace(/\s+/g, '')}`}
              variant="outlined"
              startIcon={<IconPhone size={18} />}
              sx={{ minHeight: 46, flex: 1 }}
            >
              Call {data.customerPhone}
            </Button>
            <Button
              component="a"
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              variant="outlined"
              startIcon={<IconNavigation size={18} />}
              sx={{ minHeight: 46, flex: 1 }}
            >
              Open Directions
            </Button>
            <Button
              variant="outlined"
              color="error"
              startIcon={<IconAlertTriangle size={18} />}
              onClick={() => setIssueOpen(true)}
              sx={{ minHeight: 46 }}
            >
              Report Issue
            </Button>
          </Stack>
        </CardContent>
      </Card>

      {/* Open issues */}
      {data.issues.filter((i) => !i.resolved).map((iss) => (
        <Alert key={iss.id} severity="error" sx={{ mb: 2, borderRadius: '14px' }}>
          <strong>Open Issue ({iss.type.replace(/_/g, ' ')}):</strong> {iss.note}
        </Alert>
      ))}

      {/* Checklist Card */}
      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
            <Typography variant="h5">Package Checklist</Typography>
            <Typography fontWeight={700} fontSize="0.85rem">
              {doneCount} of {checklist.length} done
            </Typography>
          </Box>
          <LinearProgress
            aria-label="Checklist progress"
            variant="determinate"
            value={progressPct}
            sx={{ height: 8, borderRadius: 4, mb: 2 }}
          />
          {data.status !== 'IN_PROGRESS' && (
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
              Start the wash to check off required items.
            </Typography>
          )}
          <Stack spacing={0.5}>
            {checklist.map((item) => (
              <FormControlLabel
                key={item.itemKey}
                control={
                  <Checkbox
                    checked={item.completed}
                    disabled={data.status !== 'IN_PROGRESS'}
                    onChange={(e) => void handleToggleChecklist(item.itemKey, e.target.checked)}
                  />
                }
                label={item.label}
                sx={{ minHeight: 44 }}
              />
            ))}
          </Stack>

          {data.status === 'IN_PROGRESS' && (
            <TextField
              fullWidth
              multiline
              minRows={2}
              size="small"
              label="Optional service note"
              placeholder="e.g., Floor mats drying inside shade"
              value={serviceNotes}
              onChange={(e) => setServiceNotes(e.target.value)}
              sx={{ mt: 2 }}
            />
          )}
        </CardContent>
      </Card>

      {/* Sticky Bottom Primary Stage Action */}
      <Box
        sx={{
          position: 'fixed',
          left: { xs: 0, lg: 290 },
          right: 0,
          bottom: 0,
          p: 1.5,
          pb: 'calc(12px + env(safe-area-inset-bottom))',
          bgcolor: 'background.paper',
          borderTop: '1px solid',
          borderColor: 'divider',
          zIndex: 110,
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <Box sx={{ width: '100%', maxWidth: 820 }}>
          {data.status === 'CONFIRMED' && (
            <Button
              fullWidth
              variant="contained"
              size="large"
              disabled={busy}
              onClick={() => void runStage(() => workerService.startTravel(data.id), 'Travel started. Customer notified.')}
              sx={{ minHeight: 50, fontSize: '0.96rem' }}
            >
              {busy ? 'Updating...' : 'Start travel'}
            </Button>
          )}
          {data.status === 'EN_ROUTE' && (
            <Button
              fullWidth
              variant="contained"
              size="large"
              disabled={busy}
              onClick={() => void runStage(() => workerService.startWash(data.id), 'Wash started. Checklist unlocked.')}
              sx={{ minHeight: 50, fontSize: '0.96rem' }}
            >
              {busy ? 'Updating...' : 'Start wash'}
            </Button>
          )}
          {data.status === 'IN_PROGRESS' && (
            <Button
              fullWidth
              variant="contained"
              color="success"
              size="large"
              disabled={busy || !allChecked}
              startIcon={<IconCheck size={19} />}
              onClick={() => void handleFinish()}
              sx={{ minHeight: 50, fontSize: '0.96rem' }}
            >
              {busy
                ? 'Finishing...'
                : allChecked
                  ? 'Finish wash'
                  : `Complete checklist (${doneCount}/${checklist.length})`}
            </Button>
          )}
        </Box>
      </Box>

      {/* Report Issue Dialog */}
      <Dialog open={issueOpen} onClose={() => setIssueOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Report Visit Issue</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              select
              fullWidth
              size="small"
              label="Issue Type"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {ISSUE_TYPES.map((t) => (
                <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              multiline
              minRows={3}
              required
              size="small"
              label="Details for Admin Dispatch"
              value={issueNote}
              onChange={(e) => setIssueNote(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="outlined" onClick={() => setIssueOpen(false)}>Cancel</Button>
          <Button variant="contained" color="error" disabled={busy || !issueNote.trim()} onClick={() => void handleIssueSubmit()}>
            Send to Dispatch
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
