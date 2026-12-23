import React, { useMemo, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Tab,
  Tabs,
  Typography,
  useTheme,
} from '@mui/material';
import {
  IconAlertCircle,
  IconBell,
  IconChecks,
  IconReceiptRupee,
  IconUserCheck,
  IconUsersGroup,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '@/hooks/useAdminData';
import type { NotificationItem } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';
import { formatIstDateTime } from '@/utils/format';
import { BRAND } from '@/theme/palette';

export const NotificationsPage: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const navigate = useNavigate();
  const { data: notifications = [] } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const [tab, setTab] = useState<'ALL' | 'UNREAD' | NotificationItem['category']>('ALL');

  const filtered = useMemo(() => {
    if (tab === 'ALL') return notifications;
    if (tab === 'UNREAD') return notifications.filter((n) => !n.read);
    return notifications.filter((n) => n.category === tab);
  }, [notifications, tab]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const iconFor = (cat: NotificationItem['category']) => {
    if (cat === 'ISSUE') return { icon: <IconAlertCircle size={20} />, bg: isDark ? 'rgba(251,113,133,0.18)' : '#FFEDE9', fg: '#B93A22' };
    if (cat === 'PAYMENT') return { icon: <IconReceiptRupee size={20} />, bg: isDark ? 'rgba(52,211,153,0.18)' : '#DFFFF3', fg: '#0F764D' };
    if (cat === 'DISPATCH') return { icon: <IconUserCheck size={20} />, bg: isDark ? 'rgba(255,193,7,0.18)' : '#FFF6D6', fg: isDark ? BRAND.gold : '#855C00' };
    if (cat === 'WORKER') return { icon: <IconUsersGroup size={20} />, bg: isDark ? 'rgba(96,165,250,0.18)' : '#E5F3FB', fg: '#00679F' };
    return { icon: <IconBell size={20} />, bg: '#F1F5F9', fg: '#475569' };
  };

  return (
    <Box>
      <PageHeader
        title="Notifications"
        subtitle="Dispatch alerts, offer expiries, payment review notices, and worker updates"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Notifications' }]}
        action={
          <Button
            variant="outlined"
            startIcon={<IconChecks size={17} />}
            disabled={unreadCount === 0}
            onClick={() => markAllRead.mutate()}
          >
            Mark all read ({unreadCount})
          </Button>
        }
      />

      <AppCard noPadding>
        <Tabs
          value={tab}
          onChange={(_, val) => setTab(val)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ px: 2, borderBottom: `1px solid ${theme.palette.divider}` }}
        >
          <Tab value="ALL" label={`All (${notifications.length})`} />
          <Tab value="UNREAD" label={`Unread (${unreadCount})`} />
          <Tab value="DISPATCH" label="Dispatch" />
          <Tab value="PAYMENT" label="Payments" />
          <Tab value="ISSUE" label="Issues" />
          <Tab value="WORKER" label="Workers" />
        </Tabs>

        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
          {filtered.map((n) => {
            const visual = iconFor(n.category);
            return (
              <Box
                key={n.id}
                onClick={() => {
                  markRead.mutate(n.id);
                  if (n.bookingId) navigate(`/bookings?focus=${n.bookingId}`);
                }}
                sx={{
                  px: 3,
                  py: 2,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 2,
                  cursor: n.bookingId ? 'pointer' : 'default',
                  borderBottom: `1px solid ${theme.palette.divider}`,
                  bgcolor: n.read ? 'transparent' : isDark ? 'rgba(255,193,7,0.05)' : 'rgba(255,193,7,0.06)',
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Avatar sx={{ width: 42, height: 42, bgcolor: visual.bg, color: visual.fg, flexShrink: 0 }}>
                  {visual.icon}
                </Avatar>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                    <Typography fontWeight={n.read ? 600 : 700} fontSize="0.9rem">{n.title}</Typography>
                    {!n.read && <Chip size="small" label="New" sx={{ height: 18, fontSize: '0.65rem', bgcolor: BRAND.gold, color: BRAND.black }} />}
                    <Chip size="small" label={n.category} variant="outlined" sx={{ height: 18, fontSize: '0.65rem' }} />
                  </Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>
                    {n.subtitle}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.4 }}>
                    {formatIstDateTime(n.timestampIso)}
                  </Typography>
                </Box>
                {n.bookingId && (
                  <Button size="small" variant="outlined">
                    Open {n.bookingId}
                  </Button>
                )}
              </Box>
            );
          })}
          {filtered.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
              No notifications in this view.
            </Typography>
          )}
        </Box>
      </AppCard>
    </Box>
  );
};
