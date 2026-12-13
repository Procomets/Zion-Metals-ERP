import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Box,
  Typography,
  Divider,
  Button,
  Chip,
  IconButton,
  Tooltip,
} from '@mui/material';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export interface SidebarNavItem {
  text: string;
  icon: React.ReactNode;
  path: string;
  badgeCount?: number;
}

export interface SidebarSection {
  items: SidebarNavItem[];
}

interface SidebarShellProps {
  title?: string;
  sections: SidebarSection[];
  roleLabel?: string;
  drawerWidth: number;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen: boolean;
  handleDrawerToggle: () => void;
}

export const SidebarShell = ({
  title = 'Zion Metals ERP',
  sections,
  roleLabel,
  drawerWidth,
  collapsed = false,
  onToggleCollapse,
  mobileOpen,
  handleDrawerToggle,
}: SidebarShellProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, user, profile } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const displayName = profile?.name || user?.displayName || 'Admin User';
  const displayEmail = user?.email || '';
  const badgeText = (roleLabel || profile?.role || 'ADMIN').toUpperCase();

  const renderDrawerContent = (isMobileView: boolean) => {
    const isMini = collapsed && !isMobileView;

    return (
      <Box
        sx={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          bgcolor: '#FFFFFF',
          fontFamily: '"Manrope", system-ui, -apple-system, sans-serif',
        }}
      >
        {/* Top Brand Header + Collapse Toggle */}
        <Box
          sx={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: isMini ? 'center' : 'space-between',
            px: isMini ? 1 : 2.5,
            borderBottom: '1px solid #F1F5F9',
            flexShrink: 0,
          }}
        >
          {!isMini && (
            <Typography
              sx={{
                fontWeight: 700,
                fontSize: '1rem',
                color: '#0F172A',
                letterSpacing: '-0.02em',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {title}
            </Typography>
          )}
          {!isMobileView && onToggleCollapse && (
            <Tooltip title={isMini ? 'Expand sidebar' : 'Collapse sidebar'}>
              <IconButton
                size="small"
                onClick={onToggleCollapse}
                aria-label={isMini ? 'Expand sidebar' : 'Collapse sidebar'}
                sx={{
                  color: '#475569',
                  width: 28,
                  height: 28,
                  borderRadius: '8px',
                  '&:hover': { bgcolor: '#F1F5F9', color: '#0F172A' },
                }}
              >
                {isMini ? <ChevronRight size={16} strokeWidth={1.8} /> : <ChevronLeft size={16} strokeWidth={1.8} />}
              </IconButton>
            </Tooltip>
          )}
        </Box>

        {/* Navigation Sections */}
        <Box
          sx={{
            overflowY: 'auto',
            overflowX: 'hidden',
            flex: 1,
            py: 1.75,
          }}
        >
          {sections.map((section, sectionIdx) => (
            <Box key={sectionIdx}>
              {sectionIdx > 0 && (
                <Divider sx={{ my: 1.75, mx: isMini ? 1.5 : 2.25, borderColor: '#F1F5F9' }} />
              )}
              <List sx={{ px: isMini ? 1 : 1.5, py: 0 }}>
                {section.items.map((item) => {
                  const isActive =
                    location.pathname === item.path ||
                    location.pathname.startsWith(item.path + '/');

                  const button = (
                    <ListItemButton
                      component={NavLink}
                      to={item.path}
                      onClick={isMobileView ? handleDrawerToggle : undefined}
                      sx={{
                        borderRadius: '10px',
                        py: 0.95,
                        px: isMini ? 1.25 : 1.5,
                        justifyContent: isMini ? 'center' : 'flex-start',
                        backgroundColor: isActive ? '#0B0F17' : 'transparent',
                        color: isActive ? '#FFFFFF' : '#64748B',
                        transition: 'background-color 0.15s ease, color 0.15s ease',
                        '&:hover': {
                          backgroundColor: isActive ? '#0B0F17' : '#F8FAFC',
                          color: isActive ? '#FFFFFF' : '#334155',
                        },
                      }}
                    >
                      <ListItemIcon
                        sx={{
                          color: isActive ? '#FFFFFF' : '#94A3B8',
                          minWidth: isMini ? 0 : 36,
                          mr: isMini ? 0 : 0.75,
                          justifyContent: 'center',
                        }}
                      >
                        {item.icon}
                      </ListItemIcon>
                      {!isMini && (
                        <ListItemText
                          primary={item.text}
                          sx={{
                            m: 0,
                            '& .MuiListItemText-primary': {
                              fontSize: '0.85rem',
                              fontWeight: isActive ? 600 : 500,
                              color: isActive ? '#FFFFFF' : '#64748B',
                              letterSpacing: '-0.005em',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            },
                          }}
                        />
                      )}
                      {!isMini && item.badgeCount && item.badgeCount > 0 ? (
                        <Chip
                          label={item.badgeCount}
                          size="small"
                          sx={{
                            height: 18,
                            minWidth: 18,
                            fontSize: '0.64rem',
                            fontWeight: 700,
                            bgcolor: '#F59E0B',
                            color: '#FFFFFF',
                            '& .MuiChip-label': { px: 0.65 },
                          }}
                        />
                      ) : null}
                    </ListItemButton>
                  );

                  return (
                    <ListItem key={item.text} disablePadding sx={{ mb: 0.7 }}>
                      {isMini ? (
                        <Tooltip title={item.text} placement="right">
                          {button}
                        </Tooltip>
                      ) : (
                        button
                      )}
                    </ListItem>
                  );
                })}
              </List>
            </Box>
          ))}
        </Box>

        {/* Compact Bottom User Profile Card + Sign Out */}
        <Box
          sx={{
            p: isMini ? 1 : 1.5,
            pt: 1.25,
            borderTop: '1px solid #F1F5F9',
            display: 'flex',
            flexDirection: 'column',
            gap: 0.75,
            flexShrink: 0,
          }}
        >
          {!isMini && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1,
                px: 1.25,
                py: 0.9,
                borderRadius: '10px',
                border: '1px solid #E5E7EB',
                bgcolor: '#FFFFFF',
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  sx={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: '#0F172A',
                    lineHeight: 1.2,
                  }}
                  noWrap
                >
                  {displayName}
                </Typography>
                <Typography
                  sx={{
                    fontSize: '0.65rem',
                    color: '#94A3B8',
                    mt: 0.15,
                  }}
                  noWrap
                >
                  {displayEmail}
                </Typography>
              </Box>
              <Box
                sx={{
                  px: 0.85,
                  py: 0.3,
                  borderRadius: '5px',
                  bgcolor: '#0B0F17',
                  color: '#FFFFFF',
                  fontSize: '0.56rem',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  flexShrink: 0,
                  lineHeight: 1,
                }}
              >
                {badgeText}
              </Box>
            </Box>
          )}

          {isMini ? (
            <Tooltip title="Sign Out" placement="right">
              <IconButton
                size="small"
                onClick={handleLogout}
                sx={{
                  color: '#EF4444',
                  borderRadius: '8px',
                  '&:hover': { bgcolor: '#FEF2F2' },
                }}
              >
                <LogOut size={15} strokeWidth={1.7} />
              </IconButton>
            </Tooltip>
          ) : (
            <Button
              size="small"
              startIcon={<LogOut size={14} strokeWidth={1.75} />}
              onClick={handleLogout}
              fullWidth
              sx={{
                justifyContent: 'flex-start',
                px: 1.25,
                py: 0.55,
                borderRadius: '8px',
                color: '#EF4444',
                fontWeight: 500,
                fontSize: '0.6rem',
                '&:hover': { bgcolor: '#FEF2F2' },
              }}
            >
              Sign Out
            </Button>
          )}
        </Box>
      </Box>
    );
  };

  return (
    <>
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={handleDrawerToggle}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': {
            boxSizing: 'border-box',
            width: 270,
            borderRight: '1px solid #E5E7EB',
            boxShadow: '4px 0 24px rgba(15, 23, 42, 0.06)',
          },
        }}
      >
        {renderDrawerContent(true)}
      </Drawer>

      <Drawer
        variant="permanent"
        sx={{
          display: { xs: 'none', md: 'block' },
          '& .MuiDrawer-paper': {
            boxSizing: 'border-box',
            width: drawerWidth,
            borderRight: '1px solid #E5E7EB',
            bgcolor: '#FFFFFF',
            transition: 'width 0.2s ease',
            overflowX: 'hidden',
          },
        }}
        open
      >
        {renderDrawerContent(false)}
      </Drawer>
    </>
  );
};
