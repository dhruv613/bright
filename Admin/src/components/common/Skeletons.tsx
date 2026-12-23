import React from 'react';
import { Box, Card, Skeleton } from '@mui/material';

export const DashboardSkeleton: React.FC = () => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
    <Box
      sx={{
        display: 'grid',
        gap: 3,
        gridTemplateColumns: {
          xs: '1fr',
          sm: 'repeat(2, 1fr)',
          lg: 'repeat(4, 1fr)',
        },
      }}
    >
      {Array.from({ length: 8 }).map((_, i) => (
        <Card key={i} sx={{ p: 2.5 }}>
          <Skeleton variant="rounded" width={44} height={44} sx={{ borderRadius: 3, mb: 2 }} />
          <Skeleton variant="text" width="55%" height={34} />
          <Skeleton variant="text" width="75%" height={20} />
        </Card>
      ))}
    </Box>
    <Card sx={{ p: 3 }}>
      <Skeleton variant="text" width={220} height={28} />
      <Skeleton variant="rounded" width="100%" height={240} sx={{ mt: 2, borderRadius: 3 }} />
    </Card>
  </Box>
);

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 6 }) => (
  <Box sx={{ p: 2 }}>
    {Array.from({ length: rows }).map((_, idx) => (
      <Skeleton key={idx} variant="rounded" width="100%" height={42} sx={{ mb: 1.25, borderRadius: 2 }} />
    ))}
  </Box>
);
