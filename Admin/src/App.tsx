import React, { useCallback, useEffect, useState } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeModeProvider } from '@/theme/ThemeModeContext';
import { ToastProvider } from '@/components/common/ToastProvider';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { DashboardPage } from '@/pages/DashboardPage';
import { BookingsPage } from '@/pages/BookingsPage';
import { CalendarPage } from '@/pages/CalendarPage';
import { WorkerAssignmentPage } from '@/pages/WorkerAssignmentPage';
import { WorkersPage } from '@/pages/WorkersPage';
import { CustomersPage } from '@/pages/CustomersPage';
import { WashPackagesPage } from '@/pages/WashPackagesPage';
import { VehicleCategoriesPage } from '@/pages/VehicleCategoriesPage';
import { ServiceAreasPage } from '@/pages/ServiceAreasPage';
import { PaymentsPage } from '@/pages/PaymentsPage';
import { DailyReportsPage } from '@/pages/DailyReportsPage';
import { MonthlyReportsPage } from '@/pages/MonthlyReportsPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { CompanySettingsPage } from '@/pages/CompanySettingsPage';
import { AdminProfilePage } from '@/pages/AdminProfilePage';
import { LoginPage } from '@/pages/LoginPage';
import { API_CONFIG, authService, setUnauthorizedHandler, type AuthUser } from '@/services';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      refetchOnWindowFocus: true,
      retry: 1,
    },
  },
});

const ROUTER_BASENAME = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';

export const App: React.FC = () => {
  const [authChecking, setAuthChecking] = useState(!API_CONFIG.useMocks);
  const [authenticated, setAuthenticated] = useState(API_CONFIG.useMocks);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const handleLogoutState = useCallback(() => {
    setAuthenticated(false);
    setCurrentUser(null);
    queryClient.clear();
  }, []);

  useEffect(() => {
    if (API_CONFIG.useMocks) return;

    setUnauthorizedHandler(() => {
      handleLogoutState();
    });

    let active = true;
    authService
      .me()
      .then((res) => {
        if (!active) return;
        if (res.user.role === 'ADMIN') {
          setCurrentUser(res.user);
          setAuthenticated(true);
        } else {
          handleLogoutState();
        }
      })
      .catch(() => {
        if (!active) return;
        handleLogoutState();
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });

    return () => {
      active = false;
      setUnauthorizedHandler(null);
    };
  }, [handleLogoutState]);

  const handleLogin = useCallback((user?: AuthUser) => {
    queryClient.clear();
    if (user) setCurrentUser(user);
    setAuthenticated(true);
  }, []);

  const handleLogout = useCallback(() => {
    if (!API_CONFIG.useMocks) {
      void authService.logout();
    }
    handleLogoutState();
  }, [handleLogoutState]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeModeProvider>
        <ToastProvider>
          {authChecking ? (
            <Box
              sx={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: 'background.default',
              }}
            >
              <CircularProgress />
            </Box>
          ) : (
            <BrowserRouter basename={ROUTER_BASENAME}>
              <Routes>
                <Route
                  path="/login"
                  element={
                    authenticated ? (
                      <Navigate to="/" replace />
                    ) : (
                      <LoginPage onLogin={handleLogin} />
                    )
                  }
                />
                {authenticated ? (
                  <Route
                    element={
                      <AdminLayout
                        onLogout={handleLogout}
                        currentUser={currentUser}
                        onProfileUpdated={setCurrentUser}
                      />
                    }
                  >
                    <Route index element={<DashboardPage />} />
                    <Route path="bookings" element={<BookingsPage />} />
                    <Route path="calendar" element={<CalendarPage />} />
                    <Route path="assignments" element={<WorkerAssignmentPage />} />
                    <Route path="workers" element={<WorkersPage />} />
                    <Route path="customers" element={<CustomersPage />} />
                    <Route path="packages" element={<WashPackagesPage />} />
                    <Route path="vehicles" element={<VehicleCategoriesPage />} />
                    <Route path="service-areas" element={<ServiceAreasPage />} />
                    <Route path="payments" element={<PaymentsPage />} />
                    <Route path="reports/daily" element={<DailyReportsPage />} />
                    <Route path="reports/monthly" element={<MonthlyReportsPage />} />
                    <Route path="notifications" element={<NotificationsPage />} />
                    <Route path="settings" element={<CompanySettingsPage />} />
                    <Route path="profile" element={<AdminProfilePage />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Route>
                ) : (
                  <Route path="*" element={<Navigate to="/login" replace />} />
                )}
              </Routes>
            </BrowserRouter>
          )}
        </ToastProvider>
      </ThemeModeProvider>
    </QueryClientProvider>
  );
};

export default App;
