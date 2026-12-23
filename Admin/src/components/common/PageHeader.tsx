import React from 'react';
import { Box, Breadcrumbs, Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumb?: { label: string; to?: string }[];
  action?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  breadcrumb,
  action,
}) => {
  return (
    <Box
      sx={{
        mb: 3,
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        alignItems: { xs: 'flex-start', sm: 'center' },
        justifyContent: 'space-between',
        gap: 2,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        {breadcrumb && breadcrumb.length > 0 && (
          <Breadcrumbs sx={{ mb: 0.5, fontSize: '0.76rem' }}>
            {breadcrumb.map((item, idx) =>
              item.to && idx < breadcrumb.length - 1 ? (
                <Link
                  key={item.label}
                  component={RouterLink}
                  to={item.to}
                  underline="hover"
                  color="text.secondary"
                >
                  {item.label}
                </Link>
              ) : (
                <Typography key={item.label} sx={{ fontSize: '0.76rem', color: 'text.primary', fontWeight: 600 }}>
                  {item.label}
                </Typography>
              ),
            )}
          </Breadcrumbs>
        )}
        <Typography variant="h3" sx={{ color: 'text.primary', fontSize: { xs: '1.35rem', sm: '1.5rem' } }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.4 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {action && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
          {action}
        </Box>
      )}
    </Box>
  );
};
