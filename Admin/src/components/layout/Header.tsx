import React, { useEffect, useState } from 'react';
import {
  Avatar,
  Badge,
  Box,
  Button,
  IconButton,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  IconBell,
  IconCalendar,
  IconMenu2,
  IconMoon,
  IconSearch,
  IconSun,
} from '@tabler/icons-react';
import { useThemeMode } from '@/theme/ThemeModeContext';
import { BRAND } from '@/theme/palette';
import { useCurrentAdmin } from '@/hooks/useCurrentAdmin';
import { formatIstHeaderDate } from '@/utils/format';
import type { Booking, NotificationItem, Worker } from '@/types';
import { SearchPopover } from './SearchPopover';
import { NotificationsPopover } from './NotificationsPopover';
import { ProfilePopover } from './ProfilePopover';

interface HeaderProps {
  onToggleDesktopCollapse: () => void;
  onOpenMobileDrawer: () => void;
  onLogoutClick: () => void;
  onMarkNotificationRead: (id: string) => void;
  bookings: Booking[];
  workers: Worker[];
  notifications: NotificationItem[];
}

export const Header: React.FC<HeaderProps> = ({
  onToggleDesktopCollapse,
  onOpenMobileDrawer,
  onLogoutClick,
  onMarkNotificationRead,
  bookings,
  workers,
  notifications,
}) => {
  const theme = useTheme();
  const adminUser = useCurrentAdmin();
  const isDark = theme.palette.mode === 'dark';
  const isMdUp = useMediaQuery(theme.breakpoints.up('md'));
  const { mode, toggleMode } = useThemeMode();

  const [searchAnchor, setSearchAnchor] = useState<HTMLElement | null>(null);
  const [notifAnchor, setNotifAnchor] = useState<HTMLElement | null>(null);
  const [profileAnchor, setProfileAnchor] = useState<HTMLElement | null>(null);

  // Close search popover when crossing breakpoint so anchorEl never becomes display:none
  useEffect(() => {
    setSearchAnchor(null);
  }, [isMdUp]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <Box
      component="header"
      sx={{
        position: 'sticky',
        top: { xs: 10, sm: 16, lg: 20 },
        zIndex: 1050,
        minHeight: { xs: 62, sm: 70 },
        px: { xs: 1.5, sm: 2.5 },
        borderRadius: '16px',
        bgcolor: isDark ? '#111C2D' : '#FFFFFF',
        border: isDark ? '1px solid rgba(255,255,255,0.08)' : 'none',
        boxShadow: isDark
          ? '0 6px 20px rgba(0, 0, 0, 0.42)'
          : '0 4px 16px rgba(37, 83, 185, 0.1)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1,
        mb: 3,
      }}
    >
      {/* Left Cluster */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.75, sm: 1.5 }, minWidth: 0 }}>
        <IconButton
          onClick={onOpenMobileDrawer}
          aria-label="Open navigation menu"
          sx={{ display: { xs: 'inline-flex', lg: 'none' }, color: 'text.primary' }}
        >
          <IconMenu2 size={22} stroke={1.8} />
        </IconButton>

        <Tooltip title="Toggle sidebar" arrow>
          <IconButton
            onClick={onToggleDesktopCollapse}
            aria-label="Collapse or expand sidebar"
            sx={{ display: { xs: 'none', lg: 'inline-flex' }, color: 'text.primary' }}
          >
            <IconMenu2 size={21} stroke={1.8} />
          </IconButton>
        </Tooltip>

        {/* Current Date Pill (IST) */}
        <Box
          sx={{
            display: { xs: 'none', sm: 'inline-flex' },
            alignItems: 'center',
            gap: 0.75,
            px: 1.4,
            py: 0.65,
            borderRadius: '999px',
            bgcolor: isDark ? 'rgba(255,255,255,0.05)' : '#F4F7FB',
            color: 'text.secondary',
            fontSize: '0.76rem',
            fontWeight: 600,
            whiteSpace: 'nowrap',
          }}
        >
          <IconCalendar size={15} stroke={1.8} />
          {formatIstHeaderDate()} · IST
        </Box>
      </Box>

      {/* Right Cluster */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.25, sm: 1 }, flexShrink: 0 }}>
        {/* Desktop Search Pill */}
        <Button
          onClick={(e) => setSearchAnchor(e.currentTarget)}
          startIcon={<IconSearch size={17} stroke={1.8} />}
          sx={{
            display: { xs: 'none', md: 'inline-flex' },
            borderRadius: '999px',
            border: `1px solid ${theme.palette.divider}`,
            color: 'text.secondary',
            px: 2,
            py: 0.75,
            fontSize: '0.82rem',
            fontWeight: 500,
            bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#FAFBFD',
            '&:hover': {
              borderColor: BRAND.gold,
              bgcolor: isDark ? 'rgba(255,193,7,0.08)' : '#FFFDF4',
              color: 'text.primary',
            },
          }}
        >
          Search bookings...
        </Button>

        {/* Mobile Compact Search Button */}
        <IconButton
          onClick={(e) => setSearchAnchor(e.currentTarget)}
          aria-label="Search"
          sx={{ display: { xs: 'inline-flex', md: 'none' }, color: 'text.primary' }}
        >
          <IconSearch size={20} stroke={1.8} />
        </IconButton>

        {/* Light / Dark Mode Toggle */}
        <Tooltip title={mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} arrow>
          <IconButton
            onClick={toggleMode}
            aria-label="Toggle color theme"
            sx={{ color: 'text.primary' }}
          >
            {mode === 'light' ? <IconMoon size={20} stroke={1.8} /> : <IconSun size={20} stroke={1.8} />}
          </IconButton>
        </Tooltip>

        {/* Notifications Bell */}
        <Tooltip title="Notifications" arrow>
          <IconButton
            onClick={(e) => setNotifAnchor(e.currentTarget)}
            aria-label="Notifications"
            sx={{ color: 'text.primary' }}
          >
            <Badge
              variant="dot"
              invisible={unreadCount === 0}
              sx={{
                '& .MuiBadge-dot': {
                  bgcolor: BRAND.gold,
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  border: `2px solid ${theme.palette.background.paper}`,
                },
              }}
            >
              <IconBell size={20} stroke={1.8} />
            </Badge>
          </IconButton>
        </Tooltip>

        {/* Profile Trigger */}
        <Box
          onClick={(e) => setProfileAnchor(e.currentTarget)}
          role="button"
          tabIndex={0}
          title="Open admin profile menu"
          aria-haspopup="menu"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              setProfileAnchor(e.currentTarget);
            }
          }}
          sx={{
            ml: { xs: 0.25, sm: 0.75 },
            pl: { xs: 0, sm: 0.5 },
            pr: { xs: 0, sm: 1 },
            py: 0.4,
            borderRadius: '999px',
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            cursor: 'pointer',
            transition: 'background-color 150ms ease',
            '&:hover': { bgcolor: 'action.hover' },
          }}
        >
          <Avatar
            src={adminUser.avatarUrl || undefined}
            alt={adminUser.name}
            sx={{
              width: { xs: 34, sm: 38 },
              height: { xs: 34, sm: 38 },
              bgcolor: BRAND.black,
              color: BRAND.gold,
              fontSize: '0.8rem',
              fontWeight: 700,
              border: `2px solid ${BRAND.gold}`,
            }}
          >
            {adminUser.avatarInitials}
          </Avatar>
          <Box sx={{ display: { xs: 'none', sm: 'block' }, lineHeight: 1.15 }}>
            <Typography sx={{ fontSize: '0.84rem', fontWeight: 700, color: 'text.primary', whiteSpace: 'nowrap' }}>
              {adminUser.name}
            </Typography>
            <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary', whiteSpace: 'nowrap' }}>
              Admin
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Popovers */}
      <SearchPopover
        anchorEl={searchAnchor}
        onClose={() => setSearchAnchor(null)}
        bookings={bookings}
        workers={workers}
      />
      <NotificationsPopover
        anchorEl={notifAnchor}
        onClose={() => setNotifAnchor(null)}
        notifications={notifications}
        onMarkRead={onMarkNotificationRead}
      />
      <ProfilePopover
        anchorEl={profileAnchor}
        onClose={() => setProfileAnchor(null)}
        onLogoutClick={onLogoutClick}
      />
    </Box>
  );
};
