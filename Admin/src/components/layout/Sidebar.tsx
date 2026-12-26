import React from 'react';
import {
  Avatar,
  Box,
  Chip,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import { IconLogout } from '@tabler/icons-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BrightLogo } from '@/components/common/BrightLogo';
import { BRAND } from '@/theme/palette';
import { useCurrentAdmin } from '@/hooks/useCurrentAdmin';
import { SIDEBAR_SECTIONS } from './navigation';

export const SIDEBAR_EXPANDED = 270;
export const SIDEBAR_COLLAPSED = 87;

interface SidebarProps {
  desktopCollapsed: boolean;
  hovered: boolean;
  onHoverChange: (hovered: boolean) => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
  onLogoutClick: () => void;
  badges: {
    urgentBookings: number;
    pendingDispatch: number;
    unreadNotifications: number;
  };
}

export const Sidebar: React.FC<SidebarProps> = ({
  desktopCollapsed,
  hovered,
  onHoverChange,
  mobileOpen,
  onMobileClose,
  onLogoutClick,
  badges,
}) => {
  const theme = useTheme();
  const adminUser = useCurrentAdmin();
  const isDark = theme.palette.mode === 'dark';
  const location = useLocation();
  const navigate = useNavigate();

  const isIconOnly = desktopCollapsed && !hovered;
  const activeWidth = isIconOnly ? SIDEBAR_COLLAPSED : SIDEBAR_EXPANDED;

  const isActivePath = (path?: string) => {
    if (!path) return false;
    if (path === '/') return location.pathname === '/';
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  const renderContent = (compact: boolean, isMobile = false) => (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      {/* Logo */}
      <Box
        onClick={() => {
          navigate('/');
          if (isMobile) onMobileClose();
        }}
        sx={{
          height: 76,
          px: compact ? 0 : 3,
          display: 'flex',
          alignItems: 'center',
          justifyContent: compact ? 'center' : 'flex-start',
          cursor: 'pointer',
          flexShrink: 0,
        }}
      >
        <BrightLogo collapsed={compact} />
      </Box>

      {/* Scrollable Navigation */}
      <Box
        sx={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          pb: 2,
          pr: compact ? 0 : 1.5,
        }}
      >
        {SIDEBAR_SECTIONS.map((section, sIdx) => (
          <List
            key={section.title}
            component="div"
            disablePadding
            subheader={
              <ListSubheader
                component="div"
                disableSticky
                sx={{
                  bgcolor: 'transparent',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  color: 'text.secondary',
                  lineHeight: '24px',
                  mt: sIdx === 0 ? 0.5 : 2.25,
                  mb: 0.5,
                  px: compact ? 0 : 3,
                  textAlign: compact ? 'center' : 'left',
                  textTransform: 'uppercase',
                }}
              >
                {compact ? '•••' : section.title}
              </ListSubheader>
            }
          >
            {section.items.map((item) => {
              const active = isActivePath(item.path);
              const badgeCount = item.badgeKey ? badges[item.badgeKey] : 0;

              const buttonNode = (
                <ListItemButton
                  key={item.id}
                  selected={active}
                  onClick={() => {
                    if (item.action === 'logout') {
                      onLogoutClick();
                    } else if (item.path) {
                      navigate(item.path);
                    }
                    if (isMobile) onMobileClose();
                  }}
                  sx={{
                    position: 'relative',
                    height: 44,
                    mb: 0.35,
                    pl: compact ? 0 : 3,
                    pr: compact ? 0 : 1.75,
                    justifyContent: compact ? 'center' : 'flex-start',
                    // Spike signature right-rounded pill flush to left edge
                    borderRadius: compact ? '12px' : '0 24px 24px 0',
                    mx: compact ? 1.5 : 0,
                    color: active
                      ? isDark
                        ? BRAND.gold
                        : BRAND.black
                      : item.action === 'logout'
                        ? theme.palette.error.main
                        : theme.palette.text.primary,
                    fontWeight: active ? 700 : 500,
                    transition: 'background-color 180ms ease, color 180ms ease',
                    '&::before': active
                      ? {
                          content: '""',
                          position: 'absolute',
                          left: 0,
                          top: '20%',
                          bottom: '20%',
                          width: 3.5,
                          borderRadius: '0 4px 4px 0',
                          bgcolor: BRAND.gold,
                          display: compact ? 'none' : 'block',
                        }
                      : undefined,
                    '&.Mui-selected': {
                      bgcolor: isDark ? BRAND.goldSoftDark : BRAND.goldSoftLight,
                      color: isDark ? BRAND.gold : BRAND.black,
                      '&:hover': {
                        bgcolor: isDark ? 'rgba(255, 193, 7, 0.22)' : '#FFECB3',
                      },
                    },
                    '&:hover': {
                      bgcolor: isDark ? 'rgba(255, 255, 255, 0.05)' : '#F4F7FB',
                    },
                  }}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: compact ? 'auto' : 36,
                      color: active
                        ? isDark
                          ? BRAND.gold
                          : BRAND.goldReadableLight
                        : item.action === 'logout'
                          ? theme.palette.error.main
                          : theme.palette.text.secondary,
                      justifyContent: 'center',
                    }}
                  >
                    {item.icon}
                  </ListItemIcon>
                  {!compact && (
                    <ListItemText
                      primary={item.label}
                      primaryTypographyProps={{
                        fontSize: '0.845rem',
                        fontWeight: active ? 700 : 500,
                        noWrap: true,
                      }}
                    />
                  )}
                  {!compact && badgeCount > 0 && (
                    <Chip
                      label={badgeCount}
                      size="small"
                      sx={{
                        height: 20,
                        minWidth: 20,
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        borderRadius: '999px',
                        bgcolor:
                          item.badgeKey === 'urgentBookings'
                            ? isDark
                              ? 'rgba(251, 113, 133, 0.22)'
                              : '#FFEDE9'
                            : isDark
                              ? 'rgba(255, 193, 7, 0.22)'
                              : BRAND.gold,
                        color:
                          item.badgeKey === 'urgentBookings'
                            ? isDark
                              ? '#FDA4AF'
                              : '#B93A22'
                            : BRAND.black,
                        '& .MuiChip-label': { px: 0.75 },
                      }}
                    />
                  )}
                </ListItemButton>
              );

              return compact ? (
                <Tooltip key={item.id} title={item.label} placement="right" arrow>
                  {buttonNode}
                </Tooltip>
              ) : (
                buttonNode
              );
            })}
          </List>
        ))}
      </Box>

      {/* Bottom Pinned Admin Profile Card (Spike Signature) */}
      <Box sx={{ p: compact ? 1.25 : 2, flexShrink: 0 }}>
        <Box
          sx={{
            p: compact ? 1 : 1.5,
            borderRadius: '14px',
            bgcolor: isDark ? 'rgba(255, 193, 7, 0.1)' : BRAND.goldSoftLight,
            border: isDark ? '1px solid rgba(255, 193, 7, 0.2)' : '1px solid #FFE8A3',
            display: 'flex',
            alignItems: 'center',
            justifyContent: compact ? 'center' : 'space-between',
            gap: 1.25,
          }}
        >
          <Box
            onClick={() => {
              navigate('/profile');
              if (isMobile) onMobileClose();
            }}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.25,
              minWidth: 0,
              cursor: 'pointer',
            }}
          >
            <Avatar
              src={adminUser.avatarUrl || undefined}
              alt={adminUser.name}
              sx={{
                width: 38,
                height: 38,
                bgcolor: BRAND.black,
                color: BRAND.gold,
                fontSize: '0.82rem',
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {adminUser.avatarInitials}
            </Avatar>
            {!compact && (
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  noWrap
                  sx={{ fontSize: '0.84rem', fontWeight: 700, color: 'text.primary', lineHeight: 1.25 }}
                >
                  {adminUser.name}
                </Typography>
                <Typography noWrap sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>
                  {adminUser.role}
                </Typography>
              </Box>
            )}
          </Box>
          {!compact && (
            <Tooltip title="Logout" arrow>
              <IconButton
                size="small"
                onClick={onLogoutClick}
                aria-label="Logout"
                sx={{
                  color: isDark ? BRAND.gold : BRAND.black,
                  '&:hover': { bgcolor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(17,17,17,0.08)' },
                }}
              >
                <IconLogout size={18} stroke={1.8} />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Box>
    </Box>
  );

  return (
    <>
      {/* Desktop Floating Rounded Sidebar */}
      <Box
        component="aside"
        aria-label="Primary navigation"
        onMouseEnter={() => {
          if (desktopCollapsed) onHoverChange(true);
        }}
        onMouseLeave={() => onHoverChange(false)}
        sx={{
          display: { xs: 'none', lg: 'block' },
          position: 'fixed',
          top: 20,
          left: 20,
          bottom: 20,
          width: activeWidth,
          zIndex: desktopCollapsed && hovered ? 1250 : 1100,
          bgcolor: 'background.paper',
          borderRadius: '16px',
          border: isDark ? '1px solid rgba(255,255,255,0.06)' : 'none',
          boxShadow: isDark
            ? desktopCollapsed && hovered
              ? '0 18px 44px rgba(0, 0, 0, 0.55)'
              : '0 4px 18px rgba(0, 0, 0, 0.35)'
            : desktopCollapsed && hovered
              ? '0 14px 36px rgba(37, 83, 185, 0.16)'
              : '0 2px 8px rgba(37, 83, 185, 0.1)',
          transition: 'width 180ms cubic-bezier(0.4, 0, 0.2, 1), box-shadow 180ms ease',
          overflow: 'hidden',
        }}
      >
        {renderContent(isIconOnly, false)}
      </Box>

      {/* Mobile Slide-Over Drawer */}
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={onMobileClose}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', lg: 'none' },
          '& .MuiDrawer-paper': {
            width: 270,
            maxWidth: '86vw',
            bgcolor: 'background.paper',
            backgroundImage: 'none',
            borderRadius: '0 18px 18px 0',
          },
        }}
      >
        {renderContent(false, true)}
      </Drawer>
    </>
  );
};
