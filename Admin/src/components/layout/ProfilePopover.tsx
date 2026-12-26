import React from 'react';
import {
  Avatar,
  Box,
  Button,
  Divider,
  Popover,
  Typography,
  useTheme,
} from '@mui/material';
import { IconBell, IconMail, IconSettings, IconUserCircle } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { useCurrentAdmin } from '@/hooks/useCurrentAdmin';
import { BRAND } from '@/theme/palette';

interface ProfilePopoverProps {
  anchorEl: HTMLElement | null;
  onClose: () => void;
  onLogoutClick: () => void;
}

export const ProfilePopover: React.FC<ProfilePopoverProps> = ({
  anchorEl,
  onClose,
  onLogoutClick,
}) => {
  const isDark = useTheme().palette.mode === 'dark';
  const adminUser = useCurrentAdmin();
  const navigate = useNavigate();

  const items = [
    {
      title: 'Admin Profile',
      subtitle: 'Account & theme preferences',
      path: '/profile',
      icon: <IconUserCircle size={20} />,
      bg: isDark ? 'rgba(255,193,7,0.16)' : '#FFF6D6',
      fg: isDark ? BRAND.gold : '#855C00',
    },
    {
      title: 'Company Settings',
      subtitle: 'Dispatch rules & Mehsana details',
      path: '/settings',
      icon: <IconSettings size={20} />,
      bg: isDark ? 'rgba(96,165,250,0.16)' : '#E5F3FB',
      fg: '#00679F',
    },
    {
      title: 'Notifications',
      subtitle: 'Dispatch & payment alerts',
      path: '/notifications',
      icon: <IconBell size={20} />,
      bg: isDark ? 'rgba(52,211,153,0.16)' : '#DFFFF3',
      fg: '#0F764D',
    },
  ];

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
            width: { xs: 'calc(100vw - 24px)', sm: 320 },
            p: 2.75,
          },
        },
      }}
    >
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
        Admin Profile
      </Typography>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75, mb: 2.25 }}>
        <Avatar
          src={adminUser.avatarUrl || undefined}
          alt={adminUser.name}
          sx={{
            width: 58,
            height: 58,
            bgcolor: BRAND.black,
            color: BRAND.gold,
            fontSize: '1.1rem',
            fontWeight: 800,
          }}
        >
          {adminUser.avatarInitials}
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, fontSize: '0.95rem' }}>{adminUser.name}</Typography>
          <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>
            {adminUser.role}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6, mt: 0.35, color: 'text.secondary' }}>
            <IconMail size={14} />
            <Typography noWrap sx={{ fontSize: '0.74rem' }}>
              {adminUser.email}
            </Typography>
          </Box>
        </Box>
      </Box>

      <Divider sx={{ mb: 1.5 }} />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mb: 2 }}>
        {items.map((item) => (
          <Box
            key={item.path}
            onClick={() => {
              onClose();
              navigate(item.path);
            }}
            sx={{
              p: 1.25,
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              cursor: 'pointer',
              transition: 'background-color 150ms ease',
              '&:hover': { bgcolor: 'action.hover' },
            }}
          >
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: '10px',
                bgcolor: item.bg,
                color: item.fg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {item.icon}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: '0.85rem', fontWeight: 600 }}>{item.title}</Typography>
              <Typography noWrap sx={{ fontSize: '0.73rem', color: 'text.secondary' }}>
                {item.subtitle}
              </Typography>
            </Box>
          </Box>
        ))}
      </Box>

      <Button
        fullWidth
        variant="contained"
        sx={{ borderRadius: '999px', py: 1 }}
        onClick={() => {
          onClose();
          onLogoutClick();
        }}
      >
        Log out
      </Button>
    </Popover>
  );
};
