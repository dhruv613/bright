import React, { useCallback, useEffect, useState } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeModeProvider } from '@/theme/ThemeModeContext';
import { WorkerLayout } from '@/components/WorkerLayout';
import { WorkerLoginPage } from '@/pages/LoginPage';
import { TodayPage } from '@/pages/TodayPage';
import { OffersPage } from '@/pages/OffersPage';
import { JobDetailPage } from '@/pages/JobDetailPage';
import {
  HistoryPage,
  NotificationsPage,
  PaymentReportsPage,
  ProfilePage,
  SchedulePage,
} from '@/pages/SecondaryPages';
import { setWorkerUnauthorizedHandler, workerService } from '@/services/workerHttpService';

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
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  const clearSession = useCallback(() => {
    setAuthenticated(false);
    queryClient.clear();
  }, []);

  useEffect(() => {
    setWorkerUnauthorizedHandler(() => {
      clearSession();
    });

    let active = true;
    workerService
      .meAuth()
      .then((res) => {
        if (!active) return;
        if (res.user.role === 'WORKER') {
          setAuthenticated(true);
        } else {
          clearSession();
        }
      })
      .catch(() => {
        if (!active) return;
        clearSession();
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
      setWorkerUnauthorizedHandler(null);
    };
  }, [clearSession]);

  const handleLogout = useCallback(() => {
    void workerService.logout();
    clearSession();
  }, [clearSession]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeModeProvider>
        {checking ? (
          <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default' }}>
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
                    <WorkerLoginPage
                      onLogin={() => {
                        queryClient.clear();
                        setAuthenticated(true);
                      }}
                    />
                  )
                }
              />
              {authenticated ? (
                <Route element={<WorkerLayout onLogout={handleLogout} />}>
                  <Route index element={<TodayPage />} />
                  <Route path="offers" element={<OffersPage />} />
                  <Route path="jobs/:id" element={<JobDetailPage />} />
                  <Route path="schedule" element={<SchedulePage />} />
                  <Route path="history" element={<HistoryPage />} />
                  <Route path="payments" element={<PaymentReportsPage />} />
                  <Route path="notifications" element={<NotificationsPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              ) : (
                <Route path="*" element={<Navigate to="/login" replace />} />
              )}
            </Routes>
          </BrowserRouter>
        )}
      </ThemeModeProvider>
    </QueryClientProvider>
  );
};

export default App;
