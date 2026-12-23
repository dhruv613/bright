import { createContext, useContext } from 'react';
import { DEMO_ADMIN_USER } from '@/mocks/company.mock';
import type { AuthUser } from '@/services';
import type { AdminUser } from '@/types';

export const toAdminUser = (user?: AuthUser | null): AdminUser =>
  user
    ? {
        name: user.name,
        role: DEMO_ADMIN_USER.role,
        email: user.email,
        phone: user.phone,
        avatarInitials: user.avatarInitials,
      }
    : DEMO_ADMIN_USER;

export const CurrentAdminContext = createContext<AdminUser>(DEMO_ADMIN_USER);

/** The signed-in admin; falls back to the demo profile in mock mode. */
export const useCurrentAdmin = () => useContext(CurrentAdminContext);
