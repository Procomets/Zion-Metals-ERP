import { useState, useEffect } from 'react';
import {
  AppBar,
  Toolbar,
  IconButton,
  Typography,
  Box,
  Avatar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Tooltip,
  Alert,
} from '@mui/material';
import { useLocation } from 'react-router-dom';
import { Menu as MenuIcon, Lock, Unlock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { subscribeToLockStatus, verifyLockPassword, toggleLockStatus } from '../services/settings.service';

interface NavbarProps {
  handleDrawerToggle: () => void;
  drawerWidth: number;
}

const ROUTE_TITLES: Array<{ match: string; title: string }> = [
  { match: '/dashboard', title: 'Dashboard' },
  { match: '/production-ledger', title: 'Production Ledger' },
  { match: '/qc-notifications', title: 'QC Notifications' },
  { match: '/quality-control', title: 'Quality Control' },
  { match: '/warehouse', title: 'Warehouse' },
  { match: '/finished-goods', title: 'Finished Goods' },
  { match: '/dispatch', title: 'Dispatch Management' },
  { match: '/purchase-order', title: 'Purchase Order' },
  { match: '/proforma-invoice', title: 'Proforma Invoice' },
  { match: '/cost-ledger', title: 'Cost Ledger' },
  { match: '/expense-register', title: 'Expense Register' },
  { match: '/production-wages', title: 'Production Wages' },
  { match: '/employee-master', title: 'Employee Master' },
  { match: '/master-controller', title: 'Master Controller' },
  { match: '/vendor-master', title: 'Vendor Master' },
  { match: '/alloy-master', title: 'Alloy Master' },
  { match: '/users', title: 'User Management' },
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

  const [locked, setLocked] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(false);

  const name = profile?.name || 'Admin User';
  const role = profile?.role || 'Plant Manager';
  const firstLetter = name.trim().charAt(0).toUpperCase() || 'A';
  const isAdmin = role.toLowerCase().includes('admin');
  const pageTitle = getPageTitle(location.pathname);

  useEffect(() => {
    const unsubscribe = subscribeToLockStatus((status) => {
      setLocked(status);
    });
    return () => unsubscribe();
  }, []);

  const handleLockClick = () => {
    setPassword('');
    setError('');
    setDialogOpen(true);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    setError('');
    try {
      const isCorrect = await verifyLockPassword(password);
      if (isCorrect) {
        await toggleLockStatus(locked);
        setDialogOpen(false);
      } else {
        setError('Incorrect password. Please try again.');
      }
    } catch (err) {
      console.error(err);
      setError('Failed to update lock status.');
    } finally {
      setProcessing(false);
    }
  };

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
              <Tooltip
                title={
                  locked
                    ? 'Approved entries are locked. Click to unlock.'
                    : 'Approved entries are unlocked. Click to lock.'
                }
              >
                <Button
                  variant="outlined"
                  size="small"
                  onClick={handleLockClick}
                  startIcon={locked ? <Lock size={14} /> : <Unlock size={14} />}
                  sx={{
                    height: 36,
                    px: 1.75,
                    borderRadius: '10px',
                    borderColor: locked ? '#E2E8F0' : '#BBF7D0',
                    bgcolor: locked ? '#FFFFFF' : '#F0FDF4',
                    color: locked ? '#0F172A' : '#15803D',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    '&:hover': {
                      borderColor: locked ? '#CBD5E1' : '#86EFAC',
                      bgcolor: locked ? '#F8FAFC' : '#DCFCE7',
                    },
                  }}
                >
                  {locked ? 'Access Lock' : 'Unlocked'}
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

      {/* Lock/Unlock Password Dialog */}
      <Dialog open={dialogOpen} onClose={() => !processing && setDialogOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={handlePasswordSubmit}>
          <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            {locked ? <Unlock style={{ color: '#16A34A' }} size={18} /> : <Lock style={{ color: '#DC2626' }} size={18} />}
            {locked ? 'Unlock Approved Entries' : 'Lock Approved Entries'}
          </DialogTitle>
          <DialogContent>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Please enter the master lock password to {locked ? 'unlock' : 'lock'} all admin-approved data entries.
            </Typography>
            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}
            <TextField
              autoFocus
              label="Password"
              type="password"
              fullWidth
              size="small"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={processing}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setDialogOpen(false)} disabled={processing} color="inherit">
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={processing || !password}>
              {processing ? 'Verifying...' : locked ? 'Unlock' : 'Lock'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
};

export default Navbar;
