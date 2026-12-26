import React, { useState } from 'react';
import { Box } from '@mui/material';
import { Outlet, useNavigate } from 'react-router-dom';
import { Sidebar, SIDEBAR_COLLAPSED, SIDEBAR_EXPANDED } from './Sidebar';
import { Header } from './Header';
import { CurrentAdminContext, toAdminUser, UpdateCurrentAdminContext } from '@/hooks/useCurrentAdmin';
import { useBookings, useMarkNotificationRead, useNotifications, useWorkers } from '@/hooks/useAdminData';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { getTodayIst } from '@/utils/format';
import { API_CONFIG, type AuthUser } from '@/services';

interface AdminLayoutProps {
  onLogout: () => void;
  currentUser?: AuthUser | null;
  onProfileUpdated?: (user: AuthUser) => void;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  onLogout,
  currentUser,
  onProfileUpdated,
}) => {
  const navigate = useNavigate();
  const todayIst = getTodayIst();

  const [mockUser, setMockUser] = useState<AuthUser | null>(null);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  const { data: bookings = [] } = useBookings();
  const { data: workers = [] } = useWorkers();
  const { data: notifications = [] } = useNotifications();
  const markRead = useMarkNotificationRead();

  const pendingDispatch = bookings.filter(
    (b) => b.status === 'REQUESTED' || b.status === 'OFFERED',
  ).length;
  const urgentBookings = bookings.filter(
    (b) =>
      b.bookingDate === todayIst &&
      (b.status === 'REQUESTED' || b.issueReport?.resolved === false),
  ).length;
  const unreadNotifications = notifications.filter((n) => !n.read).length;

  const desktopLeftOffset = desktopCollapsed ? SIDEBAR_COLLAPSED + 20 : SIDEBAR_EXPANDED + 20;

  const effectiveAdmin = toAdminUser(currentUser ?? mockUser);
  const handleProfileUpdated = (updated: AuthUser) => {
    if (onProfileUpdated) onProfileUpdated(updated);
    else setMockUser(updated);
  };

  return (
    <CurrentAdminContext.Provider value={effectiveAdmin}>
    <UpdateCurrentAdminContext.Provider value={handleProfileUpdated}>
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: 'background.default',
        display: 'flex',
        width: '100%',
        overflowX: 'clip',
      }}
    >
      <Sidebar
        desktopCollapsed={desktopCollapsed}
        hovered={sidebarHovered}
        onHoverChange={setSidebarHovered}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        onLogoutClick={() => setLogoutDialogOpen(true)}
        badges={{ urgentBookings, pendingDispatch, unreadNotifications }}
      />

      <Box
        sx={{
          flexGrow: 1,
          minWidth: 0,
          ml: { xs: 0, lg: `${desktopLeftOffset}px` },
          px: { xs: 1.5, sm: 2.5, lg: 3 },
          pt: { xs: 1.25, sm: 2, lg: '20px' },
          pb: 6,
          transition: 'margin-left 180ms cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        <Box sx={{ maxWidth: 1400, mx: 'auto', width: '100%', minWidth: 0 }}>
          <Header
            onToggleDesktopCollapse={() => setDesktopCollapsed((prev) => !prev)}
            onOpenMobileDrawer={() => setMobileOpen(true)}
            onLogoutClick={() => setLogoutDialogOpen(true)}
            onMarkNotificationRead={(id) => markRead.mutate(id)}
            bookings={bookings}
            workers={workers}
            notifications={notifications}
          />
          <Box component="main" sx={{ minWidth: 0 }}>
            <Outlet />
          </Box>
        </Box>
      </Box>

      <ConfirmDialog
        open={logoutDialogOpen}
        title="Sign out of Bright Admin?"
        description={
          API_CONFIG.useMocks
            ? 'This ends your mock session and returns to sign-in.'
            : 'This revokes your active server session and clears cached booking data on this device.'
        }
        confirmLabel="Log out"
        confirmColor="error"
        onClose={() => setLogoutDialogOpen(false)}
        onConfirm={() => {
          setLogoutDialogOpen(false);
          onLogout();
          navigate('/login');
        }}
      />
    </Box>
    </UpdateCurrentAdminContext.Provider>
    </CurrentAdminContext.Provider>
  );
};
