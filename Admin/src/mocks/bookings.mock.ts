import type { Booking, PaymentMethod, VehicleCategoryKey } from '@/types';
import { INITIAL_WASH_PACKAGES } from './services.mock';
import { DEMO_TODAY_IST } from '@/utils/format';

const pkgById = Object.fromEntries(INITIAL_WASH_PACKAGES.map((p) => [p.id, p]));

const makeIso = (date: string, minutes: number): string => {
  const h = String(Math.floor(minutes / 60) % 24).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${date}T${h}:${m}:00+05:30`;
};

const syntheticNames = [
  'Aarav Patel',
  'Diya Shah',
  'Rohan Desai',
  'Neha Joshi',
  'Vivek Parmar',
  'Isha Mehta',
  'Parth Soni',
  'Kavya Trivedi',
  'Om Thakkar',
  'Heer Shah',
  'Manav Dave',
  'Kriti Vyas',
  'Yash Prajapati',
  'Meera Raval',
  'Harshil Patel',
  'Ananya Pandya',
];

const syntheticCars: { model: string; category: VehicleCategoryKey }[] = [
  { model: 'Hyundai Verna', category: 'sedan' },
  { model: 'Maruti Swift', category: 'hatchback' },
  { model: 'Kia Seltos', category: 'suv_muv' },
  { model: 'Honda City', category: 'sedan' },
  { model: 'Tata Nexon', category: 'suv_muv' },
  { model: 'Hyundai i20', category: 'hatchback' },
  { model: 'Maruti Baleno', category: 'hatchback' },
  { model: 'Honda Amaze', category: 'sedan' },
  { model: 'Mahindra XUV700', category: 'suv_muv' },
  { model: 'Skoda Slavia', category: 'sedan' },
  { model: 'Tata Altroz', category: 'hatchback' },
  { model: 'Hyundai Creta', category: 'suv_muv' },
  { model: 'Maruti Ertiga', category: 'suv_muv' },
  { model: 'Maruti Dzire', category: 'sedan' },
  { model: 'Maruti WagonR', category: 'hatchback' },
  { model: 'Toyota Glanza', category: 'hatchback' },
];

const demoLocalities = [
  'Radhanpur Road',
  'Modhera Road',
  'Ramosana',
  'Palavasna',
  'Mehsana GIDC',
  'Visnagar Road',
  'Nagalpur',
];

const buildCompletedHistory = (
  id: string,
  date: string,
  slotMinutes: number,
  customerIdx: number,
  pkgId: string,
  workerId: string,
  paymentMethod: PaymentMethod,
  paidDateIst = date,
  extraEvents?: Booking['events'],
  extraAttempts?: Booking['attempts'],
  paymentStatus: Booking['paymentStatus'] = 'PAID',
): Booking => {
  const pkg = pkgById[pkgId];
  const car = syntheticCars[customerIdx % syntheticCars.length];
  const amountInr = pkg.prices[car.category];
  const name = syntheticNames[customerIdx % syntheticNames.length];
  const locality = demoLocalities[customerIdx % demoLocalities.length];
  const phoneSuffix = String(100 + (customerIdx % 899)).padStart(3, '0');
  const createdIso = makeIso(date, Math.max(420, slotMinutes - 90));
  const offerIso = makeIso(date, Math.max(430, slotMinutes - 75));
  const acceptIso = makeIso(date, Math.max(435, slotMinutes - 70));
  const startIso = makeIso(date, slotMinutes + 5);
  const completedIso = makeIso(date, slotMinutes + pkg.durationMinutes + (customerIdx % 3) * 4);
  const paidIso = makeIso(paidDateIst, Math.min(1080, slotMinutes + pkg.durationMinutes + 25));

  return {
    id,
    bookingDate: date,
    slotMinutes,
    customerName: name,
    customerPhone: `9XXXX XX${phoneSuffix}`,
    vehicleModel: car.model,
    vehicleCategory: car.category,
    serviceId: pkg.id,
    serviceName: pkg.name,
    serviceInclusions: pkg.inclusions,
    durationMinutes: pkg.durationMinutes,
    amountInr,
    pricePaise: amountInr * 100,
    address: `Demo Society ${(customerIdx % 9) + 1}, House ${(customerIdx % 24) + 11}`,
    locality,
    landmark: `Near ${locality} Demo Circle`,
    accessNotes: 'Driveway parking available',
    hasParkingPermission: true,
    hasWater: true,
    hasPower: true,
    accessUncertain: false,
    status: 'COMPLETED',
    assignedWorkerId: workerId,
    actualWorkerId: workerId,
    attempts: extraAttempts ?? [
      {
        id: `att_${id}_1`,
        workerId,
        sentAtIso: offerIso,
        expiresAtIso: makeIso(date, Math.max(440, slotMinutes - 65)),
        respondedAtIso: acceptIso,
        outcome: 'ACCEPTED',
      },
    ],
    events: extraEvents ?? [
      { id: `ev_${id}_1`, timestampIso: createdIso, actor: 'Customer', action: 'Request received', tone: 'neutral' },
      { id: `ev_${id}_2`, timestampIso: offerIso, actor: 'Admin', action: `Offer sent`, tone: 'gold' },
      { id: `ev_${id}_3`, timestampIso: acceptIso, actor: 'Worker', action: 'Offer accepted', tone: 'info' },
      { id: `ev_${id}_4`, timestampIso: startIso, actor: 'Worker', action: 'Wash started', tone: 'info' },
      { id: `ev_${id}_5`, timestampIso: completedIso, actor: 'Worker', action: 'Wash completed', tone: 'success' },
      ...(paymentStatus === 'PAID'
        ? [{ id: `ev_${id}_6`, timestampIso: paidIso, actor: 'Admin', action: `Payment confirmed · ${paymentMethod}`, tone: 'success' as const }]
        : []),
    ],
    paymentStatus,
    paymentMethod: paymentStatus === 'PAID' || paymentStatus === 'PENDING_REVIEW' ? paymentMethod : undefined,
    paidAtIso: paymentStatus === 'PAID' ? paidIso : undefined,
    paidDateIst: paymentStatus === 'PAID' ? paidDateIst : undefined,
    collectorWorkerId: paymentStatus === 'PAID' ? workerId : null,
    paymentReportedByWorkerId: paymentStatus === 'PENDING_REVIEW' ? workerId : null,
    createdAtIso: createdIso,
    createdDateIst: date,
    actualStartIso: startIso,
    completedAtIso: completedIso,
    completedDateIst: date,
    source: customerIdx % 4 === 0 ? 'PHONE_MANUAL' : 'WEBSITE',
  };
};

// Dynamic live countdown (~7 min 30s from page load) for the active OFFERED booking
const nowMs = Date.now();
const liveOfferSentIso = new Date(nowMs - 150 * 1000).toISOString();
const liveOfferExpiresIso = new Date(nowMs + 450 * 1000).toISOString();

const TODAY_BOOKINGS: Booking[] = [
  // 1. Unassigned - fresh request
  {
    id: 'BRG-1056',
    bookingDate: DEMO_TODAY_IST,
    slotMinutes: 720, // 12:00 PM
    customerName: 'Aarav Patel',
    customerPhone: '9XXXX XX056',
    vehicleModel: 'Hyundai Verna',
    vehicleCategory: 'sedan',
    serviceId: 'pkg_inside_out',
    serviceName: 'Inside + Out',
    serviceInclusions: pkgById.pkg_inside_out.inclusions,
    durationMinutes: 60,
    amountInr: 599,
    pricePaise: 59900,
    address: 'Shanti Villa 14, Near Green Park (Demo)',
    locality: 'Radhanpur Road',
    landmark: 'Opposite Demo Garden',
    accessNotes: 'Covered porch parking. Water tap next to gate.',
    hasParkingPermission: true,
    hasWater: true,
    hasPower: true,
    accessUncertain: false,
    status: 'REQUESTED',
    assignedWorkerId: null,
    actualWorkerId: null,
    attempts: [],
    events: [
      { id: 'ev_1056_1', timestampIso: makeIso(DEMO_TODAY_IST, 610), actor: 'Customer', action: 'Request received', detail: 'Inside + Out · Sedan (₹599 demo)', tone: 'neutral' },
    ],
    paymentStatus: 'UNPAID',
    createdAtIso: makeIso(DEMO_TODAY_IST, 610),
    createdDateIst: DEMO_TODAY_IST,
    source: 'WEBSITE',
  },
  // 2. Unassigned - PREVIOUS OFFER TIMED OUT and returned to queue!
  {
    id: 'BRG-1055',
    bookingDate: DEMO_TODAY_IST,
    slotMinutes: 750, // 12:30 PM
    customerName: 'Diya Shah',
    customerPhone: '9XXXX XX055',
    vehicleModel: 'Maruti Swift',
    vehicleCategory: 'hatchback',
    serviceId: 'pkg_exterior',
    serviceName: 'Exterior Wash',
    serviceInclusions: pkgById.pkg_exterior.inclusions,
    durationMinutes: 40,
    amountInr: 299,
    pricePaise: 29900,
    address: 'Surya Residency B-204 (Demo)',
    locality: 'Modhera Road',
    landmark: 'Near Modhera Demo Plaza',
    accessNotes: 'Visitor parking lane 2.',
    hasParkingPermission: true,
    hasWater: true,
    hasPower: false,
    accessUncertain: true,
    status: 'REQUESTED',
    assignedWorkerId: null,
    actualWorkerId: null,
    attempts: [
      {
        id: 'att_1055_1',
        workerId: 'wrk_jay',
        sentAtIso: makeIso(DEMO_TODAY_IST, 630),
        expiresAtIso: makeIso(DEMO_TODAY_IST, 640),
        respondedAtIso: makeIso(DEMO_TODAY_IST, 640),
        outcome: 'TIMED_OUT',
        reason: 'No response within 10 minutes',
      },
    ],
    events: [
      { id: 'ev_1055_1', timestampIso: makeIso(DEMO_TODAY_IST, 605), actor: 'Customer', action: 'Request received', tone: 'neutral' },
      { id: 'ev_1055_2', timestampIso: makeIso(DEMO_TODAY_IST, 630), actor: 'Admin', action: 'Offer sent to Jay Patel', detail: '10-minute reply window', tone: 'gold' },
      { id: 'ev_1055_3', timestampIso: makeIso(DEMO_TODAY_IST, 640), actor: 'System', action: 'Offer expired · Returned to queue', detail: 'Jay Patel did not respond', tone: 'warning' },
    ],
    paymentStatus: 'UNPAID',
    createdAtIso: makeIso(DEMO_TODAY_IST, 605),
    createdDateIst: DEMO_TODAY_IST,
    source: 'WEBSITE',
  },
  // 3. Unassigned - access/utility uncertain (flagged for admin follow-up)
  {
    id: 'BRG-1054',
    bookingDate: DEMO_TODAY_IST,
    slotMinutes: 900, // 03:00 PM
    customerName: 'Neha Joshi',
    customerPhone: '9XXXX XX054',
    vehicleModel: 'Honda City',
    vehicleCategory: 'sedan',
    serviceId: 'pkg_deep_clean',
    serviceName: 'Deep Clean',
    serviceInclusions: pkgById.pkg_deep_clean.inclusions,
    durationMinutes: 120,
    amountInr: 1199,
    pricePaise: 119900,
    address: 'Plot 27, Demo GIDC Enclave',
    locality: 'Mehsana GIDC',
    landmark: 'Behind Demo Gate 2',
    accessNotes: 'Confirm power socket & society permission with owner.',
    hasParkingPermission: false,
    hasWater: true,
    hasPower: false,
    accessUncertain: true,
    status: 'REQUESTED',
    assignedWorkerId: null,
    actualWorkerId: null,
    attempts: [],
    events: [
      { id: 'ev_1054_1', timestampIso: makeIso(DEMO_TODAY_IST, 595), actor: 'Admin', action: 'Manual booking logged', detail: 'Phone enquiry · Utilities check needed', tone: 'gold' },
    ],
    paymentStatus: 'UNPAID',
    createdAtIso: makeIso(DEMO_TODAY_IST, 595),
    createdDateIst: DEMO_TODAY_IST,
    source: 'PHONE_MANUAL',
  },
  // 4. ACTIVE OFFERED (live 10-minute countdown!)
  {
    id: 'BRG-1053',
    bookingDate: DEMO_TODAY_IST,
    slotMinutes: 810, // 01:30 PM
    customerName: 'Rohan Desai',
    customerPhone: '9XXXX XX053',
    vehicleModel: 'Kia Seltos',
    vehicleCategory: 'suv_muv',
    serviceId: 'pkg_deep_clean',
    serviceName: 'Deep Clean',
    serviceInclusions: pkgById.pkg_deep_clean.inclusions,
    durationMinutes: 120,
    amountInr: 1399,
    pricePaise: 139900,
    address: 'Silver Oak Bungalow 9 (Demo)',
    locality: 'Ramosana',
    landmark: 'Near Ramosana Demo Lake',
    accessNotes: 'Shaded carport, power & water ready.',
    hasParkingPermission: true,
    hasWater: true,
    hasPower: true,
    accessUncertain: false,
    status: 'OFFERED',
    assignedWorkerId: null,
    actualWorkerId: null,
    activeOffer: {
      id: 'att_1053_1',
      workerId: 'wrk_kunal',
      sentAtIso: liveOfferSentIso,
      expiresAtIso: liveOfferExpiresIso,
    },
    attempts: [
      {
        id: 'att_1053_1',
        workerId: 'wrk_kunal',
        sentAtIso: liveOfferSentIso,
        expiresAtIso: liveOfferExpiresIso,
        outcome: 'PENDING',
      },
    ],
    events: [
      { id: 'ev_1053_1', timestampIso: makeIso(DEMO_TODAY_IST, 620), actor: 'Customer', action: 'Request received', tone: 'neutral' },
      { id: 'ev_1053_2', timestampIso: liveOfferSentIso, actor: 'Admin', action: 'Offer sent to Kunal Shah', detail: 'Awaiting worker response (10 min expiry)', tone: 'gold' },
    ],
    paymentStatus: 'UNPAID',
    createdAtIso: makeIso(DEMO_TODAY_IST, 620),
    createdDateIst: DEMO_TODAY_IST,
    source: 'WEBSITE',
  },
  // 5. IN_PROGRESS
  {
    id: 'BRG-1052',
    bookingDate: DEMO_TODAY_IST,
    slotMinutes: 630, // 10:30 AM
    customerName: 'Vivek Parmar',
    customerPhone: '9XXXX XX052',
    vehicleModel: 'Tata Nexon',
    vehicleCategory: 'suv_muv',
    serviceId: 'pkg_inside_out',
    serviceName: 'Inside + Out',
    serviceInclusions: pkgById.pkg_inside_out.inclusions,
    durationMinutes: 60,
    amountInr: 699,
    pricePaise: 69900,
    address: 'Madhav Park 32 (Demo)',
    locality: 'Palavasna',
    landmark: 'Near Palavasna School (Demo)',
    accessNotes: 'Park inside gate; ring bell on arrival.',
    hasParkingPermission: true,
    hasWater: true,
    hasPower: true,
    accessUncertain: false,
    status: 'IN_PROGRESS',
    assignedWorkerId: 'wrk_jay',
    actualWorkerId: 'wrk_jay',
    attempts: [
      {
        id: 'att_1052_1',
        workerId: 'wrk_jay',
        sentAtIso: makeIso(DEMO_TODAY_IST, 540),
        expiresAtIso: makeIso(DEMO_TODAY_IST, 550),
        respondedAtIso: makeIso(DEMO_TODAY_IST, 544),
        outcome: 'ACCEPTED',
      },
    ],
    events: [
      { id: 'ev_1052_1', timestampIso: makeIso(DEMO_TODAY_IST, 530), actor: 'Customer', action: 'Request received', tone: 'neutral' },
      { id: 'ev_1052_2', timestampIso: makeIso(DEMO_TODAY_IST, 540), actor: 'Admin', action: 'Offer sent to Jay Patel', tone: 'gold' },
      { id: 'ev_1052_3', timestampIso: makeIso(DEMO_TODAY_IST, 544), actor: 'Jay Patel', action: 'Offer accepted', tone: 'info' },
      { id: 'ev_1052_4', timestampIso: makeIso(DEMO_TODAY_IST, 618), actor: 'Jay Patel', action: 'Worker en route', tone: 'info' },
      { id: 'ev_1052_5', timestampIso: makeIso(DEMO_TODAY_IST, 634), actor: 'Jay Patel', action: 'Cleaning started', tone: 'info' },
    ],
    paymentStatus: 'UNPAID',
    createdAtIso: makeIso(DEMO_TODAY_IST, 530),
    createdDateIst: DEMO_TODAY_IST,
    actualStartIso: makeIso(DEMO_TODAY_IST, 634),
    source: 'WEBSITE',
  },
  // 6. EN_ROUTE (with an open issue report!)
  {
    id: 'BRG-1051',
    bookingDate: DEMO_TODAY_IST,
    slotMinutes: 660, // 11:00 AM
    customerName: 'Isha Mehta',
    customerPhone: '9XXXX XX051',
    vehicleModel: 'Hyundai i20',
    vehicleCategory: 'hatchback',
    serviceId: 'pkg_exterior',
    serviceName: 'Exterior Wash',
    serviceInclusions: pkgById.pkg_exterior.inclusions,
    durationMinutes: 40,
    amountInr: 299,
    pricePaise: 29900,
    address: 'Dev Heights A-102 (Demo)',
    locality: 'Visnagar Road',
    landmark: 'Next to Demo Library',
    accessNotes: 'Security gate check required.',
    hasParkingPermission: true,
    hasWater: true,
    hasPower: true,
    accessUncertain: false,
    status: 'EN_ROUTE',
    assignedWorkerId: 'wrk_ravi',
    actualWorkerId: 'wrk_ravi',
    issueReport: {
      id: 'iss_1051',
      type: 'NO_ACCESS',
      note: 'Society watchman asked for owner confirmation before gate entry.',
      reportedAtIso: makeIso(DEMO_TODAY_IST, 655),
      reportedByWorkerId: 'wrk_ravi',
      resolved: false,
    },
    attempts: [
      {
        id: 'att_1051_1',
        workerId: 'wrk_ravi',
        sentAtIso: makeIso(DEMO_TODAY_IST, 560),
        expiresAtIso: makeIso(DEMO_TODAY_IST, 570),
        respondedAtIso: makeIso(DEMO_TODAY_IST, 563),
        outcome: 'ACCEPTED',
      },
    ],
    events: [
      { id: 'ev_1051_1', timestampIso: makeIso(DEMO_TODAY_IST, 552), actor: 'Customer', action: 'Request received', tone: 'neutral' },
      { id: 'ev_1051_2', timestampIso: makeIso(DEMO_TODAY_IST, 563), actor: 'Ravi Makwana', action: 'Offer accepted', tone: 'info' },
      { id: 'ev_1051_3', timestampIso: makeIso(DEMO_TODAY_IST, 646), actor: 'Ravi Makwana', action: 'Worker en route', tone: 'info' },
      { id: 'ev_1051_4', timestampIso: makeIso(DEMO_TODAY_IST, 655), actor: 'Ravi Makwana', action: 'Issue reported: Gate access pending', detail: 'Escalated to admin desk', tone: 'error' },
    ],
    paymentStatus: 'UNPAID',
    createdAtIso: makeIso(DEMO_TODAY_IST, 552),
    createdDateIst: DEMO_TODAY_IST,
    source: 'WHATSAPP_ENQUIRY',
  },
  // 7. CONFIRMED
  {
    id: 'BRG-1050',
    bookingDate: DEMO_TODAY_IST,
    slotMinutes: 840, // 02:00 PM
    customerName: 'Parth Soni',
    customerPhone: '9XXXX XX050',
    vehicleModel: 'Maruti Baleno',
    vehicleCategory: 'hatchback',
    serviceId: 'pkg_exterior',
    serviceName: 'Exterior Wash',
    serviceInclusions: pkgById.pkg_exterior.inclusions,
    durationMinutes: 40,
    amountInr: 299,
    pricePaise: 29900,
    address: 'Kesar Bungalow 5 (Demo)',
    locality: 'Nagalpur',
    landmark: 'Near Nagalpur Crossroad (Demo)',
    accessNotes: 'Front lawn tap available.',
    hasParkingPermission: true,
    hasWater: true,
    hasPower: true,
    accessUncertain: false,
    status: 'CONFIRMED',
    assignedWorkerId: 'wrk_jay',
    actualWorkerId: null,
    attempts: [
      {
        id: 'att_1050_1',
        workerId: 'wrk_jay',
        sentAtIso: makeIso(DEMO_TODAY_IST, 580),
        expiresAtIso: makeIso(DEMO_TODAY_IST, 590),
        respondedAtIso: makeIso(DEMO_TODAY_IST, 584),
        outcome: 'ACCEPTED',
      },
    ],
    events: [
      { id: 'ev_1050_1', timestampIso: makeIso(DEMO_TODAY_IST, 570), actor: 'Customer', action: 'Request received', tone: 'neutral' },
      { id: 'ev_1050_2', timestampIso: makeIso(DEMO_TODAY_IST, 584), actor: 'Jay Patel', action: 'Offer accepted · Confirmed', tone: 'info' },
    ],
    paymentStatus: 'UNPAID',
    createdAtIso: makeIso(DEMO_TODAY_IST, 570),
    createdDateIst: DEMO_TODAY_IST,
    source: 'WEBSITE',
  },
  // 8. CONFIRMED
  {
    id: 'BRG-1049',
    bookingDate: DEMO_TODAY_IST,
    slotMinutes: 930, // 03:30 PM
    customerName: 'Kavya Trivedi',
    customerPhone: '9XXXX XX049',
    vehicleModel: 'Honda Amaze',
    vehicleCategory: 'sedan',
    serviceId: 'pkg_inside_out',
    serviceName: 'Inside + Out',
    serviceInclusions: pkgById.pkg_inside_out.inclusions,
    durationMinutes: 60,
    amountInr: 599,
    pricePaise: 59900,
    address: 'Orchid Enclave C-108 (Demo)',
    locality: 'Radhanpur Road',
    landmark: 'Near Orchid Demo Mall',
    accessNotes: 'Basement slot C-12.',
    hasParkingPermission: true,
    hasWater: true,
    hasPower: true,
    accessUncertain: false,
    status: 'CONFIRMED',
    assignedWorkerId: 'wrk_ravi',
    actualWorkerId: null,
    attempts: [
      {
        id: 'att_1049_1',
        workerId: 'wrk_ravi',
        sentAtIso: makeIso(DEMO_TODAY_IST, 585),
        expiresAtIso: makeIso(DEMO_TODAY_IST, 595),
        respondedAtIso: makeIso(DEMO_TODAY_IST, 589),
        outcome: 'ACCEPTED',
      },
    ],
    events: [
      { id: 'ev_1049_1', timestampIso: makeIso(DEMO_TODAY_IST, 575), actor: 'Customer', action: 'Request received', tone: 'neutral' },
      { id: 'ev_1049_2', timestampIso: makeIso(DEMO_TODAY_IST, 589), actor: 'Ravi Makwana', action: 'Offer accepted · Confirmed', tone: 'info' },
    ],
    paymentStatus: 'UNPAID',
    createdAtIso: makeIso(DEMO_TODAY_IST, 575),
    createdDateIst: DEMO_TODAY_IST,
    source: 'WEBSITE',
  },
  // 9. COMPLETED & PAID (UPI) — after Worker B accepted following Worker A decline!
  buildCompletedHistory(
    'BRG-1048',
    DEMO_TODAY_IST,
    480, // 08:00 AM
    9,
    'pkg_inside_out',
    'wrk_jay',
    'UPI',
    DEMO_TODAY_IST,
    [
      { id: 'ev_1048_1', timestampIso: makeIso(DEMO_TODAY_IST, 425), actor: 'Customer', action: 'Request received', tone: 'neutral' },
      { id: 'ev_1048_2', timestampIso: makeIso(DEMO_TODAY_IST, 430), actor: 'Admin', action: 'Offer sent to Kunal Shah', tone: 'gold' },
      { id: 'ev_1048_3', timestampIso: makeIso(DEMO_TODAY_IST, 434), actor: 'Kunal Shah', action: 'Offer declined', detail: 'Reason: Travel distance', tone: 'warning' },
      { id: 'ev_1048_4', timestampIso: makeIso(DEMO_TODAY_IST, 436), actor: 'Admin', action: 'Re-offered to Jay Patel', tone: 'gold' },
      { id: 'ev_1048_5', timestampIso: makeIso(DEMO_TODAY_IST, 440), actor: 'Jay Patel', action: 'Offer accepted', tone: 'info' },
      { id: 'ev_1048_6', timestampIso: makeIso(DEMO_TODAY_IST, 484), actor: 'Jay Patel', action: 'Cleaning started', tone: 'info' },
      { id: 'ev_1048_7', timestampIso: makeIso(DEMO_TODAY_IST, 542), actor: 'Jay Patel', action: 'Wash completed (58 min)', tone: 'success' },
      { id: 'ev_1048_8', timestampIso: makeIso(DEMO_TODAY_IST, 548), actor: 'Admin', action: 'Payment confirmed · UPI ₹599', tone: 'success' },
    ],
    [
      {
        id: 'att_1048_1',
        workerId: 'wrk_kunal',
        sentAtIso: makeIso(DEMO_TODAY_IST, 430),
        expiresAtIso: makeIso(DEMO_TODAY_IST, 440),
        respondedAtIso: makeIso(DEMO_TODAY_IST, 434),
        outcome: 'DECLINED',
        reason: 'Travel distance',
      },
      {
        id: 'att_1048_2',
        workerId: 'wrk_jay',
        sentAtIso: makeIso(DEMO_TODAY_IST, 436),
        expiresAtIso: makeIso(DEMO_TODAY_IST, 446),
        respondedAtIso: makeIso(DEMO_TODAY_IST, 440),
        outcome: 'ACCEPTED',
      },
    ],
    'PAID',
  ),
  // 10. COMPLETED & PAID (Cash)
  buildCompletedHistory('BRG-1047', DEMO_TODAY_IST, 510, 10, 'pkg_exterior', 'wrk_kunal', 'CASH', DEMO_TODAY_IST),
  // 11. COMPLETED & WORKER-REPORTED PAYMENT PENDING ADMIN REVIEW
  buildCompletedHistory(
    'BRG-1046',
    DEMO_TODAY_IST,
    540,
    11,
    'pkg_inside_out',
    'wrk_ravi',
    'UPI',
    DEMO_TODAY_IST,
    undefined,
    undefined,
    'PENDING_REVIEW',
  ),
  // 12. COMPLETED & UNPAID (Outstanding!)
  buildCompletedHistory(
    'BRG-1045',
    DEMO_TODAY_IST,
    570,
    12,
    'pkg_exterior',
    'wrk_kunal',
    'CASH',
    DEMO_TODAY_IST,
    undefined,
    undefined,
    'UNPAID',
  ),
  // 13. CANCELLED
  {
    id: 'BRG-1044',
    bookingDate: DEMO_TODAY_IST,
    slotMinutes: 780, // 01:00 PM
    customerName: 'Meera Raval',
    customerPhone: '9XXXX XX044',
    vehicleModel: 'Maruti Dzire',
    vehicleCategory: 'sedan',
    serviceId: 'pkg_exterior',
    serviceName: 'Exterior Wash',
    serviceInclusions: pkgById.pkg_exterior.inclusions,
    durationMinutes: 40,
    amountInr: 349,
    pricePaise: 34900,
    address: 'Tulsi Bungalow 4 (Demo)',
    locality: 'Palavasna',
    hasParkingPermission: true,
    hasWater: true,
    hasPower: true,
    accessUncertain: false,
    status: 'CANCELLED',
    assignedWorkerId: null,
    actualWorkerId: null,
    attempts: [],
    events: [
      { id: 'ev_1044_1', timestampIso: makeIso(DEMO_TODAY_IST, 495), actor: 'Customer', action: 'Request received', tone: 'neutral' },
      { id: 'ev_1044_2', timestampIso: makeIso(DEMO_TODAY_IST, 560), actor: 'Customer', action: 'Booking cancelled', detail: 'Out of town — requested cancellation before travel', tone: 'error' },
    ],
    paymentStatus: 'UNPAID',
    createdAtIso: makeIso(DEMO_TODAY_IST, 495),
    createdDateIst: DEMO_TODAY_IST,
    cancelledAtIso: makeIso(DEMO_TODAY_IST, 560),
    cancelledDateIst: DEMO_TODAY_IST,
    cancelReason: 'Customer out of town',
    source: 'WEBSITE',
  },
];

// KEY RECONCILIATION FIXTURE (₹599 Sedan Inside + Out):
// Worker A (Jay) declined -> Worker B (Ravi) accepted & completed on 2026-12-21
// Paid via UPI on 2026-12-22 (next-day collection!)
const RECONCILIATION_BOOKING_599: Booking = {
  id: 'BRG-1043',
  bookingDate: '2026-12-21',
  slotMinutes: 960, // 04:00 PM
  customerName: 'Harshil Patel',
  customerPhone: '9XXXX XX043',
  vehicleModel: 'Skoda Slavia',
  vehicleCategory: 'sedan',
  serviceId: 'pkg_inside_out',
  serviceName: 'Inside + Out',
  serviceInclusions: pkgById.pkg_inside_out.inclusions,
  durationMinutes: 60,
  amountInr: 599,
  pricePaise: 59900,
  address: 'Harmony Flats D-401 (Demo)',
  locality: 'Radhanpur Road',
  landmark: 'Near Demo Hospital',
  accessNotes: 'Customer requested next-day UPI transfer.',
  hasParkingPermission: true,
  hasWater: true,
  hasPower: true,
  accessUncertain: false,
  status: 'COMPLETED',
  assignedWorkerId: 'wrk_ravi',
  actualWorkerId: 'wrk_ravi',
  attempts: [
    {
      id: 'att_1043_1',
      workerId: 'wrk_jay',
      sentAtIso: makeIso('2026-12-21', 870),
      expiresAtIso: makeIso('2026-12-21', 880),
      respondedAtIso: makeIso('2026-12-21', 874),
      outcome: 'DECLINED',
      reason: 'Scheduling conflict',
    },
    {
      id: 'att_1043_2',
      workerId: 'wrk_ravi',
      sentAtIso: makeIso('2026-12-21', 876),
      expiresAtIso: makeIso('2026-12-21', 886),
      respondedAtIso: makeIso('2026-12-21', 880),
      outcome: 'ACCEPTED',
    },
  ],
  events: [
    { id: 'ev_1043_1', timestampIso: makeIso('2026-12-21', 855), actor: 'Customer', action: 'Request received', detail: 'Inside + Out · Sedan (₹599)', tone: 'neutral' },
    { id: 'ev_1043_2', timestampIso: makeIso('2026-12-21', 874), actor: 'Jay Patel', action: 'Offer declined', detail: 'Reason: Scheduling conflict', tone: 'warning' },
    { id: 'ev_1043_3', timestampIso: makeIso('2026-12-21', 880), actor: 'Ravi Makwana', action: 'Offer accepted', tone: 'info' },
    { id: 'ev_1043_4', timestampIso: makeIso('2026-12-21', 964), actor: 'Ravi Makwana', action: 'Wash started', tone: 'info' },
    { id: 'ev_1043_5', timestampIso: makeIso('2026-12-21', 1022), actor: 'Ravi Makwana', action: 'Wash completed (58 min)', detail: 'Booked value counted on 21 Dec', tone: 'success' },
    { id: 'ev_1043_6', timestampIso: makeIso(DEMO_TODAY_IST, 540), actor: 'Admin', action: 'Payment confirmed · UPI ₹599', detail: 'Next-day collection counted on 22 Dec', tone: 'success' },
  ],
  paymentStatus: 'PAID',
  paymentMethod: 'UPI',
  paidAtIso: makeIso(DEMO_TODAY_IST, 540),
  paidDateIst: DEMO_TODAY_IST,
  collectorWorkerId: 'wrk_ravi',
  paymentNote: 'Next-day UPI receipt reconciliation fixture',
  createdAtIso: makeIso('2026-12-21', 855),
  createdDateIst: '2026-12-21',
  actualStartIso: makeIso('2026-12-21', 964),
  completedAtIso: makeIso('2026-12-21', 1022),
  completedDateIst: '2026-12-21',
  source: 'WEBSITE',
};

// Fix BRG-1048's car/amount so its ₹599 sedan event matches amountInr cleanly
TODAY_BOOKINGS[8] = {
  ...TODAY_BOOKINGS[8],
  vehicleModel: 'Honda City',
  vehicleCategory: 'sedan',
  serviceId: 'pkg_inside_out',
  serviceName: 'Inside + Out',
  amountInr: 599,
  pricePaise: 59900,
};

// Generate rich multi-day history for Dec 16–21 and Nov 2026
const generatePastBookings = (): Booking[] => {
  const result: Booking[] = [];
  let seq = 1042;
  const workerPool = ['wrk_jay', 'wrk_kunal', 'wrk_ravi', 'wrk_chirag'];
  const pkgPool = ['pkg_exterior', 'pkg_inside_out', 'pkg_inside_out', 'pkg_deep_clean', 'pkg_exterior'];

  // Dec 16 to Dec 21, 2026
  const decDays = [
    { date: '2026-12-16', count: 5 },
    { date: '2026-12-17', count: 6 },
    { date: '2026-12-18', count: 7 },
    { date: '2026-12-19', count: 6 },
    { date: '2026-12-20', count: 8 },
    { date: '2026-12-21', count: 6 },
  ];

  decDays.forEach(({ date, count }, dIdx) => {
    for (let i = 0; i < count; i++) {
      const workerId = workerPool[(i + dIdx) % workerPool.length];
      const pkgId = pkgPool[(i + dIdx * 2) % pkgPool.length];
      const method: PaymentMethod = (i + dIdx) % 3 === 0 ? 'CASH' : 'UPI';
      const slot = 510 + (i % 4) * 120 + Math.floor(i / 4) * 30;
      const isUnpaidFixture = date === '2026-12-20' && i === count - 1;
      result.push(
        buildCompletedHistory(
          `BRG-${seq--}`,
          date,
          slot,
          i + dIdx * 3,
          pkgId,
          workerId,
          method,
          date,
          undefined,
          undefined,
          isUnpaidFixture ? 'UNPAID' : 'PAID',
        ),
      );
    }
  });

  // Add one declined attempt sample in December for realistic worker metrics
  const decWithDecline = result[3];
  if (decWithDecline) {
    decWithDecline.attempts.unshift({
      id: `att_${decWithDecline.id}_declined`,
      workerId: 'wrk_chirag',
      sentAtIso: makeIso(decWithDecline.bookingDate, decWithDecline.slotMinutes - 90),
      expiresAtIso: makeIso(decWithDecline.bookingDate, decWithDecline.slotMinutes - 80),
      respondedAtIso: makeIso(decWithDecline.bookingDate, decWithDecline.slotMinutes - 85),
      outcome: 'DECLINED',
      reason: 'Travel distance',
    });
  }

  // November 2026 history (for Monthly Reports & Month Comparison)
  const novDays = ['2026-11-12', '2026-11-18', '2026-11-24', '2026-11-28', '2026-11-30'];
  novDays.forEach((date, dIdx) => {
    for (let i = 0; i < 4; i++) {
      const workerId = workerPool[(i + dIdx) % 3];
      const pkgId = pkgPool[(i + dIdx) % pkgPool.length];
      const method: PaymentMethod = (i + dIdx) % 2 === 0 ? 'UPI' : 'CASH';
      const slot = 540 + i * 120;
      result.push(buildCompletedHistory(`BRG-${seq--}`, date, slot, i + dIdx * 2, pkgId, workerId, method, date));
    }
  });

  // One future booking (Dec 23)
  result.push({
    id: `BRG-${seq--}`,
    bookingDate: '2026-12-23',
    slotMinutes: 600, // 10:00 AM
    customerName: 'Ananya Pandya',
    customerPhone: '9XXXX XX098',
    vehicleModel: 'Hyundai Creta',
    vehicleCategory: 'suv_muv',
    serviceId: 'pkg_deep_clean',
    serviceName: 'Deep Clean',
    serviceInclusions: pkgById.pkg_deep_clean.inclusions,
    durationMinutes: 120,
    amountInr: 1399,
    pricePaise: 139900,
    address: 'Palm Residency 12 (Demo)',
    locality: 'Modhera Road',
    hasParkingPermission: true,
    hasWater: true,
    hasPower: true,
    accessUncertain: false,
    status: 'CONFIRMED',
    assignedWorkerId: 'wrk_jay',
    actualWorkerId: null,
    attempts: [
      {
        id: 'att_future_1',
        workerId: 'wrk_jay',
        sentAtIso: makeIso(DEMO_TODAY_IST, 510),
        expiresAtIso: makeIso(DEMO_TODAY_IST, 520),
        respondedAtIso: makeIso(DEMO_TODAY_IST, 515),
        outcome: 'ACCEPTED',
      },
    ],
    events: [
      { id: 'ev_future_1', timestampIso: makeIso(DEMO_TODAY_IST, 505), actor: 'Customer', action: 'Advance booking received', tone: 'neutral' },
      { id: 'ev_future_2', timestampIso: makeIso(DEMO_TODAY_IST, 515), actor: 'Jay Patel', action: 'Offer accepted for 23 Dec', tone: 'info' },
    ],
    paymentStatus: 'UNPAID',
    createdAtIso: makeIso(DEMO_TODAY_IST, 505),
    createdDateIst: DEMO_TODAY_IST,
    source: 'WEBSITE',
  });

  return result;
};

export const INITIAL_BOOKINGS: Booking[] = [
  ...TODAY_BOOKINGS,
  RECONCILIATION_BOOKING_599,
  ...generatePastBookings(),
];
