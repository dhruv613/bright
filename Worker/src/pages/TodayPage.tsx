import React from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Stack,
  Typography,
} from '@mui/material';
import { IconArrowRight, IconBolt, IconCalendarEvent, IconClock, IconMapPin } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { useWorkerJobs, useWorkerOffers, useWorkerProfile } from '@/hooks/useWorkerData';
import { formatInrPaise, formatIstDate, getVehicleLabel } from '@/utils/workerFormat';
import { StatusPill } from '@/components/StatusPill';

export const TodayPage: React.FC = () => {
  const { data: profile } = useWorkerProfile();
  const { data: jobsData, isLoading: jobsLoading, isError: jobsErr } = useWorkerJobs();
  const { data: offersData } = useWorkerOffers();

  const jobs = jobsData?.jobs ?? [];
  const offers = offersData?.offers ?? [];
  const activeVisit = jobs.find((j) => j.status === 'IN_PROGRESS' || j.status === 'EN_ROUTE') ?? jobs[0] ?? null;
  const urgentOffer = offers[0] ?? null;
  const restJobs = activeVisit ? jobs.filter((j) => j.id !== activeVisit.id) : [];

  return (
    <Box>
      <Box sx={{ mb: 2.5 }}>
        <Typography variant="h4">
          {profile ? `Hello, ${profile.name.split(' ')[0]}` : 'Today'}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {profile ? `${formatIstDate(profile.todayIst)} · Shift ${profile.shiftLabel} IST` : 'Loading your shift...'}
        </Typography>
      </Box>

      {offers.length > 0 && (
        <Alert
          severity="warning"
          icon={<IconBolt size={20} />}
          sx={{ mb: 2.5, borderRadius: '14px' }}
          action={
            <Button component={Link} to="/offers" color="inherit" size="small" variant="outlined">
              View Offers
            </Button>
          }
        >
          <strong>{offers.length} nearby offer(s)</strong> open right now — offered to other eligible workers too.
        </Alert>
      )}

      {jobsLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
          <CircularProgress />
        </Box>
      )}
      {jobsErr && (
        <Alert severity="error" sx={{ borderRadius: '14px' }}>
          Unable to load today&apos;s jobs. Pull to refresh or retry.
        </Alert>
      )}

      {!jobsLoading && !jobsErr && (
        <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 7fr) minmax(0, 5fr)' } }}>
          {/* Primary Focus Card */}
          <Card>
            <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
              {activeVisit ? (
                <>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
                    <Typography variant="overline" color="text.secondary" fontWeight={700}>
                      {activeVisit.status === 'IN_PROGRESS' ? 'ACTIVE WASH IN PROGRESS' : 'NEXT ASSIGNED VISIT'}
                    </Typography>
                    <StatusPill status={activeVisit.status} />
                  </Box>
                  <Typography variant="h5" fontWeight={800} sx={{ mb: 0.5 }}>
                    {activeVisit.id} · {activeVisit.serviceName}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
                    <IconMapPin size={15} /> {activeVisit.locality} · {getVehicleLabel(activeVisit.vehicleCategory)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 2.5 }}>
                    <IconClock size={15} /> {formatIstDate(activeVisit.bookingDate)} · {activeVisit.timeLabel} IST · {formatInrPaise(activeVisit.pricePaise)}
                  </Typography>
                  <Button
                    fullWidth
                    component={Link}
                    to={`/jobs/${activeVisit.id}`}
                    variant="contained"
                    size="large"
                    endIcon={<IconArrowRight size={18} />}
                    sx={{ minHeight: 48 }}
                  >
                    {activeVisit.status === 'CONFIRMED'
                      ? 'Open Visit & Start Travel'
                      : activeVisit.status === 'EN_ROUTE'
                        ? 'Open Visit & Start Wash'
                        : 'Resume Wash Checklist'}
                  </Button>
                </>
              ) : urgentOffer ? (
                <>
                  <Typography variant="overline" color="warning.main" fontWeight={700}>
                    MOST URGENT NEARBY OFFER
                  </Typography>
                  <Typography variant="h5" fontWeight={800} sx={{ mt: 0.5, mb: 0.5 }}>
                    {urgentOffer.serviceName} · {getVehicleLabel(urgentOffer.vehicleCategory)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                    {urgentOffer.locality} · {urgentOffer.timeLabel} IST ({urgentOffer.durationMinutes} min)
                  </Typography>
                  <Button
                    fullWidth
                    component={Link}
                    to="/offers"
                    variant="contained"
                    size="large"
                    endIcon={<IconArrowRight size={18} />}
                    sx={{ minHeight: 48 }}
                  >
                    Review & Respond
                  </Button>
                </>
              ) : (
                <Box sx={{ py: 4, textAlign: 'center' }}>
                  <IconCalendarEvent size={34} color="#94A3B8" />
                  <Typography variant="h6" sx={{ mt: 1 }}>You&apos;re all caught up</Typography>
                  <Typography variant="body2" color="text.secondary">
                    No active visits or pending offers right now.
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Today's Remaining Agenda + Quick Stats */}
          <Stack spacing={2.5}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1.5 }}>
              <Card>
                <CardContent sx={{ p: 2 }}>
                  <Typography variant="h4">{jobs.length}</Typography>
                  <Typography variant="caption" color="text.secondary">Assigned Visits</Typography>
                </CardContent>
              </Card>
              <Card>
                <CardContent sx={{ p: 2 }}>
                  <Typography variant="h4">{offers.length}</Typography>
                  <Typography variant="caption" color="text.secondary">Open Offers</Typography>
                </CardContent>
              </Card>
            </Box>

            <Card>
              <CardContent sx={{ p: 2.5 }}>
                <Typography variant="h6" sx={{ mb: 1.5 }}>Up Next</Typography>
                {restJobs.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    No additional visits queued.
                  </Typography>
                ) : (
                  <Stack spacing={1.25}>
                    {restJobs.map((j) => (
                      <Box
                        key={j.id}
                        component={Link}
                        to={`/jobs/${j.id}`}
                        sx={{
                          p: 1.5,
                          borderRadius: '12px',
                          border: '1px solid',
                          borderColor: 'divider',
                          textDecoration: 'none',
                          color: 'inherit',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 1,
                        }}
                      >
                        <Box>
                          <Typography fontWeight={700} fontSize="0.86rem">{j.id} · {j.serviceName}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {j.locality} · {j.timeLabel}
                          </Typography>
                        </Box>
                        <Chip size="small" label={formatIstDate(j.bookingDate)} />
                      </Box>
                    ))}
                  </Stack>
                )}
              </CardContent>
            </Card>
          </Stack>
        </Box>
      )}
    </Box>
  );
};
