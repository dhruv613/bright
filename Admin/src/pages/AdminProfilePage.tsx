import React, { useRef, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  FormControlLabel,
  IconButton,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  IconCheck,
  IconMail,
  IconMapPin,
  IconPencil,
  IconPhone,
  IconShieldCheck,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { useCurrentAdmin, useUpdateCurrentAdmin } from '@/hooks/useCurrentAdmin';
import { useThemeMode } from '@/theme/ThemeModeContext';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';
import { useToast } from '@/components/common/ToastProvider';
import { API_CONFIG, ApiError, authService } from '@/services';
import { processAvatarFile } from '@/utils/avatarImage';
import { BRAND } from '@/theme/palette';

export const AdminProfilePage: React.FC = () => {
  const adminUser = useCurrentAdmin();
  const updateCurrentAdmin = useUpdateCurrentAdmin();
  const { mode, toggleMode } = useThemeMode();
  const toast = useToast();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(adminUser.name);
  const [savingName, setSavingName] = useState(false);
  const [savingPhoto, setSavingPhoto] = useState(false);

  const computeInitials = (fullName: string) => {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return (fullName.trim().slice(0, 2) || 'AD').toUpperCase();
  };

  const startEditingName = () => {
    setNameDraft(adminUser.name);
    setEditingName(true);
  };

  const handleSaveName = async () => {
    const trimmed = nameDraft.trim();
    if (trimmed.length < 2) {
      toast.error('Name must be at least 2 characters.');
      return;
    }
    if (trimmed === adminUser.name) {
      setEditingName(false);
      return;
    }
    if (API_CONFIG.useMocks) {
      updateCurrentAdmin({
        id: 'mock_admin',
        email: adminUser.email,
        name: trimmed,
        phone: adminUser.phone,
        role: 'ADMIN',
        avatarInitials: computeInitials(trimmed),
        avatarUrl: adminUser.avatarUrl ?? null,
        workerId: null,
      });
      setEditingName(false);
      toast.success('Profile name updated.');
      return;
    }

    setSavingName(true);
    try {
      const res = await authService.updateProfile({ name: trimmed });
      updateCurrentAdmin(res.user);
      setEditingName(false);
      toast.success('Profile name updated.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not update name.');
    } finally {
      setSavingName(false);
    }
  };

  const handlePhotoSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setSavingPhoto(true);
    try {
      const dataUrl = await processAvatarFile(file);
      if (API_CONFIG.useMocks) {
        updateCurrentAdmin({
          id: 'mock_admin',
          email: adminUser.email,
          name: adminUser.name,
          phone: adminUser.phone,
          role: 'ADMIN',
          avatarInitials: adminUser.avatarInitials,
          avatarUrl: dataUrl,
          workerId: null,
        });
      } else {
        const res = await authService.updateProfile({ avatarUrl: dataUrl });
        updateCurrentAdmin(res.user);
      }
      toast.success('Profile photo updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update profile photo.');
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setSavingPhoto(true);
    try {
      if (API_CONFIG.useMocks) {
        updateCurrentAdmin({
          id: 'mock_admin',
          email: adminUser.email,
          name: adminUser.name,
          phone: adminUser.phone,
          role: 'ADMIN',
          avatarInitials: adminUser.avatarInitials,
          avatarUrl: null,
          workerId: null,
        });
      } else {
        const res = await authService.updateProfile({ avatarUrl: '' });
        updateCurrentAdmin(res.user);
      }
      toast.info('Profile photo removed.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not remove photo.');
    } finally {
      setSavingPhoto(false);
    }
  };

  return (
    <Box>
      <PageHeader
        title="Admin Profile"
        subtitle="Account summary, photo, display name, and interface preferences"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Admin Profile' }]}
      />

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 5fr) minmax(0, 7fr)' } }}>
        <AppCard>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', py: 1 }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={(e) => void handlePhotoSelected(e)}
            />

            <Box sx={{ position: 'relative', display: 'inline-flex', mb: 1.5 }}>
              <Avatar
                src={adminUser.avatarUrl || undefined}
                alt={adminUser.name}
                sx={{
                  width: 88,
                  height: 88,
                  bgcolor: BRAND.black,
                  color: BRAND.gold,
                  fontSize: '1.65rem',
                  fontWeight: 800,
                  border: `3px solid ${BRAND.gold}`,
                }}
              >
                {adminUser.avatarInitials}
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

            {adminUser.avatarUrl && (
              <Button
                size="small"
                color="inherit"
                startIcon={<IconTrash size={14} />}
                disabled={savingPhoto}
                onClick={() => void handleRemovePhoto()}
                sx={{ mb: 1, fontSize: '0.75rem', color: 'text.secondary' }}
              >
                Remove photo
              </Button>
            )}

            {editingName ? (
              <Stack
                direction="row"
                spacing={0.75}
                alignItems="center"
                justifyContent="center"
                sx={{ width: '100%', maxWidth: 300, mb: 0.75 }}
              >
                <TextField
                  size="small"
                  label="Full Name"
                  autoFocus
                  fullWidth
                  value={nameDraft}
                  disabled={savingName}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSaveName();
                    if (e.key === 'Escape') setEditingName(false);
                  }}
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
              <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mb: 0.25 }}>
                <Typography variant="h5" fontWeight={700}>
                  {adminUser.name}
                </Typography>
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

            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>
              {adminUser.role}
            </Typography>
            <Chip label="Admin Account" size="small" sx={{ bgcolor: BRAND.gold, color: BRAND.black, fontWeight: 700 }} />

            <Divider sx={{ width: '100%', my: 2.5 }} />

            <Box sx={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 1.25, textAlign: 'left' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <IconMail size={18} />
                <Typography fontSize="0.85rem">{adminUser.email}</Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <IconPhone size={18} />
                <Typography fontSize="0.85rem">{adminUser.phone}</Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <IconMapPin size={18} />
                <Typography fontSize="0.85rem">Mehsana, Gujarat (Asia/Kolkata)</Typography>
              </Box>
            </Box>
          </Box>
        </AppCard>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <AppCard title="Interface Preferences">
            <FormControlLabel
              control={<Switch checked={mode === 'dark'} onChange={toggleMode} />}
              label={`Dark Mode (${mode === 'dark' ? 'Enabled' : 'Disabled'})`}
            />
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.75 }}>
              Theme preference is saved locally in your browser so Bright Admin opens in your preferred mode.
            </Typography>
          </AppCard>

          <AppCard
            title="Account security"
            subtitle="How this panel protects bookings and sign-ins"
          >
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {[
                'Argon2id password hashing and revocable HttpOnly sessions',
                'CSRF protection on every change',
                'Server-side role checks; a worker cannot be double-booked',
                'Booking audit trail and duplicate-payment locks',
              ].map((line) => (
                <Box key={line} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <IconShieldCheck size={18} color="#0F764D" />
                  <Typography fontSize="0.84rem">{line}</Typography>
                </Box>
              ))}
            </Box>
          </AppCard>
        </Box>
      </Box>
    </Box>
  );
};
