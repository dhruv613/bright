import React from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  Typography,
} from '@mui/material';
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
import { workerService } from '@/services/workerHttpService';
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
  if (!p) return null;

  return (
    <Box sx={{ maxWidth: 640 }}>
      <Typography variant="h4" sx={{ mb: 2.5 }}>My Profile</Typography>
      <Card>
        <CardContent>
          <Stack spacing={1.25}>
            <Typography variant="h5">{p.name}</Typography>
            <Typography variant="body2" color="text.secondary">{p.roleLabel}</Typography>
            <Typography variant="body2"><strong>Email:</strong> {p.email}</Typography>
            <Typography variant="body2"><strong>Phone:</strong> {p.phone}</Typography>
            <Typography variant="body2"><strong>Shift:</strong> {p.shiftLabel} IST</Typography>
            <Typography variant="body2"><strong>Joined:</strong> {formatIstDate(p.joinedDate)}</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ pt: 1 }}>
              To update your shift, phone, or mapped areas, contact BRIGHT Admin at +91 91574 90456.
            </Typography>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
};
