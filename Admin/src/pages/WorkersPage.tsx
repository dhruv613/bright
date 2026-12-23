import React, { useMemo, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import {
  IconCalendarOff,
  IconEdit,
  IconPlus,
  IconPower,
  IconTrash,
} from '@tabler/icons-react';
import {
  useAddWorkerLeave,
  useBookings,
  useRemoveWorkerLeave,
  useSaveWorker,
  useServiceAreas,
  useToggleWorkerActive,
  useWorkers,
} from '@/hooks/useAdminData';
import type { Worker } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  DEMO_TODAY_IST,
  formatInr,
  formatIstDate,
  formatSlotTime,
  inputTimeToMinutes,
  minutesToInputTime,
} from '@/utils/format';
import { getWorkerLiveStatus } from '@/utils/eligibility';
import { BRAND } from '@/theme/palette';

const AVATAR_COLORS = ['#FFC107', '#00679F', '#0F764D', '#7C3AED', '#B93A22', '#0891B2'];

export const WorkersPage: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { data: workers = [] } = useWorkers();
  const { data: bookings = [] } = useBookings();
  const { data: areas = [] } = useServiceAreas();

  const saveWorker = useSaveWorker();
  const toggleActive = useToggleWorkerActive();
  const addLeave = useAddWorkerLeave();
  const removeLeave = useRemoveWorkerLeave();

  const [editTarget, setEditTarget] = useState<Partial<Worker> | null>(null);
  const [leaveWorker, setLeaveWorker] = useState<Worker | null>(null);
  const [toggleTarget, setToggleTarget] = useState<Worker | null>(null);

  const [leaveStart, setLeaveStart] = useState(DEMO_TODAY_IST);
  const [leaveEnd, setLeaveEnd] = useState(DEMO_TODAY_IST);
  const [leaveReason, setLeaveReason] = useState('');

  const [formState, setFormState] = useState({
    name: '',
    phone: '',
    roleLabel: 'Doorstep Wash Specialist',
    shiftStart: '08:00',
    shiftEnd: '17:00',
    avatarColor: '#FFC107',
    serviceAreas: [] as string[],
  });

  const openEditModal = (worker?: Worker) => {
    if (worker) {
      setEditTarget(worker);
      setFormState({
        name: worker.name,
        phone: worker.phone,
        roleLabel: worker.roleLabel,
        shiftStart: minutesToInputTime(worker.shiftStartMinutes),
        shiftEnd: minutesToInputTime(worker.shiftEndMinutes),
        avatarColor: worker.avatarColor,
        serviceAreas: worker.serviceAreas,
      });
    } else {
      setEditTarget({});
      setFormState({
        name: '',
        phone: '',
        roleLabel: 'Wash Associate',
        shiftStart: '08:00',
        shiftEnd: '17:00',
        avatarColor: AVATAR_COLORS[workers.length % AVATAR_COLORS.length],
        serviceAreas: areas.filter((a) => a.active).map((a) => a.name),
      });
    }
  };

  const handleSaveWorker = () => {
    const parts = formState.name.trim().split(/\s+/);
    const initials = parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : formState.name.slice(0, 2).toUpperCase();
    saveWorker.mutate(
      {
        id: editTarget?.id,
        name: formState.name.trim(),
        phone: formState.phone.trim(),
        roleLabel: formState.roleLabel.trim(),
        avatarInitials: initials,
        avatarColor: formState.avatarColor,
        shiftStartMinutes: inputTimeToMinutes(formState.shiftStart),
        shiftEndMinutes: inputTimeToMinutes(formState.shiftEnd),
        active: editTarget?.active ?? true,
        serviceAreas: formState.serviceAreas,
      },
      { onSuccess: () => setEditTarget(null) },
    );
  };

  const workerMetrics = useMemo(() => {
    const map = new Map<string, { assigned: number; accepted: number; declined: number; completed: number; collected: number }>();
    for (const w of workers) {
      const attempts = bookings.flatMap((b) => b.attempts.filter((a) => a.workerId === w.id));
      const completed = bookings.filter(
        (b) => b.status === 'COMPLETED' && (b.actualWorkerId ?? b.assignedWorkerId) === w.id,
      ).length;
      const collected = bookings
        .filter((b) => b.paymentStatus === 'PAID' && b.collectorWorkerId === w.id)
        .reduce((s, b) => s + b.amountInr, 0);
      map.set(w.id, {
        assigned: bookings.filter((b) => b.assignedWorkerId === w.id && ['CONFIRMED', 'EN_ROUTE', 'IN_PROGRESS'].includes(b.status)).length,
        accepted: attempts.filter((a) => a.outcome === 'ACCEPTED').length,
        declined: attempts.filter((a) => a.outcome === 'DECLINED' || a.outcome === 'TIMED_OUT').length,
        completed,
        collected,
      });
    }
    return map;
  }, [workers, bookings]);

  return (
    <Box>
      <PageHeader
        title="Workers"
        subtitle="Manage field staff profiles, shifts, leave dates, collections, and availability"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Workers' }]}
        action={
          <Button variant="contained" startIcon={<IconPlus size={17} />} onClick={() => openEditModal()}>
            Add Worker
          </Button>
        }
      />

      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
        }}
      >
        {workers.map((worker) => {
          const live = getWorkerLiveStatus(worker, bookings, DEMO_TODAY_IST);
          const m = workerMetrics.get(worker.id) ?? { assigned: 0, accepted: 0, declined: 0, completed: 0, collected: 0 };
          return (
            <AppCard key={worker.id} sx={{ opacity: worker.active ? 1 : 0.72 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.5, mb: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75 }}>
                  <Avatar
                    sx={{
                      width: 52,
                      height: 52,
                      bgcolor: worker.avatarColor,
                      color: worker.avatarColor === BRAND.gold ? BRAND.black : '#FFFFFF',
                      fontWeight: 800,
                    }}
                  >
                    {worker.avatarInitials}
                  </Avatar>
                  <Box>
                    <Typography variant="h6" fontWeight={700}>
                      {worker.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {worker.roleLabel} · {worker.phone}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Shift: {formatSlotTime(worker.shiftStartMinutes)} – {formatSlotTime(worker.shiftEndMinutes)} IST
                    </Typography>
                  </Box>
                </Box>
                <Chip
                  size="small"
                  label={live.label}
                  color={live.color === 'default' ? 'default' : live.color}
                  variant={isDark ? 'outlined' : 'filled'}
                  sx={{ fontWeight: 700 }}
                />
              </Box>

              {/* Metrics Grid */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: 1,
                  p: 1.5,
                  borderRadius: '12px',
                  bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
                  mb: 2,
                  textAlign: 'center',
                }}
              >
                <Box>
                  <Typography fontWeight={800} fontSize="1rem">{m.assigned}</Typography>
                  <Typography fontSize="0.68rem" color="text.secondary">Active</Typography>
                </Box>
                <Box>
                  <Typography fontWeight={800} fontSize="1rem" color="success.main">{m.completed}</Typography>
                  <Typography fontSize="0.68rem" color="text.secondary">Completed</Typography>
                </Box>
                <Box>
                  <Typography fontWeight={800} fontSize="1rem">{m.accepted}/{m.declined}</Typography>
                  <Typography fontSize="0.68rem" color="text.secondary">Acc / Dec</Typography>
                </Box>
                <Box>
                  <Typography fontWeight={800} fontSize="0.95rem">{formatInr(m.collected)}</Typography>
                  <Typography fontSize="0.68rem" color="text.secondary">Collected</Typography>
                </Box>
              </Box>

              {/* Leave Pills */}
              {worker.leaves.length > 0 && (
                <Box sx={{ mb: 2 }}>
                  <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: 'text.secondary', mb: 0.5 }}>
                    SCHEDULED LEAVE
                  </Typography>
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    {worker.leaves.map((lv) => (
                      <Chip
                        key={lv.id}
                        size="small"
                        color="error"
                        variant="outlined"
                        label={`${formatIstDate(lv.startDate)}${lv.startDate !== lv.endDate ? ` – ${formatIstDate(lv.endDate)}` : ''} · ${lv.reason}`}
                        onDelete={() => removeLeave.mutate({ workerId: worker.id, leaveId: lv.id })}
                        deleteIcon={<IconTrash size={14} />}
                      />
                    ))}
                  </Stack>
                </Box>
              )}

              <Divider sx={{ mb: 1.75 }} />

              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Button size="small" variant="outlined" startIcon={<IconEdit size={15} />} onClick={() => openEditModal(worker)}>
                  Edit
                </Button>
                <Button size="small" variant="outlined" startIcon={<IconCalendarOff size={15} />} onClick={() => setLeaveWorker(worker)}>
                  Manage Leave
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color={worker.active ? 'error' : 'success'}
                  startIcon={<IconPower size={15} />}
                  onClick={() => setToggleTarget(worker)}
                >
                  {worker.active ? 'Deactivate' : 'Reactivate'}
                </Button>
              </Stack>
            </AppCard>
          );
        })}
      </Box>

      {/* Add / Edit Worker Modal */}
      <Dialog open={Boolean(editTarget)} onClose={() => setEditTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editTarget?.id ? 'Edit Worker' : 'Add New Worker'}
        </DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '10px !important' }}>
          <TextField
            size="small"
            label="Full Name *"
            value={formState.name}
            onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
          />
          <TextField
            size="small"
            label="Contact Phone *"
            value={formState.phone}
            onChange={(e) => setFormState((s) => ({ ...s, phone: e.target.value }))}
          />
          <TextField
            size="small"
            label="Role Title"
            value={formState.roleLabel}
            onChange={(e) => setFormState((s) => ({ ...s, roleLabel: e.target.value }))}
          />
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
            <TextField
              type="time"
              size="small"
              label="Shift Start"
              InputLabelProps={{ shrink: true }}
              value={formState.shiftStart}
              onChange={(e) => setFormState((s) => ({ ...s, shiftStart: e.target.value }))}
            />
            <TextField
              type="time"
              size="small"
              label="Shift End"
              InputLabelProps={{ shrink: true }}
              value={formState.shiftEnd}
              onChange={(e) => setFormState((s) => ({ ...s, shiftEnd: e.target.value }))}
            />
          </Box>
          <FormControl size="small">
            <InputLabel id="workerspage-select-1">Assigned Areas</InputLabel>
            <Select
labelId="workerspage-select-1"
              multiple
              label="Assigned Areas"
              value={formState.serviceAreas}
              onChange={(e) =>
                setFormState((s) => ({
                  ...s,
                  serviceAreas: typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value,
                }))
              }
            >
              {areas.map((a) => (
                <MenuItem key={a.id} value={a.name}>
                  {a.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={() => setEditTarget(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!formState.name.trim() || !formState.phone.trim()}
            onClick={handleSaveWorker}
          >
            Save Worker
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add Leave Modal */}
      <Dialog open={Boolean(leaveWorker)} onClose={() => setLeaveWorker(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Add Leave · {leaveWorker?.name}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '10px !important' }}>
          <TextField
            type="date"
            size="small"
            label="Start Date"
            InputLabelProps={{ shrink: true }}
            value={leaveStart}
            onChange={(e) => setLeaveStart(e.target.value)}
          />
          <TextField
            type="date"
            size="small"
            label="End Date"
            InputLabelProps={{ shrink: true }}
            value={leaveEnd}
            onChange={(e) => setLeaveEnd(e.target.value)}
          />
          <TextField
            size="small"
            label="Reason"
            value={leaveReason}
            onChange={(e) => setLeaveReason(e.target.value)}
            placeholder="e.g. Personal leave"
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={() => setLeaveWorker(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!leaveReason.trim()}
            onClick={() => {
              if (!leaveWorker) return;
              addLeave.mutate(
                {
                  workerId: leaveWorker.id,
                  leave: { startDate: leaveStart, endDate: leaveEnd, reason: leaveReason.trim() },
                },
                {
                  onSuccess: () => {
                    setLeaveReason('');
                    setLeaveWorker(null);
                  },
                },
              );
            }}
          >
            Save Leave
          </Button>
        </DialogActions>
      </Dialog>

      {/* Deactivate / Reactivate Confirm */}
      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.active ? `Deactivate ${toggleTarget?.name}?` : `Reactivate ${toggleTarget?.name}?`}
        description={
          toggleTarget?.active
            ? 'Historical completed jobs remain intact. Any future offered or confirmed bookings will be flagged and returned to the assignment queue.'
            : 'The worker will become eligible for new dispatch offers inside their configured shift.'
        }
        confirmLabel={toggleTarget?.active ? 'Deactivate' : 'Reactivate'}
        confirmColor={toggleTarget?.active ? 'error' : 'primary'}
        onClose={() => setToggleTarget(null)}
        onConfirm={() => {
          if (!toggleTarget) return;
          toggleActive.mutate(toggleTarget.id, { onSuccess: () => setToggleTarget(null) });
        }}
      />
    </Box>
  );
};
