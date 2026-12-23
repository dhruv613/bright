import React, { useMemo, useState } from 'react';
import {
  Box,
  Divider,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Popover,
  TextField,
  Typography,
} from '@mui/material';
import { IconArrowRight, IconClipboardList, IconSearch, IconUsers, IconUsersGroup, IconX } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import type { Booking, Worker } from '@/types';
import { QUICK_NAV_LINKS } from './navigation';
import { formatInr, formatSlotTime } from '@/utils/format';

interface SearchPopoverProps {
  anchorEl: HTMLElement | null;
  onClose: () => void;
  bookings: Booking[];
  workers: Worker[];
}

export const SearchPopover: React.FC<SearchPopoverProps> = ({
  anchorEl,
  onClose,
  bookings,
  workers,
}) => {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const normalized = query.trim().toLowerCase();

  const matchingBookings = useMemo(() => {
    if (!normalized) return [];
    return bookings
      .filter(
        (b) =>
          b.id.toLowerCase().includes(normalized) ||
          b.customerName.toLowerCase().includes(normalized) ||
          b.customerPhone.toLowerCase().includes(normalized) ||
          b.locality.toLowerCase().includes(normalized) ||
          b.vehicleModel.toLowerCase().includes(normalized),
      )
      .slice(0, 5);
  }, [bookings, normalized]);

  const matchingWorkers = useMemo(() => {
    if (!normalized) return [];
    return workers
      .filter(
        (w) =>
          w.name.toLowerCase().includes(normalized) ||
          w.phone.toLowerCase().includes(normalized),
      )
      .slice(0, 3);
  }, [workers, normalized]);

  const matchingLinks = useMemo(() => {
    if (!normalized) return QUICK_NAV_LINKS.slice(0, 7);
    return QUICK_NAV_LINKS.filter(
      (l) =>
        l.label.toLowerCase().includes(normalized) ||
        l.path.toLowerCase().includes(normalized),
    );
  }, [normalized]);

  const go = (path: string) => {
    navigate(path);
    setQuery('');
    onClose();
  };

  return (
    <Popover
      open={Boolean(anchorEl)}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{
        paper: {
          sx: {
            mt: 1.5,
            width: { xs: 'calc(100vw - 24px)', sm: 440 },
            maxHeight: 500,
            display: 'flex',
            flexDirection: 'column',
          },
        },
      }}
    >
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
        <TextField
          autoFocus
          fullWidth
          size="small"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search booking ID, customer, locality, worker..."
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <IconSearch size={18} stroke={1.7} />
              </InputAdornment>
            ),
          }}
        />
        <IconButton size="small" onClick={onClose} aria-label="Close search">
          <IconX size={18} />
        </IconButton>
      </Box>

      <Divider />

      <Box sx={{ overflowY: 'auto', py: 1 }}>
        {matchingBookings.length > 0 && (
          <Box sx={{ px: 1 }}>
            <Typography sx={{ px: 1.5, py: 0.75, fontSize: '0.72rem', fontWeight: 700, color: 'text.secondary' }}>
              BOOKINGS
            </Typography>
            <List component="div" disablePadding>
              {matchingBookings.map((b) => (
                <ListItemButton key={b.id} sx={{ borderRadius: 2 }} onClick={() => go(`/bookings?focus=${b.id}`)}>
                  <ListItemIcon sx={{ minWidth: 34, color: 'primary.dark' }}>
                    <IconClipboardList size={18} />
                  </ListItemIcon>
                  <ListItemText
                    primary={`${b.id} · ${b.customerName}`}
                    secondary={`${b.vehicleModel} · ${b.locality} · ${formatSlotTime(b.slotMinutes)} · ${formatInr(b.amountInr)}`}
                    primaryTypographyProps={{ fontSize: '0.84rem', fontWeight: 600 }}
                    secondaryTypographyProps={{ fontSize: '0.74rem', noWrap: true }}
                  />
                </ListItemButton>
              ))}
            </List>
          </Box>
        )}

        {matchingWorkers.length > 0 && (
          <Box sx={{ px: 1, mt: 0.5 }}>
            <Typography sx={{ px: 1.5, py: 0.75, fontSize: '0.72rem', fontWeight: 700, color: 'text.secondary' }}>
              WORKERS
            </Typography>
            <List component="div" disablePadding>
              {matchingWorkers.map((w) => (
                <ListItemButton key={w.id} sx={{ borderRadius: 2 }} onClick={() => go('/workers')}>
                  <ListItemIcon sx={{ minWidth: 34, color: 'info.main' }}>
                    <IconUsersGroup size={18} />
                  </ListItemIcon>
                  <ListItemText
                    primary={w.name}
                    secondary={w.roleLabel}
                    primaryTypographyProps={{ fontSize: '0.84rem', fontWeight: 600 }}
                    secondaryTypographyProps={{ fontSize: '0.74rem' }}
                  />
                </ListItemButton>
              ))}
            </List>
          </Box>
        )}

        {matchingLinks.length > 0 && (
          <Box sx={{ px: 1, mt: 0.5 }}>
            <Typography sx={{ px: 1.5, py: 0.75, fontSize: '0.72rem', fontWeight: 700, color: 'text.secondary' }}>
              {normalized ? 'MATCHING PAGES' : 'QUICK PAGE LINKS'}
            </Typography>
            <List component="div" disablePadding>
              {matchingLinks.map((link) => (
                <ListItemButton key={link.path} sx={{ borderRadius: 2 }} onClick={() => go(link.path)}>
                  <ListItemIcon sx={{ minWidth: 34, color: 'text.secondary' }}>
                    {link.label === 'Customers' ? <IconUsers size={17} /> : <IconArrowRight size={17} />}
                  </ListItemIcon>
                  <ListItemText
                    primary={link.label}
                    secondary={link.path}
                    primaryTypographyProps={{ fontSize: '0.84rem', fontWeight: 600 }}
                    secondaryTypographyProps={{ fontSize: '0.72rem' }}
                  />
                </ListItemButton>
              ))}
            </List>
          </Box>
        )}

        {normalized && matchingBookings.length === 0 && matchingWorkers.length === 0 && matchingLinks.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
            No results found for “{query}”.
          </Typography>
        )}
      </Box>
    </Popover>
  );
};
