import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CustomerAuthProvider } from './hooks/useCustomerAuth';
import { HomePage } from './pages/HomePage';
import { BookPage } from './pages/BookPage';
import { TrackPage } from './pages/TrackPage';
import { CustomerLoginPage } from './pages/CustomerLoginPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: true,
      retry: 1,
    },
  },
});

export const App: React.FC = () => (
  <QueryClientProvider client={queryClient}>
    <CustomerAuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<CustomerLoginPage />} />
          <Route path="/book" element={<BookPage />} />
          <Route path="/track" element={<TrackPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </CustomerAuthProvider>
  </QueryClientProvider>
);

export default App;
