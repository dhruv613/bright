import React, { useState } from 'react';
import {
  Avatar,
  Badge,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  IconBell,
  IconBolt,
  IconCalendarEvent,
  IconHistory,
  IconHome,
  IconLogout,
  IconMenu2,
  IconMoon,
  IconReceiptRupee,
  IconSun,
  IconUser,
} from '@tabler/icons-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BrightLogo } from './BrightLogo';
import { BRAND } from '@/theme/palette';
import { useThemeMode } from '@/theme/ThemeModeContext';
import { useWorkerNotifications, useWorkerOffers, useWorkerProfile } from '@/hooks/useWorkerData';

export const SIDEBAR_EXPANDED = 270;
export const SIDEBAR_COLLAPSED = 87;

interface WorkerLayoutProps {
  onLogout: () => void;
}

export const WorkerLayout: React.FC<WorkerLayoutProps> = ({ onLogout }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const isDesktop = useMediaQuery(theme.breakpoints.up('lg'));
  const location = useLocation();
  const { mode, toggleMode } = useThemeMode();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const { data: profile } = useWorkerProfile();
  const { data: offersData } = useWorkerOffers();
  const { data: notifData } = useWorkerNotifications();

  const offerCount = offersData?.offers.length ?? 0;
  const unreadCount = (notifData?.notifications ?? []).filter((n) => !n.read).length;

  const navItems = [
    { label: 'Today', to: '/', icon: <IconHome size={20} />, badge: 0 },
    { label: 'Nearby Offers', to: '/offers', icon: <IconBolt size={20} />, badge: offerCount },
    { label: 'My Schedule', to: '/schedule', icon: <IconCalendarEvent size={20} />, badge: 0 },
    { label: 'History', to: '/history', icon: <IconHistory size={20} />, badge: 0 },
    { label: 'Payment Reports', to: '/payments', icon: <IconReceiptRupee size={20} />, badge: 0 },
    { label: 'Notifications', to: '/notifications', icon: <IconBell size={20} />, badge: unreadCount },
    { label: 'Profile', to: '/profile', icon: <IconUser size={20} />, badge: 0 },
  ];

  const isCollapsed = isDesktop && collapsed;
  const drawerWidth = isCollapsed ? SIDEBAR_COLLAPSED : SIDEBAR_EXPANDED;

  const sidebarContent = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', p: isCollapsed ? 1.5 : 2.25 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: isCollapsed ? 'center' : 'flex-start', mb: 3, px: isCollapsed ? 0 : 0.75 }}>
        <BrightLogo collapsed={isCollapsed} />
      </Box>

      <List component="div" sx={{ flex: 1, p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        {navItems.map((item) => {
          const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
          return (
            <ListItemButton
              key={item.to}
              component={NavLink}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              sx={{
                borderRadius: '12px',
                minHeight: 44,
                justifyContent: isCollapsed ? 'center' : 'flex-start',
                px: isCollapsed ? 1 : 1.5,
                bgcolor: active
                  ? isDark ? BRAND.goldSoftDark : BRAND.goldSoftLight
                  : 'transparent',
                color: active
                  ? isDark ? BRAND.gold : BRAND.black
                  : 'text.secondary',
                '&:hover': {
                  bgcolor: active
                    ? isDark ? BRAND.goldSoftDark : BRAND.goldSoftLight
                    : 'action.hover',
                },
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: isCollapsed ? 0 : 34,
                  color: 'inherit',
                  justifyContent: 'center',
                }}
              >
                <Badge color="warning" badgeContent={item.badge} max={9}>
                  {item.icon}
                </Badge>
              </ListItemIcon>
              {!isCollapsed && (
                <ListItemText
                  primary={item.label}
                  primaryTypographyProps={{ fontSize: '0.87rem', fontWeight: active ? 700 : 500 }}
                />
              )}
            </ListItemButton>
          );
        })}
      </List>

      <Box sx={{ pt: 2, borderTop: `1px solid ${theme.palette.divider}` }}>
        {!isCollapsed && profile && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.5, px: 0.5 }}>
            <Avatar
              src={profile.avatarUrl || undefined}
              alt={profile.name}
              sx={{ width: 34, height: 34, bgcolor: profile.avatarColor, color: theme.palette.getContrastText(profile.avatarColor), fontSize: '0.78rem', fontWeight: 800 }}
            >
              {profile.avatarInitials}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography fontSize="0.82rem" fontWeight={700} noWrap>
                {profile.name}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap>
                {profile.shiftLabel}
              </Typography>
            </Box>
          </Box>
        )}
        <Button
          fullWidth
          variant="outlined"
          color="inherit"
          startIcon={!isCollapsed ? <IconLogout size={18} /> : undefined}
          onClick={() => setLogoutOpen(true)}
          sx={{ minHeight: 42, justifyContent: isCollapsed ? 'center' : 'flex-start', px: isCollapsed ? 0 : 1.5 }}
          aria-label="Sign out"
        >
          {isCollapsed ? <IconLogout size={18} /> : 'Sign Out'}
        </Button>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', display: 'flex', overflowX: 'clip' }}>
      {/* Desktop Floating Sidebar */}
      {isDesktop && (
        <Box
          component="nav"
          sx={{
            position: 'fixed',
            top: 20,
            left: 20,
            bottom: 20,
            width: drawerWidth,
            borderRadius: '18px',
            bgcolor: 'background.paper',
            border: isDark ? '1px solid rgba(255,255,255,0.06)' : 'none',
            boxShadow: isDark ? '0 4px 18px rgba(0,0,0,0.32)' : '0 2px 10px rgba(37,83,185,0.07)',
            transition: 'width 180ms cubic-bezier(0.4, 0, 0.2, 1)',
            zIndex: 100,
          }}
        >
          {sidebarContent}
        </Box>
      )}

      {/* Mobile Drawer */}
      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        PaperProps={{ sx: { width: 270, bgcolor: 'background.paper' } }}
      >
        {sidebarContent}
      </Drawer>

      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          ml: isDesktop ? `${drawerWidth + 20}px` : 0,
          px: { xs: 1.5, sm: 2.5, lg: 3 },
          pt: { xs: 1.25, sm: 2, lg: '20px' },
          pb: 8,
          transition: 'margin-left 180ms cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        <Box sx={{ maxWidth: 1400, mx: 'auto', width: '100%', minWidth: 0 }}>
          {/* Sticky Header */}
          <Box
            component="header"
            sx={{
              height: { xs: 62, lg: 70 },
              px: { xs: 1.5, sm: 2.5 },
              mb: 3,
              borderRadius: '16px',
              bgcolor: 'background.paper',
              border: isDark ? '1px solid rgba(255,255,255,0.06)' : 'none',
              boxShadow: isDark ? '0 4px 18px rgba(0,0,0,0.32)' : '0 2px 10px rgba(37,83,185,0.07)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1.5,
              position: 'sticky',
              top: { xs: 10, lg: 20 },
              zIndex: 90,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
              <IconButton
                onClick={() => (isDesktop ? setCollapsed((p) => !p) : setMobileOpen(true))}
                aria-label="Toggle navigation menu"
                sx={{ width: 44, height: 44 }}
              >
                <IconMenu2 size={21} />
              </IconButton>
              {!isDesktop && <BrightLogo size="sm" />}
              {isDesktop && profile && (
                <Typography variant="body2" color="text.secondary" noWrap>
                  {profile.serviceAreas.length} active Mehsana area(s) · {profile.shiftLabel} IST
                </Typography>
              )}
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              {offerCount > 0 && (
                <Button
                  component={NavLink}
                  to="/offers"
                  size="small"
                  variant="contained"
                  startIcon={<IconBolt size={16} />}
                  sx={{ borderRadius: '999px', px: 1.5, whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  {offerCount}
                  <Box
                    component="span"
                    sx={{
                      ml: 0.5,
                      // Visually hidden on phones, still read out by screen readers.
                      position: { xs: 'absolute', sm: 'static' },
                      width: { xs: '1px', sm: 'auto' },
                      height: { xs: '1px', sm: 'auto' },
                      overflow: 'hidden',
                      clipPath: { xs: 'inset(50%)', sm: 'none' },
                    }}
                  >
                    New
                  </Box>
                </Button>
              )}
              <Tooltip title={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
                <IconButton onClick={toggleMode} aria-label="Toggle theme" sx={{ width: 44, height: 44 }}>
                  {mode === 'dark' ? <IconSun size={20} /> : <IconMoon size={20} />}
                </IconButton>
              </Tooltip>
              <IconButton
                component={NavLink}
                to="/notifications"
                aria-label={unreadCount ? `${unreadCount} unread notifications` : 'Notifications'}
                sx={{ width: 44, height: 44 }}
              >
                <Badge color="warning" badgeContent={unreadCount} max={9}>
                  <IconBell size={20} />
                </Badge>
              </IconButton>
            </Box>
          </Box>

          <Box component="main" sx={{ minWidth: 0 }}>
            <Outlet />
          </Box>
        </Box>
      </Box>

      <Dialog open={logoutOpen} onClose={() => setLogoutOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Sign out of Worker Panel?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Your active session will be revoked and all cached visit details cleared from this phone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="outlined" onClick={() => setLogoutOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              setLogoutOpen(false);
              onLogout();
            }}
          >
            Sign Out
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
