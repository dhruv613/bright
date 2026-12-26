import { createContext, useContext } from 'react';
import type { AuthUser } from '@/services';
import type { AdminUser } from '@/types';

const DEFAULT_ADMIN_USER: AdminUser = {
  name: '',
  role: 'Operations Admin',
  email: '',
  phone: '',
  avatarInitials: 'AD',
  avatarUrl: null,
};

export const toAdminUser = (user?: AuthUser | null): AdminUser =>
  user
    ? {
        name: user.name,
        role: 'Operations Admin',
        email: user.email,
        phone: user.phone,
        avatarInitials: user.avatarInitials,
        avatarUrl: user.avatarUrl ?? null,
      }
    : DEFAULT_ADMIN_USER;

export const CurrentAdminContext = createContext<AdminUser>(DEFAULT_ADMIN_USER);

export const UpdateCurrentAdminContext = createContext<(user: AuthUser) => void>(() => {});

/** The currently signed-in admin user. */
export const useCurrentAdmin = () => useContext(CurrentAdminContext);

export const useUpdateCurrentAdmin = () => useContext(UpdateCurrentAdminContext);
