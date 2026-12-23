import React from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  Popover,
  Typography,
  useTheme,
} from '@mui/material';
import {
  IconAlertCircle,
  IconBell,
  IconCheck,
  IconReceiptRupee,
  IconUserCheck,
  IconUsersGroup,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import type { NotificationItem } from '@/types';
import { formatIstTimeFromIso } from '@/utils/format';
import { BRAND } from '@/theme/palette';

interface NotificationsPopoverProps {
  anchorEl: HTMLElement | null;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkRead: (id: string) => void;
}

export const NotificationsPopover: React.FC<NotificationsPopoverProps> = ({
  anchorEl,
  onClose,
  notifications,
  onMarkRead,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const navigate = useNavigate();

  const unreadCount = notifications.filter((n) => !n.read).length;

  const getIcon = (n: NotificationItem) => {
    switch (n.category) {
      case 'ISSUE':
        return { icon: <IconAlertCircle size={18} />, bg: isDark ? 'rgba(251,113,133,0.18)' : '#FFEDE9', fg: '#B93A22' };
      case 'PAYMENT':
        return { icon: <IconReceiptRupee size={18} />, bg: isDark ? 'rgba(52,211,153,0.18)' : '#DFFFF3', fg: '#0F764D' };
      case 'DISPATCH':
        return { icon: <IconUserCheck size={18} />, bg: isDark ? 'rgba(255,193,7,0.18)' : '#FFF6D6', fg: isDark ? BRAND.gold : '#855C00' };
      case 'WORKER':
        return { icon: <IconUsersGroup size={18} />, bg: isDark ? 'rgba(96,165,250,0.18)' : '#E5F3FB', fg: '#00679F' };
      default:
        return { icon: <IconBell size={18} />, bg: isDark ? 'rgba(148,163,184,0.18)' : '#F1F5F9', fg: '#475569' };
    }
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
            width: { xs: 'calc(100vw - 24px)', sm: 360 },
            maxHeight: 510,
            display: 'flex',
            flexDirection: 'column',
          },
        },
      }}
    >
      <Box sx={{ px: 2.5, py: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          Notifications
        </Typography>
        <Chip
          label={`${unreadCount} new`}
          size="small"
          sx={{
            height: 22,
            bgcolor: unreadCount > 0 ? BRAND.gold : 'action.hover',
            color: unreadCount > 0 ? BRAND.black : 'text.secondary',
            fontSize: '0.72rem',
            fontWeight: 700,
          }}
        />
      </Box>

      <Divider />

      <Box sx={{ overflowY: 'auto', flex: 1 }}>
        {notifications.slice(0, 5).map((item) => {
          const visual = getIcon(item);
          return (
            <Box
              key={item.id}
              onClick={() => {
                onMarkRead(item.id);
                onClose();
                if (item.bookingId) {
                  navigate(`/bookings?focus=${item.bookingId}`);
                } else {
                  navigate('/notifications');
                }
              }}
              sx={{
                px: 2.5,
                py: 1.5,
                display: 'flex',
                gap: 1.5,
                cursor: 'pointer',
                bgcolor: item.read
                  ? 'transparent'
                  : isDark
                    ? 'rgba(255, 193, 7, 0.05)'
                    : 'rgba(255, 193, 7, 0.07)',
                borderBottom: `1px solid ${theme.palette.divider}`,
                '&:hover': { bgcolor: 'action.hover' },
              }}
            >
              <Avatar sx={{ width: 40, height: 40, bgcolor: visual.bg, color: visual.fg, flexShrink: 0 }}>
                {visual.icon}
              </Avatar>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
                  <Typography
                    noWrap
                    sx={{ fontSize: '0.83rem', fontWeight: item.read ? 600 : 700, color: 'text.primary' }}
                  >
                    {item.title}
                  </Typography>
                  {!item.read && (
                    <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: BRAND.gold, flexShrink: 0 }} />
                  )}
                </Box>
                <Typography
                  sx={{
                    fontSize: '0.75rem',
                    color: 'text.secondary',
                    mt: 0.25,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {item.subtitle}
                </Typography>
                <Typography sx={{ fontSize: '0.68rem', color: 'text.secondary', mt: 0.35 }}>
                  {formatIstTimeFromIso(item.timestampIso)}
                </Typography>
              </Box>
            </Box>
          );
        })}
        {notifications.length === 0 && (
          <Box sx={{ p: 3, textAlign: 'center', color: 'text.secondary' }}>
            <IconCheck size={24} />
            <Typography variant="body2" sx={{ mt: 0.5 }}>
              You are all caught up.
            </Typography>
          </Box>
        )}
      </Box>

      <Box sx={{ p: 2 }}>
        <Button
          fullWidth
          variant="outlined"
          sx={{ borderRadius: '999px' }}
          onClick={() => {
            onClose();
            navigate('/notifications');
          }}
        >
          See all Notifications
        </Button>
      </Box>
    </Popover>
  );
};
