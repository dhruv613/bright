import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { customerAuthApi, type CustomerUser } from '@/services/api';

interface CustomerAuthContextValue {
  customer: CustomerUser | null;
  loading: boolean;
  setCustomer: (user: CustomerUser | null) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const CustomerAuthContext = createContext<CustomerAuthContextValue>({
  customer: null,
  loading: true,
  setCustomer: () => undefined,
  refresh: async () => undefined,
  logout: async () => undefined,
});

export const CustomerAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [customer, setCustomer] = useState<CustomerUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await customerAuthApi.me();
      setCustomer(res.user);
    } catch {
      setCustomer(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await customerAuthApi.logout();
    } catch {
      // ignore network error on logout
    } finally {
      setCustomer(null);
    }
  }, []);

  return (
    <CustomerAuthContext.Provider value={{ customer, loading, setCustomer, refresh, logout }}>
      {children}
    </CustomerAuthContext.Provider>
  );
};

export const useCustomerAuth = () => useContext(CustomerAuthContext);
