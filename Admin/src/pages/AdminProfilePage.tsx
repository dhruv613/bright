import React from 'react';
import {
  Avatar,
  Box,
  Chip,
  Divider,
  FormControlLabel,
  Switch,
  Typography,
} from '@mui/material';
import { IconMail, IconMapPin, IconPhone, IconShieldCheck } from '@tabler/icons-react';
import { useCurrentAdmin } from '@/hooks/useCurrentAdmin';
import { useThemeMode } from '@/theme/ThemeModeContext';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';
import { BRAND } from '@/theme/palette';

export const AdminProfilePage: React.FC = () => {
  const adminUser = useCurrentAdmin();
  const { mode, toggleMode } = useThemeMode();

  return (
    <Box>
      <PageHeader
        title="Admin Profile"
        subtitle="Account summary and interface preferences"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Admin Profile' }]}
      />

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 5fr) minmax(0, 7fr)' } }}>
        <AppCard>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', py: 1 }}>
            <Avatar
              sx={{
                width: 82,
                height: 82,
                bgcolor: BRAND.black,
                color: BRAND.gold,
                fontSize: '1.6rem',
                fontWeight: 800,
                border: `3px solid ${BRAND.gold}`,
                mb: 1.75,
              }}
            >
              {adminUser.avatarInitials}
            </Avatar>
            <Typography variant="h5" fontWeight={700}>{adminUser.name}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>
              {adminUser.role}
            </Typography>
            <Chip label="Demo account" size="small" sx={{ bgcolor: BRAND.gold, color: BRAND.black, fontWeight: 700 }} />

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
