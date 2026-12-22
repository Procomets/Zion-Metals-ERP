import { useState, useEffect, useMemo } from 'react';
import {
  AppBar,
  Toolbar,
  IconButton,
  Typography,
  Box,
  Avatar,
  Button,
  Tooltip,
  Snackbar,
  Alert,
} from '@mui/material';
import { useLocation } from 'react-router-dom';
import { Menu as MenuIcon, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  subscribeAccessLockSettings,
  type AccessLockSettings,
} from '../services/settings.service';
import { AccessLockModal } from '../components/AccessLockModal';

interface NavbarProps {
  handleDrawerToggle: () => void;
  drawerWidth: number;
}

const ROUTE_TITLES: Array<{ match: string; title: string }> = [
  { match: '/dashboard', title: 'Dashboard' },
  { match: '/production-ledger', title: 'Production Ledger' },
  { match: '/quality-control', title: 'Quality Control' },
  { match: '/warehouse', title: 'Warehouse' },
  { match: '/inward-receipts', title: 'Inward Receipts' },
  { match: '/finished-goods', title: 'Finished Goods' },
  { match: '/dispatch', title: 'Dispatch Management' },
  { match: '/purchase-order', title: 'Purchase Order' },
  { match: '/invoice-dc', title: 'Invoice & DC Generation' },
  { match: '/raw-material-sales', title: 'Raw Material Sales' },
  { match: '/cost-ledger', title: 'Cost Ledger' },
  { match: '/expense-register', title: 'Expense Register' },
  { match: '/production-wages', title: 'Production Wages' },
  { match: '/employee-master', title: 'Employee Master' },
  { match: '/master-controller', title: 'Material Master' },
  { match: '/vendor-master', title: 'Vendor Master' },
  { match: '/alloy-master', title: 'Alloy Master' },
  { match: '/users', title: 'User Management' },
  { match: '/general-settings', title: 'General Settings' },
  { match: '/attendance', title: 'Attendance' },
  { match: '/salary-sheet', title: 'Salary Sheet' },
  { match: '/exports', title: 'Export Center' },
];

const getPageTitle = (pathname: string): string => {
  const found = ROUTE_TITLES.find((item) => pathname.includes(item.match));
  return found ? found.title : 'Zion Metals ERP';
};

const Navbar = ({ handleDrawerToggle, drawerWidth }: NavbarProps) => {
  const { profile } = useAuth();
  const location = useLocation();

  const [lockSettings, setLockSettings] = useState<AccessLockSettings>({ locks: {} });
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const name = profile?.name || 'Admin User';
  const role = profile?.role || 'Plant Manager';
  const firstLetter = name.trim().charAt(0).toUpperCase() || 'A';
  const isAdmin = role.toLowerCase().includes('admin');
  const pageTitle = getPageTitle(location.pathname);

  useEffect(() => {
    const unsubscribe = subscribeAccessLockSettings((settings) => {
      setLockSettings(settings);
    });
    return () => unsubscribe();
  }, []);

  const totalLocksActive = useMemo(() => {
    return Object.values(lockSettings.locks || {}).reduce(
      (acc, st) => acc + (st.lockEdit ? 1 : 0) + (st.lockDelete ? 1 : 0),
      0
    );
  }, [lockSettings]);

  return (
    <>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { md: `calc(100% - ${drawerWidth}px)` },
          ml: { md: `${drawerWidth}px` },
          backgroundColor: '#FFFFFF',
          borderBottom: '1px solid #E5E7EB',
          color: '#0F172A',
          transition: 'width 0.2s ease, margin-left 0.2s ease',
        }}
      >
        <Toolbar sx={{ height: 64, px: { xs: 2, md: 3 } }}>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 1.5, display: { md: 'none' }, color: '#0F172A' }}
          >
            <MenuIcon size={20} />
          </IconButton>

          <Typography
            variant="h6"
            sx={{
              fontWeight: 700,
              fontSize: '1.05rem',
              color: '#0F172A',
              letterSpacing: '-0.015em',
            }}
            noWrap
          >
            {pageTitle}
          </Typography>

          <Box sx={{ flexGrow: 1 }} />

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {isAdmin && (
              <Tooltip title="Configure Per-Module Edit & Delete Lock Controls">
                <Button
                  variant="outlined"
                  size="small"
                  onClick={() => setLockModalOpen(true)}
                  startIcon={<Lock size={14} />}
                  sx={{
                    height: 36,
                    px: 1.75,
                    borderRadius: '10px',
                    borderColor: totalLocksActive > 0 ? '#FDE68A' : '#E2E8F0',
                    bgcolor: totalLocksActive > 0 ? '#FFFBEB' : '#FFFFFF',
                    color: totalLocksActive > 0 ? '#B45309' : '#0F172A',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    '&:hover': {
                      borderColor: totalLocksActive > 0 ? '#FCD34D' : '#CBD5E1',
                      bgcolor: totalLocksActive > 0 ? '#FEF3C7' : '#F8FAFC',
                    },
                  }}
                >
                  {totalLocksActive > 0 ? `Access Lock (${totalLocksActive})` : 'Access Lock'}
                </Button>
              </Tooltip>
            )}

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <Box sx={{ display: { xs: 'none', sm: 'block' }, textAlign: 'right' }}>
                <Typography sx={{ fontWeight: 700, fontSize: '0.82rem', color: '#0F172A', lineHeight: 1.2 }}>
                  {name}
                </Typography>
                <Typography sx={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 500 }}>
                  {role}
                </Typography>
              </Box>
              <Avatar
                sx={{
                  bgcolor: '#0B0F17',
                  color: '#FFFFFF',
                  width: 36,
                  height: 36,
                  fontSize: '0.85rem',
                  fontWeight: 700,
                }}
              >
                {firstLetter}
              </Avatar>
            </Box>
          </Box>
        </Toolbar>
      </AppBar>

      <AccessLockModal
        open={lockModalOpen}
        onClose={() => setLockModalOpen(false)}
        settings={lockSettings}
        onSuccessToast={(msg) => setToastMsg(msg)}
      />

      <Snackbar
        open={Boolean(toastMsg)}
        autoHideDuration={4000}
        onClose={() => setToastMsg('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setToastMsg('')}
          severity="success"
          variant="filled"
          sx={{ width: '100%', bgcolor: '#16A34A', color: '#FFFFFF', fontWeight: 600 }}
        >
          {toastMsg}
        </Alert>
      </Snackbar>
    </>
  );
};

export default Navbar;
