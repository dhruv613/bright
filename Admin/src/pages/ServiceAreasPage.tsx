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
  FormControlLabel,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { IconEdit, IconPlus } from '@tabler/icons-react';
import { useBookings, useSaveServiceArea, useServiceAreas } from '@/hooks/useAdminData';
import type { ServiceArea } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';

export const ServiceAreasPage: React.FC = () => {
  const { data: areas = [] } = useServiceAreas();
  const { data: bookings = [] } = useBookings();
  const saveArea = useSaveServiceArea();
  const [editing, setEditing] = useState<ServiceArea | null>(null);

  const openModal = (area?: ServiceArea) => {
    setEditing(
      area
        ? { ...area }
        : {
            id: `area_${Date.now()}`,
            name: '',
            zoneLabel: 'Mehsana (Demo)',
            travelBufferMinutes: 20,
            active: true,
            notes: '',
          },
    );
  };

  return (
    <Box>
      <PageHeader
        title="Service Areas"
        subtitle="Mehsana, Gujarat demo coverage zones and travel buffers"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Service Areas' }]}
        action={
          <Button variant="contained" startIcon={<IconPlus size={17} />} onClick={() => openModal()}>
            Add Locality
          </Button>
        }
      />

      <Alert severity="info" sx={{ mb: 3, borderRadius: '14px' }}>
        These are clearly labeled <strong>Mehsana demo service areas</strong> without invented
        approved PIN codes. Update this list once the owner finalizes exact coverage zones.
      </Alert>

      <AppCard title={`Mehsana Demo Localities (${areas.length})`} noPadding>
        <TableContainer>
          <Table sx={{ minWidth: 680 }}>
            <TableHead>
              <TableRow>
                <TableCell>Locality</TableCell>
                <TableCell>Zone</TableCell>
                <TableCell align="center">Travel Buffer</TableCell>
                <TableCell align="center">Bookings</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Notes</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {areas.map((area) => {
                const count = bookings.filter((b) => b.locality === area.name).length;
                return (
                  <TableRow key={area.id} hover>
                    <TableCell>
                      <Typography fontWeight={700} fontSize="0.84rem">{area.name}</Typography>
                    </TableCell>
                    <TableCell>{area.zoneLabel}</TableCell>
                    <TableCell align="center">{area.travelBufferMinutes} min</TableCell>
                    <TableCell align="center">
                      <Typography fontWeight={700}>{count}</Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={area.active ? 'Active' : 'Paused'}
                        color={area.active ? 'success' : 'default'}
                        onClick={() => saveArea.mutate({ ...area, active: !area.active })}
                        sx={{ cursor: 'pointer', fontWeight: 600 }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" color="text.secondary">{area.notes || '—'}</Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Button size="small" variant="outlined" startIcon={<IconEdit size={14} />} onClick={() => openModal(area)}>
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </AppCard>

      <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editing?.name ? `Edit ${editing.name}` : 'Add Demo Service Area'}
        </DialogTitle>
        {editing && (
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '10px !important' }}>
            <TextField
              size="small"
              label="Locality Name *"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
            <TextField
              size="small"
              label="Zone Label"
              value={editing.zoneLabel}
              onChange={(e) => setEditing({ ...editing, zoneLabel: e.target.value })}
            />
            <TextField
              size="small"
              type="number"
              label="Travel Buffer (minutes)"
              value={editing.travelBufferMinutes}
              onChange={(e) => setEditing({ ...editing, travelBufferMinutes: Number(e.target.value) })}
            />
            <TextField
              size="small"
              multiline
              minRows={2}
              label="Notes"
              value={editing.notes ?? ''}
              onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
            />
            <FormControlLabel
              control={
                <Switch
                  checked={editing.active}
                  onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                />
              }
              label="Accepting bookings in this area"
            />
          </DialogContent>
        )}
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={() => setEditing(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!editing?.name.trim()}
            onClick={() => {
              if (!editing) return;
              saveArea.mutate(editing, { onSuccess: () => setEditing(null) });
            }}
          >
            Save Area
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
