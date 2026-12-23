import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Switch,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import { IconCheck, IconClock, IconEdit, IconPlus } from '@tabler/icons-react';
import { useSaveWashPackage, useWashPackages } from '@/hooks/useAdminData';
import type { WashPackage } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';
import { formatInr } from '@/utils/format';
import { BRAND } from '@/theme/palette';

export const WashPackagesPage: React.FC = () => {
  const isDark = useTheme().palette.mode === 'dark';
  const { data: packages = [] } = useWashPackages();
  const savePackage = useSaveWashPackage();
  const [editing, setEditing] = useState<WashPackage | null>(null);
  const [inclusionsText, setInclusionsText] = useState('');

  const openModal = (pkg?: WashPackage) => {
    const target: WashPackage = pkg
      ? { ...pkg, prices: { ...pkg.prices }, inclusions: [...pkg.inclusions] }
      : {
          id: `pkg_${Date.now()}`,
          name: '',
          description: '',
          inclusions: ['Exterior rinse', 'Microfiber drying'],
          durationMinutes: 45,
          prices: { hatchback: 349, sedan: 399, suv_muv: 499 },
          active: true,
        };
    setEditing(target);
    setInclusionsText(target.inclusions.join('\n'));
  };

  const handleSave = () => {
    if (!editing || !editing.name.trim()) return;
    savePackage.mutate(
      {
        ...editing,
        name: editing.name.trim(),
        inclusions: inclusionsText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      },
      { onSuccess: () => setEditing(null) },
    );
  };

  return (
    <Box>
      <PageHeader
        title="Wash Packages"
        subtitle="Editable demo pricing catalogue by vehicle category (INR)"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Wash Packages' }]}
        action={
          <Button variant="contained" startIcon={<IconPlus size={17} />} onClick={() => openModal()}>
            Add Package
          </Button>
        }
      />

      <Alert severity="warning" sx={{ mb: 3, borderRadius: '14px' }}>
        <strong>Demo Prices Notice:</strong> All package amounts and durations below are editable
        demo values configured for Bright Door Step Car Wash until final owner rate confirmation.
      </Alert>

      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
        }}
      >
        {packages.map((pkg) => (
          <AppCard key={pkg.id} sx={{ opacity: pkg.active ? 1 : 0.65 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1, mb: 1 }}>
              <Typography variant="h5" fontWeight={700}>{pkg.name}</Typography>
              {pkg.badge && (
                <Chip
                  size="small"
                  label={pkg.badge}
                  sx={{ bgcolor: BRAND.gold, color: BRAND.black, fontWeight: 700, fontSize: '0.68rem' }}
                />
              )}
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, minHeight: 40 }}>
              {pkg.description}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 2 }}>
              <IconClock size={16} />
              <Typography fontSize="0.82rem" fontWeight={600}>
                Duration: {pkg.durationMinutes} minutes
              </Typography>
            </Box>

            {/* Price Matrix */}
            <Box
              sx={{
                borderRadius: '12px',
                overflow: 'hidden',
                border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : '#E5EAEF'}`,
                mb: 2,
              }}
            >
              {(
                [
                  ['Hatchback', pkg.prices.hatchback],
                  ['Sedan', pkg.prices.sedan],
                  ['SUV/MUV', pkg.prices.suv_muv],
                ] as const
              ).map(([label, price], idx) => (
                <Box
                  key={label}
                  sx={{
                    px: 1.75,
                    py: 1.15,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    bgcolor: idx % 2 === 0 ? (isDark ? 'rgba(255,255,255,0.02)' : '#F8FAFC') : 'transparent',
                  }}
                >
                  <Typography fontSize="0.84rem" fontWeight={500}>{label}</Typography>
                  <Typography fontSize="0.95rem" fontWeight={800}>{formatInr(price)}</Typography>
                </Box>
              ))}
            </Box>

            <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: 'text.secondary', mb: 1 }}>
              INCLUDED IN PACKAGE
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, mb: 2.25 }}>
              {pkg.inclusions.map((inc) => (
                <Box key={inc} sx={{ display: 'flex', alignItems: 'center', gap: 0.85 }}>
                  <IconCheck size={16} color="#0F764D" />
                  <Typography fontSize="0.82rem">{inc}</Typography>
                </Box>
              ))}
            </Box>

            <Divider sx={{ mb: 1.75 }} />
            <Button
              fullWidth
              variant="outlined"
              startIcon={<IconEdit size={16} />}
              onClick={() => openModal(pkg)}
            >
              Edit Package & Rates
            </Button>
          </AppCard>
        ))}
      </Box>

      {/* Edit Modal */}
      <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editing?.name ? `Edit ${editing.name}` : 'Add Wash Package'}
        </DialogTitle>
        {editing && (
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '10px !important' }}>
            <TextField
              size="small"
              label="Package Name *"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
            <TextField
              size="small"
              multiline
              minRows={2}
              label="Description"
              value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
            />
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5 }}>
              <TextField
                size="small"
                type="number"
                label="Hatchback (₹)"
                value={editing.prices.hatchback}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    prices: { ...editing.prices, hatchback: Number(e.target.value) },
                  })
                }
              />
              <TextField
                size="small"
                type="number"
                label="Sedan (₹)"
                value={editing.prices.sedan}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    prices: { ...editing.prices, sedan: Number(e.target.value) },
                  })
                }
              />
              <TextField
                size="small"
                type="number"
                label="SUV/MUV (₹)"
                value={editing.prices.suv_muv}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    prices: { ...editing.prices, suv_muv: Number(e.target.value) },
                  })
                }
              />
            </Box>
            <TextField
              size="small"
              type="number"
              label="Duration (minutes)"
              value={editing.durationMinutes}
              onChange={(e) => setEditing({ ...editing, durationMinutes: Number(e.target.value) })}
            />
            <TextField
              size="small"
              multiline
              minRows={4}
              label="Inclusions (one per line)"
              value={inclusionsText}
              onChange={(e) => setInclusionsText(e.target.value)}
            />
            <FormControlLabel
              control={
                <Switch
                  checked={editing.active}
                  onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                />
              }
              label="Package active for new bookings"
            />
          </DialogContent>
        )}
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={() => setEditing(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave}>Save Package</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
