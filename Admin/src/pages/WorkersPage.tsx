import React, { useMemo, useState } from 'react';
import {
  Alert,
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
  IconButton,
  InputAdornment,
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
  IconCheck,
  IconEdit,
  IconEye,
  IconEyeOff,
  IconPlus,
  IconPower,
  IconTrash,
  IconUserCheck,
  IconX,
} from '@tabler/icons-react';
import {
  useAddWorkerLeave,
  useApproveWorker,
  useBookings,
  useRejectWorker,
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
  formatInr,
  formatIstDate,
  formatSlotTime,
  getTodayIst,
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
  const approveWorker = useApproveWorker();
  const rejectWorker = useRejectWorker();
  const toggleActive = useToggleWorkerActive();
  const addLeave = useAddWorkerLeave();
  const removeLeave = useRemoveWorkerLeave();

  const [editTarget, setEditTarget] = useState<Partial<Worker> | null>(null);
  const [leaveWorker, setLeaveWorker] = useState<Worker | null>(null);
  const [toggleTarget, setToggleTarget] = useState<Worker | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Worker | null>(null);

  const [leaveStart, setLeaveStart] = useState(() => getTodayIst());
  const [leaveEnd, setLeaveEnd] = useState(() => getTodayIst());
  const [leaveReason, setLeaveReason] = useState('');
  const [showWorkerPassword, setShowWorkerPassword] = useState(false);

  const [formState, setFormState] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    roleLabel: 'Doorstep Wash Specialist',
    shiftStart: '08:00',
    shiftEnd: '17:00',
    avatarColor: '#FFC107',
    serviceAreas: [] as string[],
  });

  const openEditModal = (worker?: Worker) => {
    setShowWorkerPassword(false);
    if (worker) {
      setEditTarget(worker);
      setFormState({
        name: worker.name,
        email: worker.email ?? '',
        password: '',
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
        email: '',
        password: '',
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
        email: formState.email.trim() || undefined,
        password: formState.password.trim() || undefined,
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

  const pendingWorkers = useMemo(
    () => workers.filter((w) => w.approvalStatus === 'PENDING'),
    [workers],
  );
  const staffWorkers = useMemo(
    () => workers.filter((w) => w.approvalStatus !== 'PENDING'),
    [workers],
  );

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

      {pendingWorkers.length > 0 && (
        <AppCard
          sx={{
            mb: 3,
            border: isDark ? '1px solid rgba(255,193,7,0.35)' : '1px solid rgba(255,193,7,0.65)',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5, gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <IconUserCheck size={20} />
              <Typography variant="h6" fontWeight={700}>
                Pending Worker Registrations ({pendingWorkers.length})
              </Typography>
            </Box>
            <Chip size="small" color="warning" label="Action Needed" sx={{ fontWeight: 700 }} />
          </Box>
          <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>
            New workers who register from the Worker Portal cannot sign in or receive jobs until approved here.
          </Alert>
          <Stack spacing={1.5}>
            {pendingWorkers.map((applicant) => (
              <Box
                key={applicant.id}
                sx={{
                  p: 2,
                  borderRadius: '12px',
                  bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#FFFDF5',
                  border: `1px solid ${theme.palette.divider}`,
                  display: 'flex',
                  flexDirection: { xs: 'column', sm: 'row' },
                  justifyContent: 'space-between',
                  alignItems: { xs: 'flex-start', sm: 'center' },
                  gap: 2,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Avatar
                    src={applicant.avatarUrl || undefined}
                    alt={applicant.name}
                    sx={{
                      width: 44,
                      height: 44,
                      bgcolor: applicant.avatarColor,
                      color: applicant.avatarColor === BRAND.gold ? BRAND.black : '#FFFFFF',
                      fontWeight: 800,
                    }}
                  >
                    {applicant.avatarInitials}
                  </Avatar>
                  <Box>
                    <Typography fontWeight={700}>{applicant.name}</Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {applicant.email || 'No email'} · {applicant.phone}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      Applied {formatIstDate(applicant.joinedDate)}
                      {applicant.serviceAreas.length > 0
                        ? ` · Areas: ${applicant.serviceAreas.join(', ')}`
                        : ' · No areas selected yet'}
                    </Typography>
                  </Box>
                </Box>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Button
                    size="small"
                    variant="contained"
                    color="success"
                    startIcon={<IconCheck size={15} />}
                    disabled={approveWorker.isPending}
                    onClick={() => approveWorker.mutate(applicant.id)}
                  >
                    Approve
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<IconEdit size={15} />}
                    onClick={() => openEditModal(applicant)}
                  >
                    Edit
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    startIcon={<IconX size={15} />}
                    disabled={rejectWorker.isPending}
                    onClick={() => setRejectTarget(applicant)}
                  >
                    Reject
                  </Button>
                </Stack>
              </Box>
            ))}
          </Stack>
        </AppCard>
      )}

      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
        }}
      >
        {staffWorkers.map((worker) => {
          const live = getWorkerLiveStatus(worker, bookings, getTodayIst());
          const isRejected = worker.approvalStatus === 'REJECTED';
          const m = workerMetrics.get(worker.id) ?? { assigned: 0, accepted: 0, declined: 0, completed: 0, collected: 0 };
          return (
            <AppCard key={worker.id} sx={{ opacity: worker.active ? 1 : 0.72 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.5, mb: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75 }}>
                  <Avatar
                    src={worker.avatarUrl || undefined}
                    alt={worker.name}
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
                    {worker.email && (
                      <Typography variant="caption" color="text.secondary" display="block">
                        {worker.email}
                      </Typography>
                    )}
                    <Typography variant="caption" color="text.secondary">
                      Shift: {formatSlotTime(worker.shiftStartMinutes)} – {formatSlotTime(worker.shiftEndMinutes)} IST
                    </Typography>
                  </Box>
                </Box>
                <Chip
                  size="small"
                  label={isRejected ? 'Rejected' : live.label}
                  color={isRejected ? 'error' : live.color === 'default' ? 'default' : live.color}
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
                {isRejected ? (
                  <Button
                    size="small"
                    variant="contained"
                    color="success"
                    startIcon={<IconCheck size={15} />}
                    onClick={() => approveWorker.mutate(worker.id)}
                  >
                    Approve &amp; Activate
                  </Button>
                ) : (
                  <>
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
                  </>
                )}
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
            type="email"
            label={editTarget?.id ? 'Login Email' : 'Login Email *'}
            disabled={Boolean(editTarget?.id)}
            value={formState.email}
            onChange={(e) => setFormState((s) => ({ ...s, email: e.target.value }))}
          />
          <TextField
            size="small"
            type={showWorkerPassword ? 'text' : 'password'}
            label={editTarget?.id ? 'Reset Password (optional)' : 'Password (min 8 chars) *'}
            placeholder={editTarget?.id ? 'Leave blank to keep current password' : 'Set initial login password'}
            value={formState.password}
            onChange={(e) => setFormState((s) => ({ ...s, password: e.target.value }))}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    edge="end"
                    size="small"
                    aria-label={showWorkerPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowWorkerPassword((v) => !v)}
                    onMouseDown={(e) => e.preventDefault()}
                  >
                    {showWorkerPassword ? <IconEyeOff size={18} /> : <IconEye size={18} />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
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
            disabled={
              !formState.name.trim() ||
              !formState.phone.trim() ||
              (!editTarget?.id && (!formState.email.trim() || formState.password.trim().length < 8))
            }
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

      {/* Reject Pending Worker Confirm */}
      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title={`Reject ${rejectTarget?.name}'s registration?`}
        description="The applicant will not be able to sign in or receive wash offers. You can still approve them later from the Workers page if needed."
        confirmLabel="Reject Application"
        confirmColor="error"
        onClose={() => setRejectTarget(null)}
        onConfirm={() => {
          if (!rejectTarget) return;
          rejectWorker.mutate({ workerId: rejectTarget.id }, { onSuccess: () => setRejectTarget(null) });
        }}
      />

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
