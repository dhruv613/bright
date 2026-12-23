import type { ServiceArea, VehicleCategory, WashPackage } from '@/types';

export const INITIAL_WASH_PACKAGES: WashPackage[] = [
  {
    id: 'pkg_exterior',
    name: 'Exterior Wash',
    description: 'Fresh doorstep foam rinse and safe microfiber drying for everyday road dust.',
    inclusions: ['Body foam wash', 'Wheel & tyre cleaning', 'Exterior glass wipe', 'Microfiber drying'],
    durationMinutes: 40,
    prices: {
      hatchback: 299,
      sedan: 349,
      suv_muv: 399,
    },
    active: true,
  },
  {
    id: 'pkg_inside_out',
    name: 'Inside + Out',
    description: 'Complete exterior wash combined with thorough cabin vacuuming and interior wipe.',
    inclusions: [
      'Complete exterior wash',
      'Full cabin vacuum',
      'Floor mats wash & dry',
      'Dashboard & console wipe',
    ],
    durationMinutes: 60,
    prices: {
      hatchback: 549,
      sedan: 599,
      suv_muv: 699,
    },
    active: true,
    badge: 'Most Booked',
  },
  {
    id: 'pkg_deep_clean',
    name: 'Deep Clean',
    description: 'Extended detailing session covering seats, boot space, door pads, and trims.',
    inclusions: [
      'Everything in Inside + Out',
      'Detailed seat cleaning',
      'Boot area vacuum & wipe',
      'Interior trims & door panels',
    ],
    durationMinutes: 120,
    prices: {
      hatchback: 999,
      sedan: 1199,
      suv_muv: 1399,
    },
    active: true,
    badge: 'Full Detail',
  },
];

export const INITIAL_VEHICLE_CATEGORIES: VehicleCategory[] = [
  {
    key: 'hatchback',
    label: 'Hatchback',
    description: 'Compact city cars and five-door hatchbacks.',
    sampleModels: ['Maruti Swift', 'Hyundai i20', 'Maruti Baleno', 'Tata Altroz', 'Maruti WagonR'],
    active: true,
  },
  {
    key: 'sedan',
    label: 'Sedan',
    description: 'Compact and executive three-box sedans.',
    sampleModels: ['Honda City', 'Hyundai Verna', 'Honda Amaze', 'Skoda Slavia', 'Maruti Dzire'],
    active: true,
  },
  {
    key: 'suv_muv',
    label: 'SUV/MUV',
    description: 'Compact SUVs, full-size SUVs, and family MPVs.',
    sampleModels: ['Hyundai Creta', 'Kia Seltos', 'Tata Nexon', 'Mahindra XUV700', 'Maruti Ertiga'],
    active: true,
  },
];

export const INITIAL_SERVICE_AREAS: ServiceArea[] = [
  {
    id: 'area_radhanpur',
    name: 'Radhanpur Road',
    zoneLabel: 'West Mehsana (Demo)',
    travelBufferMinutes: 20,
    active: true,
    notes: 'Residential societies and bungalows — demo zone.',
  },
  {
    id: 'area_modhera',
    name: 'Modhera Road',
    zoneLabel: 'North-West Mehsana (Demo)',
    travelBufferMinutes: 20,
    active: true,
    notes: 'High morning enquiry volume — demo zone.',
  },
  {
    id: 'area_ramosana',
    name: 'Ramosana',
    zoneLabel: 'South-East Mehsana (Demo)',
    travelBufferMinutes: 20,
    active: true,
    notes: 'Bypass & apartment clusters — demo zone.',
  },
  {
    id: 'area_palavasna',
    name: 'Palavasna',
    zoneLabel: 'South Mehsana (Demo)',
    travelBufferMinutes: 20,
    active: true,
    notes: 'Independent homes and villas — demo zone.',
  },
  {
    id: 'area_gidc',
    name: 'Mehsana GIDC',
    zoneLabel: 'Industrial Belt (Demo)',
    travelBufferMinutes: 25,
    active: true,
    notes: 'Confirm gate pass permission before travel.',
  },
  {
    id: 'area_visnagar',
    name: 'Visnagar Road',
    zoneLabel: 'East Mehsana (Demo)',
    travelBufferMinutes: 20,
    active: true,
    notes: 'Society parking check recommended.',
  },
  {
    id: 'area_nagalpur',
    name: 'Nagalpur',
    zoneLabel: 'Central-East Mehsana (Demo)',
    travelBufferMinutes: 20,
    active: true,
    notes: 'Demo zone pending final owner PIN confirmation.',
  },
  {
    id: 'area_highway',
    name: 'Highway Circle',
    zoneLabel: 'Central Mehsana (Demo)',
    travelBufferMinutes: 20,
    active: false,
    notes: 'Paused for demo scheduling toggle.',
  },
];
