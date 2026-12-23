import React from 'react';
import { Box, useTheme } from '@mui/material';
import type { BookingStatus, OfferOutcome, PaymentStatus } from '@/types';

interface PillStyle {
  label: string;
  bgLight: string;
  fgLight: string;
  borderLight: string;
  bgDark: string;
  fgDark: string;
  borderDark: string;
}

const BOOKING_STYLES: Record<BookingStatus, PillStyle> = {
  REQUESTED: {
    label: 'Requested',
    bgLight: '#FFEDE9',
    fgLight: '#B93A22',
    borderLight: '#FBC3B5',
    bgDark: 'rgba(251, 113, 133, 0.14)',
    fgDark: '#FDA4AF',
    borderDark: 'rgba(251, 113, 133, 0.35)',
  },
  OFFERED: {
    label: 'Offered',
    bgLight: '#FFF6D6',
    fgLight: '#855C00',
    borderLight: '#FFE082',
    bgDark: 'rgba(255, 193, 7, 0.16)',
    fgDark: '#FFD54F',
    borderDark: 'rgba(255, 193, 7, 0.38)',
  },
  CONFIRMED: {
    label: 'Confirmed',
    bgLight: '#E5F3FB',
    fgLight: '#00679F',
    borderLight: '#B8E0F7',
    bgDark: 'rgba(96, 165, 250, 0.15)',
    fgDark: '#93C5FD',
    borderDark: 'rgba(96, 165, 250, 0.35)',
  },
  EN_ROUTE: {
    label: 'En Route',
    bgLight: '#F3EEFF',
    fgLight: '#6B3FD1',
    borderLight: '#D7C7FA',
    bgDark: 'rgba(167, 139, 250, 0.16)',
    fgDark: '#C4B5FD',
    borderDark: 'rgba(167, 139, 250, 0.35)',
  },
  IN_PROGRESS: {
    label: 'In Progress',
    bgLight: '#E6FAFD',
    fgLight: '#066C7F',
    borderLight: '#A5E8F3',
    bgDark: 'rgba(34, 211, 238, 0.15)',
    fgDark: '#67E8F9',
    borderDark: 'rgba(34, 211, 238, 0.35)',
  },
  COMPLETED: {
    label: 'Completed',
    bgLight: '#DFFFF3',
    fgLight: '#0F764D',
    borderLight: '#9CE8C9',
    bgDark: 'rgba(52, 211, 153, 0.15)',
    fgDark: '#6EE7B7',
    borderDark: 'rgba(52, 211, 153, 0.35)',
  },
  CANCELLED: {
    label: 'Cancelled',
    bgLight: '#F1F5F9',
    fgLight: '#475569',
    borderLight: '#CBD5E1',
    bgDark: 'rgba(148, 163, 184, 0.14)',
    fgDark: '#CBD5E1',
    borderDark: 'rgba(148, 163, 184, 0.3)',
  },
};

const PAYMENT_STYLES: Record<PaymentStatus, PillStyle> = {
  PAID: BOOKING_STYLES.COMPLETED,
  PENDING_REVIEW: {
    label: 'Pending Review',
    bgLight: '#FFF6D6',
    fgLight: '#855C00',
    borderLight: '#FFE082',
    bgDark: 'rgba(255, 193, 7, 0.16)',
    fgDark: '#FFD54F',
    borderDark: 'rgba(255, 193, 7, 0.38)',
  },
  UNPAID: {
    label: 'Unpaid',
    bgLight: '#FFEDE9',
    fgLight: '#B93A22',
    borderLight: '#FBC3B5',
    bgDark: 'rgba(251, 113, 133, 0.14)',
    fgDark: '#FDA4AF',
    borderDark: 'rgba(251, 113, 133, 0.35)',
  },
};

const OFFER_STYLES: Record<OfferOutcome, PillStyle> = {
  PENDING: BOOKING_STYLES.OFFERED,
  ACCEPTED: BOOKING_STYLES.COMPLETED,
  DECLINED: BOOKING_STYLES.REQUESTED,
  TIMED_OUT: PAYMENT_STYLES.PENDING_REVIEW,
  WITHDRAWN: BOOKING_STYLES.CANCELLED,
  TAKEN_BY_OTHER: BOOKING_STYLES.CONFIRMED,
};

const renderPill = (style: PillStyle, isDark: boolean, overrideLabel?: string) => (
  <Box
    component="span"
    sx={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: 24,
      px: 1.25,
      borderRadius: '16px',
      fontSize: '0.72rem',
      fontWeight: 600,
      lineHeight: 1,
      whiteSpace: 'nowrap',
      bgcolor: isDark ? style.bgDark : style.bgLight,
      color: isDark ? style.fgDark : style.fgLight,
      border: `1px solid ${isDark ? style.borderDark : style.borderLight}`,
    }}
  >
    {overrideLabel ?? style.label}
  </Box>
);

export const BookingStatusChip: React.FC<{ status: BookingStatus }> = ({ status }) => {
  const isDark = useTheme().palette.mode === 'dark';
  return renderPill(BOOKING_STYLES[status], isDark);
};

export const PaymentStatusChip: React.FC<{ status: PaymentStatus; method?: string }> = ({
  status,
  method,
}) => {
  const isDark = useTheme().palette.mode === 'dark';
  const label =
    status === 'PAID'
      ? method
        ? `Paid · ${method}`
        : 'Paid'
      : status === 'PENDING_REVIEW'
        ? method
          ? `Review · ${method}`
          : 'Pending Review'
        : 'Unpaid';
  return renderPill(PAYMENT_STYLES[status], isDark, label);
};

export const OfferOutcomeChip: React.FC<{ outcome: OfferOutcome }> = ({ outcome }) => {
  const isDark = useTheme().palette.mode === 'dark';
  const labelMap: Record<OfferOutcome, string> = {
    PENDING: 'Pending',
    ACCEPTED: 'Accepted',
    DECLINED: 'Declined',
    TIMED_OUT: 'Timed Out',
    WITHDRAWN: 'Withdrawn',
    TAKEN_BY_OTHER: 'Taken by Other',
  };
  return renderPill(OFFER_STYLES[outcome], isDark, labelMap[outcome]);
};
