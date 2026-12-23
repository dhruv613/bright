import React from 'react';
import { Box, useTheme } from '@mui/material';
import type { BookingStatus, PaymentStatus } from '@/types/worker';

interface PillCfg {
  label: string;
  bgL: string;
  fgL: string;
  bgD: string;
  fgD: string;
}

const STATUS_MAP: Record<BookingStatus, PillCfg> = {
  REQUESTED: { label: 'Requested', bgL: '#FFEDE9', fgL: '#B93A22', bgD: 'rgba(251,113,133,0.16)', fgD: '#FDA4AF' },
  OFFERED: { label: 'Offered', bgL: '#FFF6D6', fgL: '#855C00', bgD: 'rgba(255,193,7,0.16)', fgD: '#FFD54F' },
  CONFIRMED: { label: 'Confirmed', bgL: '#E5F3FB', fgL: '#00679F', bgD: 'rgba(96,165,250,0.16)', fgD: '#93C5FD' },
  EN_ROUTE: { label: 'En Route', bgL: '#F3EEFF', fgL: '#6B3FD1', bgD: 'rgba(167,139,250,0.16)', fgD: '#C4B5FD' },
  IN_PROGRESS: { label: 'In Progress', bgL: '#E6FAFD', fgL: '#066C7F', bgD: 'rgba(34,211,238,0.16)', fgD: '#67E8F9' },
  COMPLETED: { label: 'Completed', bgL: '#DFFFF3', fgL: '#0F764D', bgD: 'rgba(52,211,153,0.16)', fgD: '#6EE7B7' },
  CANCELLED: { label: 'Cancelled', bgL: '#F1F5F9', fgL: '#475569', bgD: 'rgba(148,163,184,0.16)', fgD: '#CBD5E1' },
};

const PAY_MAP: Record<PaymentStatus, PillCfg> = {
  PAID: STATUS_MAP.COMPLETED,
  PENDING_REVIEW: { label: 'Pending Review', bgL: '#FFF6D6', fgL: '#855C00', bgD: 'rgba(255,193,7,0.16)', fgD: '#FFD54F' },
  UNPAID: STATUS_MAP.REQUESTED,
};

const Pill: React.FC<{ cfg: PillCfg; text?: string }> = ({ cfg, text }) => {
  const isDark = useTheme().palette.mode === 'dark';
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        height: 24,
        px: 1.25,
        borderRadius: '16px',
        fontSize: '0.72rem',
        fontWeight: 700,
        whiteSpace: 'nowrap',
        bgcolor: isDark ? cfg.bgD : cfg.bgL,
        color: isDark ? cfg.fgD : cfg.fgL,
      }}
    >
      {text ?? cfg.label}
    </Box>
  );
};

export const StatusPill: React.FC<{ status: BookingStatus }> = ({ status }) => (
  <Pill cfg={STATUS_MAP[status]} />
);

export const PaymentPill: React.FC<{ status: PaymentStatus; method?: string | null }> = ({ status, method }) => {
  const label =
    status === 'PAID'
      ? method ? `Paid · ${method}` : 'Paid'
      : status === 'PENDING_REVIEW'
        ? method ? `Review · ${method}` : 'Pending Review'
        : 'Unpaid';
  return <Pill cfg={PAY_MAP[status]} text={label} />;
};
