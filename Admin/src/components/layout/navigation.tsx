import React from 'react';
import {
  IconBell,
  IconCalendarEvent,
  IconCalendarStats,
  IconCar,
  IconClipboardList,
  IconFileAnalytics,
  IconLayoutDashboard,
  IconLogout,
  IconMapPin,
  IconReceiptRupee,
  IconReportMoney,
  IconSettings,
  IconSparkles,
  IconUserCircle,
  IconUserCheck,
  IconUsers,
  IconUsersGroup,
} from '@tabler/icons-react';

export interface NavItem {
  id: string;
  label: string;
  path?: string;
  icon: React.ReactNode;
  badgeKey?: 'urgentBookings' | 'pendingDispatch' | 'unreadNotifications';
  action?: 'logout';
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const SIDEBAR_SECTIONS: NavSection[] = [
  {
    title: 'MAIN',
    items: [
      { id: 'dashboard', label: 'Dashboard', path: '/', icon: <IconLayoutDashboard size={20} stroke={1.75} /> },
    ],
  },
  {
    title: 'OPERATIONS',
    items: [
      {
        id: 'bookings',
        label: 'Bookings',
        path: '/bookings',
        icon: <IconClipboardList size={20} stroke={1.75} />,
        badgeKey: 'urgentBookings',
      },
      { id: 'calendar', label: 'Booking Calendar', path: '/calendar', icon: <IconCalendarEvent size={20} stroke={1.75} /> },
      {
        id: 'assignments',
        label: 'Worker Assignment',
        path: '/assignments',
        icon: <IconUserCheck size={20} stroke={1.75} />,
        badgeKey: 'pendingDispatch',
      },
      { id: 'workers', label: 'Workers', path: '/workers', icon: <IconUsersGroup size={20} stroke={1.75} /> },
      { id: 'customers', label: 'Customers', path: '/customers', icon: <IconUsers size={20} stroke={1.75} /> },
    ],
  },
  {
    title: 'SERVICES',
    items: [
      { id: 'packages', label: 'Wash Packages', path: '/packages', icon: <IconSparkles size={20} stroke={1.75} /> },
      { id: 'vehicles', label: 'Vehicle Categories', path: '/vehicles', icon: <IconCar size={20} stroke={1.75} /> },
      { id: 'service-areas', label: 'Service Areas', path: '/service-areas', icon: <IconMapPin size={20} stroke={1.75} /> },
    ],
  },
  {
    title: 'FINANCE',
    items: [
      { id: 'payments', label: 'Payments', path: '/payments', icon: <IconReceiptRupee size={20} stroke={1.75} /> },
      { id: 'daily-reports', label: 'Daily Reports', path: '/reports/daily', icon: <IconCalendarStats size={20} stroke={1.75} /> },
      { id: 'monthly-reports', label: 'Monthly Reports', path: '/reports/monthly', icon: <IconFileAnalytics size={20} stroke={1.75} /> },
    ],
  },
  {
    title: 'MANAGEMENT',
    items: [
      {
        id: 'notifications',
        label: 'Notifications',
        path: '/notifications',
        icon: <IconBell size={20} stroke={1.75} />,
        badgeKey: 'unreadNotifications',
      },
      { id: 'settings', label: 'Company Settings', path: '/settings', icon: <IconSettings size={20} stroke={1.75} /> },
      { id: 'profile', label: 'Admin Profile', path: '/profile', icon: <IconUserCircle size={20} stroke={1.75} /> },
      { id: 'logout', label: 'Logout', icon: <IconLogout size={20} stroke={1.75} />, action: 'logout' },
    ],
  },
];

export const QUICK_NAV_LINKS = SIDEBAR_SECTIONS.flatMap((section) =>
  section.items
    .filter((item): item is NavItem & { path: string } => Boolean(item.path))
    .map((item) => ({ label: item.label, path: item.path, section: section.title })),
);

export const REPORT_ICON_PREVIEW = IconReportMoney;
