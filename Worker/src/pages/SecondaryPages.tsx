import React, { useRef, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { IconCheck, IconPencil, IconTrash, IconX } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  WQK,
  useWorkerHistory,
  useWorkerJobs,
  useWorkerNotifications,
  useWorkerPaymentReports,
  useWorkerProfile,
} from '@/hooks/useWorkerData';
import { WorkerApiError, workerService } from '@/services/workerHttpService';
import { processAvatarFile } from '@/utils/avatarImage';
import { BRAND } from '@/theme/palette';
import { formatInrPaise, formatIstDate, getVehicleLabel } from '@/utils/workerFormat';
import { PaymentPill, StatusPill } from '@/components/StatusPill';

export const SchedulePage: React.FC = () => {
  const { data: profile } = useWorkerProfile();
  const { data: jobsData } = useWorkerJobs();
  const jobs = jobsData?.jobs ?? [];

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 0.5 }}>My Schedule</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
        Read-only shift hours, mapped areas, leave, and confirmed visits.
      </Typography>
      {profile && (
        <Card sx={{ mb: 2.5 }}>
          <CardContent>
            <Typography fontWeight={700}>Shift: {profile.shiftLabel} IST</Typography>
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
              {profile.serviceAreas.map((a) => (
                <Chip key={a.id} size="small" label={a.name} />
              ))}
            </Stack>
            {profile.leaves.length > 0 && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>APPROVED LEAVE</Typography>
                {profile.leaves.map((lv) => (
                  <Typography key={lv.id} variant="body2">
                    {formatIstDate(lv.startDate)} – {formatIstDate(lv.endDate)} ({lv.reason})
                  </Typography>
                ))}
              </Box>
            )}
          </CardContent>
        </Card>
      )}
      <Stack spacing={1.5}>
        {jobs.length === 0 ? (
          <Card><CardContent><Typography color="text.secondary">No upcoming confirmed visits.</Typography></CardContent></Card>
        ) : (
          jobs.map((j) => (
            <Card key={j.id}>
              <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                <Box>
                  <Typography fontWeight={700}>{j.id} · {j.serviceName} ({getVehicleLabel(j.vehicleCategory)})</Typography>
                  <Typography variant="body2" color="text.secondary">{formatIstDate(j.bookingDate)} · {j.timeLabel} IST · {j.locality}</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <StatusPill status={j.status} />
                  <Button component={Link} to={`/jobs/${j.id}`} size="small" variant="outlined">Open</Button>
                </Box>
              </CardContent>
            </Card>
          ))
        )}
      </Stack>
    </Box>
  );
};

export const HistoryPage: React.FC = () => {
  const { data } = useWorkerHistory();
  const rows = data?.history ?? [];

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 0.5 }}>Completed History</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
        Redacted summaries of washes you performed. Contact details are hidden after completion.
      </Typography>
      <Stack spacing={1.5}>
        {rows.length === 0 ? (
          <Card><CardContent><Typography color="text.secondary">No completed washes yet.</Typography></CardContent></Card>
        ) : (
          rows.map((j) => (
            <Card key={j.id}>
              <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
                <Box>
                  <Typography fontWeight={700}>{j.id} · {j.serviceName}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {formatIstDate(j.bookingDate)} · {j.locality} · {formatInrPaise(j.pricePaise)}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <PaymentPill status={j.paymentStatus} method={j.paymentMethod} />
                  {j.paymentStatus === 'UNPAID' && (
                    <Button component={Link} to={`/jobs/${j.id}`} size="small" variant="contained">
                      Report Payment
                    </Button>
                  )}
                </Box>
              </CardContent>
            </Card>
          ))
        )}
      </Stack>
    </Box>
  );
};

export const PaymentReportsPage: React.FC = () => {
  const { data } = useWorkerPaymentReports();
  const rows = data?.reports ?? [];

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 0.5 }}>Payment Reports</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
        Service amounts reported for Admin review. Only Admin confirmation marks a booking PAID.
      </Typography>
      <Stack spacing={1.5}>
        {rows.length === 0 ? (
          <Card><CardContent><Typography color="text.secondary">No payment reports submitted yet.</Typography></CardContent></Card>
        ) : (
          rows.map((r) => (
            <Card key={r.id}>
              <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                <Box>
                  <Typography fontWeight={700}>{r.bookingId} · {formatInrPaise(r.amountPaise)} ({r.method})</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {r.serviceName} · {r.locality} · {formatIstDate(r.bookingDate)}
                  </Typography>
                  {r.note && <Typography variant="caption" color="text.secondary">{r.note}</Typography>}
                </Box>
                <PaymentPill status={r.status === 'CONFIRMED' ? 'PAID' : 'PENDING_REVIEW'} method={r.method} />
              </CardContent>
            </Card>
          ))
        )}
      </Stack>
    </Box>
  );
};

export const NotificationsPage: React.FC = () => {
  const qc = useQueryClient();
  const { data } = useWorkerNotifications();
  const rows = data?.notifications ?? [];

  const markRead = async (id: string) => {
    await workerService.markNotificationRead(id);
    void qc.invalidateQueries({ queryKey: WQK.notifications });
  };

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 0.5 }}>Notifications</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
        Dispatch offers and schedule updates for your account.
      </Typography>
      <Stack spacing={1.25}>
        {rows.length === 0 ? (
          <Card><CardContent><Typography color="text.secondary">No notifications.</Typography></CardContent></Card>
        ) : (
          rows.map((n) => (
            <Card key={n.id} sx={{ opacity: n.read ? 0.72 : 1 }}>
              <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                <Box>
                  <Typography fontWeight={n.read ? 600 : 800}>{n.title}</Typography>
                  <Typography variant="body2" color="text.secondary">{n.subtitle}</Typography>
                </Box>
                {!n.read && (
                  <Button size="small" variant="outlined" onClick={() => void markRead(n.id)}>
                    Mark read
                  </Button>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </Stack>
    </Box>
  );
};

export const ProfilePage: React.FC = () => {
  const { data: p } = useWorkerProfile();
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [feedback, setFeedback] = useState<{ severity: 'success' | 'error'; message: string } | null>(null);

  if (!p) return null;

  const startEditingName = () => {
    setFeedback(null);
    setNameDraft(p.name);
    setEditingName(true);
  };

  const handleSaveName = async () => {
    setFeedback(null);
    const trimmed = nameDraft.trim();
    if (trimmed.length < 2) {
      setFeedback({ severity: 'error', message: 'Name must be at least 2 characters.' });
      return;
    }
    if (trimmed === p.name) {
      setEditingName(false);
      return;
    }
    setSavingName(true);
    try {
      await workerService.updateProfile({ name: trimmed });
      await qc.invalidateQueries({ queryKey: WQK.profile });
      setEditingName(false);
      setFeedback({ severity: 'success', message: 'Profile name updated.' });
    } catch (err) {
      setFeedback({
        severity: 'error',
        message: err instanceof WorkerApiError ? err.message : 'Could not update profile name.',
      });
    } finally {
      setSavingName(false);
    }
  };

  const handlePhotoSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setFeedback(null);
    setSavingPhoto(true);
    try {
      const dataUrl = await processAvatarFile(file);
      await workerService.updateProfile({ avatarUrl: dataUrl });
      await qc.invalidateQueries({ queryKey: WQK.profile });
      setFeedback({ severity: 'success', message: 'Profile photo updated.' });
    } catch (err) {
      setFeedback({
        severity: 'error',
        message: err instanceof Error ? err.message : 'Could not update profile photo.',
      });
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setFeedback(null);
    setSavingPhoto(true);
    try {
      await workerService.updateProfile({ avatarUrl: '' });
      await qc.invalidateQueries({ queryKey: WQK.profile });
      setFeedback({ severity: 'success', message: 'Profile photo removed.' });
    } catch (err) {
      setFeedback({
        severity: 'error',
        message: err instanceof WorkerApiError ? err.message : 'Could not remove photo.',
      });
    } finally {
      setSavingPhoto(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 640 }}>
      <Typography variant="h4" sx={{ mb: 2.5 }}>My Profile</Typography>
      <Card>
        <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={(e) => void handlePhotoSelected(e)}
          />

          {feedback && (
            <Alert severity={feedback.severity} onClose={() => setFeedback(null)} sx={{ mb: 2.5, borderRadius: 2 }}>
              {feedback.message}
            </Alert>
          )}

          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'center', sm: 'center' }, gap: 2.5, mb: 2.5 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <Box sx={{ position: 'relative', display: 'inline-flex' }}>
                <Avatar
                  src={p.avatarUrl || undefined}
                  alt={p.name}
                  sx={{
                    width: 84,
                    height: 84,
                    bgcolor: p.avatarColor,
                    color: p.avatarColor === BRAND.gold ? BRAND.black : '#FFFFFF',
                    fontSize: '1.5rem',
                    fontWeight: 800,
                    border: `3px solid ${BRAND.gold}`,
                  }}
                >
                  {p.avatarInitials}
                </Avatar>

                {savingPhoto && (
                  <Box
                    sx={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: '50%',
                      bgcolor: 'rgba(0,0,0,0.45)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <CircularProgress size={26} sx={{ color: BRAND.gold }} />
                  </Box>
                )}

                <Tooltip title="Change profile photo" arrow>
                  <IconButton
                    size="small"
                    aria-label="Change profile photo"
                    disabled={savingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    sx={{
                      position: 'absolute',
                      right: -2,
                      bottom: -2,
                      width: 32,
                      height: 32,
                      bgcolor: BRAND.gold,
                      color: BRAND.black,
                      border: '2px solid',
                      borderColor: 'background.paper',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                      '&:hover': { bgcolor: '#E5AD06' },
                    }}
                  >
                    <IconPencil size={15} stroke={2.1} />
                  </IconButton>
                </Tooltip>
              </Box>

              {p.avatarUrl && (
                <Button
                  size="small"
                  color="inherit"
                  startIcon={<IconTrash size={14} />}
                  disabled={savingPhoto}
                  onClick={() => void handleRemovePhoto()}
                  sx={{ mt: 0.75, fontSize: '0.74rem', color: 'text.secondary' }}
                >
                  Remove photo
                </Button>
              )}
            </Box>

            <Box sx={{ flex: 1, minWidth: 0, textAlign: { xs: 'center', sm: 'left' } }}>
              {editingName ? (
                <Stack direction="row" spacing={0.75} alignItems="center" justifyContent={{ xs: 'center', sm: 'flex-start' }} sx={{ mb: 0.5 }}>
                  <TextField
                    size="small"
                    label="Full Name"
                    autoFocus
                    value={nameDraft}
                    disabled={savingName}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleSaveName();
                      if (e.key === 'Escape') setEditingName(false);
                    }}
                    sx={{ maxWidth: 260 }}
                  />
                  <Tooltip title="Save name" arrow>
                    <IconButton
                      size="small"
                      color="success"
                      aria-label="Save profile name"
                      disabled={savingName || nameDraft.trim().length < 2}
                      onClick={() => void handleSaveName()}
                    >
                      <IconCheck size={18} />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Cancel" arrow>
                    <IconButton
                      size="small"
                      color="inherit"
                      aria-label="Cancel name edit"
                      disabled={savingName}
                      onClick={() => setEditingName(false)}
                    >
                      <IconX size={18} />
                    </IconButton>
                  </Tooltip>
                </Stack>
              ) : (
                <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                  <Typography variant="h5" fontWeight={700}>{p.name}</Typography>
                  <Tooltip title="Edit profile name" arrow>
                    <IconButton
                      size="small"
                      aria-label="Edit profile name"
                      onClick={startEditingName}
                      sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
                    >
                      <IconPencil size={17} stroke={1.9} />
                    </IconButton>
                  </Tooltip>
                </Box>
              )}
              <Typography variant="body2" color="text.secondary">{p.roleLabel}</Typography>
            </Box>
          </Box>

          <Divider sx={{ mb: 2 }} />

          <Stack spacing={1.25}>
            <Typography variant="body2"><strong>Email:</strong> {p.email}</Typography>
            <Typography variant="body2"><strong>Phone:</strong> {p.phone}</Typography>
            <Typography variant="body2"><strong>Shift:</strong> {p.shiftLabel} IST</Typography>
            <Typography variant="body2"><strong>Joined:</strong> {formatIstDate(p.joinedDate)}</Typography>
            {p.serviceAreas.length > 0 && (
              <Box sx={{ pt: 0.5 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700} display="block" sx={{ mb: 0.75 }}>
                  ASSIGNED AREAS
                </Typography>
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  {p.serviceAreas.map((area) => (
                    <Chip key={area.id} size="small" label={area.name} />
                  ))}
                </Stack>
              </Box>
            )}
            <Typography variant="caption" color="text.secondary" sx={{ pt: 1 }}>
              To update your shift, phone, or mapped areas, contact BRIGHT Admin at +91 91574 90456.
            </Typography>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
};
