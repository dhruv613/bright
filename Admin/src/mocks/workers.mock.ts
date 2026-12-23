import type { Worker } from '@/types';

const ALL_DEMO_AREAS = [
  'Radhanpur Road',
  'Modhera Road',
  'Ramosana',
  'Palavasna',
  'Mehsana GIDC',
  'Visnagar Road',
  'Nagalpur',
];

export const INITIAL_WORKERS: Worker[] = [
  {
    id: 'wrk_jay',
    name: 'Jay Patel',
    phone: '+91 98XXX XX101',
    avatarInitials: 'JP',
    avatarColor: '#FFC107',
    shiftStartMinutes: 480, // 08:00 AM
    shiftEndMinutes: 1020, // 05:00 PM
    active: true,
    serviceAreas: ALL_DEMO_AREAS,
    leaves: [],
    joinedDate: '2026-08-12',
    roleLabel: 'Senior Wash Specialist',
  },
  {
    id: 'wrk_kunal',
    name: 'Kunal Shah',
    phone: '+91 98XXX XX102',
    avatarInitials: 'KS',
    avatarColor: '#0074BA',
    shiftStartMinutes: 510, // 08:30 AM
    shiftEndMinutes: 1050, // 05:30 PM
    active: true,
    serviceAreas: ALL_DEMO_AREAS,
    leaves: [],
    joinedDate: '2026-09-04',
    roleLabel: 'Doorstep Wash Specialist',
  },
  {
    id: 'wrk_ravi',
    name: 'Ravi Makwana',
    phone: '+91 98XXX XX103',
    avatarInitials: 'RM',
    avatarColor: '#138A5B',
    shiftStartMinutes: 540, // 09:00 AM
    shiftEndMinutes: 1080, // 06:00 PM
    active: true,
    serviceAreas: ['Radhanpur Road', 'Modhera Road', 'Ramosana', 'Palavasna', 'Visnagar Road', 'Nagalpur'],
    leaves: [
      {
        id: 'lv_ravi_1',
        startDate: '2026-12-25',
        endDate: '2026-12-26',
        reason: 'Family function',
      },
    ],
    joinedDate: '2026-09-20',
    roleLabel: 'Interior Detail Specialist',
  },
  {
    id: 'wrk_chirag',
    name: 'Chirag Solanki',
    phone: '+91 98XXX XX104',
    avatarInitials: 'CS',
    avatarColor: '#7C3AED',
    shiftStartMinutes: 480, // 08:00 AM
    shiftEndMinutes: 960, // 04:00 PM
    active: true,
    serviceAreas: ['Radhanpur Road', 'Modhera Road', 'Mehsana GIDC', 'Visnagar Road'],
    leaves: [
      {
        id: 'lv_chirag_1',
        startDate: '2026-12-22',
        endDate: '2026-12-22',
        reason: 'Personal leave',
      },
    ],
    joinedDate: '2026-10-15',
    roleLabel: 'Wash Associate',
  },
];
