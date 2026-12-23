import React, { useState } from 'react';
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
  FormControlLabel,
  Switch,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import { IconCar, IconEdit } from '@tabler/icons-react';
import { useSaveVehicleCategory, useVehicleCategories, useWashPackages } from '@/hooks/useAdminData';
import type { VehicleCategory } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';
import { formatInr } from '@/utils/format';
import { BRAND } from '@/theme/palette';

export const VehicleCategoriesPage: React.FC = () => {
  const isDark = useTheme().palette.mode === 'dark';
  const { data: categories = [] } = useVehicleCategories();
  const { data: packages = [] } = useWashPackages();
  const saveCategory = useSaveVehicleCategory();

  const [editing, setEditing] = useState<VehicleCategory | null>(null);
  const [modelsText, setModelsText] = useState('');

  const openEdit = (cat: VehicleCategory) => {
    setEditing({ ...cat });
    setModelsText(cat.sampleModels.join(', '));
  };

  return (
    <Box>
      <PageHeader
        title="Vehicle Categories"
        subtitle="Manage supported body types and view demo package rates per category"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Vehicle Categories' }]}
      />

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' } }}>
        {categories.map((cat) => (
          <AppCard key={cat.key}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Avatar sx={{ width: 46, height: 46, bgcolor: isDark ? 'rgba(255,193,7,0.16)' : '#FFF6D6', color: isDark ? BRAND.gold : BRAND.black, borderRadius: '14px' }}>
                  <IconCar size={24} />
                </Avatar>
                <Box>
                  <Typography variant="h5" fontWeight={700}>{cat.label}</Typography>
                  <Chip
                    size="small"
                    label={cat.active ? 'Active' : 'Paused'}
                    color={cat.active ? 'success' : 'default'}
                    sx={{ height: 20, fontSize: '0.68rem', mt: 0.25 }}
                  />
                </Box>
              </Box>
            </Box>

            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {cat.description}
            </Typography>

            <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: 'text.secondary', mb: 0.75 }}>
              DEMO RATES
            </Typography>
            <Box sx={{ borderRadius: '12px', border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : '#E5EAEF'}`, mb: 2, overflow: 'hidden' }}>
              {packages.map((pkg, idx) => (
                <Box
                  key={pkg.id}
                  sx={{
                    px: 1.5,
                    py: 1,
                    display: 'flex',
                    justifyContent: 'space-between',
                    bgcolor: idx % 2 === 0 ? (isDark ? 'rgba(255,255,255,0.02)' : '#F8FAFC') : 'transparent',
                  }}
                >
                  <Typography fontSize="0.82rem">{pkg.name}</Typography>
                  <Typography fontSize="0.86rem" fontWeight={700}>{formatInr(pkg.prices[cat.key])}</Typography>
                </Box>
              ))}
            </Box>

            <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: 'text.secondary', mb: 0.75 }}>
              SAMPLE MODELS
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.65, mb: 2.25 }}>
              {cat.sampleModels.map((m) => (
                <Chip key={m} size="small" label={m} variant="outlined" sx={{ fontSize: '0.72rem' }} />
              ))}
            </Box>

            <Divider sx={{ mb: 1.75 }} />
            <Button fullWidth variant="outlined" startIcon={<IconEdit size={16} />} onClick={() => openEdit(cat)}>
              Edit Category
            </Button>
          </AppCard>
        ))}
      </Box>

      <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Edit {editing?.label}</DialogTitle>
        {editing && (
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '10px !important' }}>
            <TextField
              size="small"
              label="Display Label"
              value={editing.label}
              onChange={(e) => setEditing({ ...editing, label: e.target.value })}
            />
            <TextField
              size="small"
              multiline
              minRows={2}
              label="Description"
              value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
            />
            <TextField
              size="small"
              multiline
              minRows={2}
              label="Sample Models (comma separated)"
              value={modelsText}
              onChange={(e) => setModelsText(e.target.value)}
            />
            <FormControlLabel
              control={
                <Switch
                  checked={editing.active}
                  onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                />
              }
              label="Enabled in booking flow"
            />
          </DialogContent>
        )}
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={() => setEditing(null)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => {
              if (!editing) return;
              saveCategory.mutate(
                {
                  ...editing,
                  sampleModels: modelsText
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                },
                { onSuccess: () => setEditing(null) },
              );
            }}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
