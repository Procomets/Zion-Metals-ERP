import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Factory,
  Calculator,
  Users,
  ShieldCheck,
  Warehouse,
  PackageCheck,
  Building2,
  Box as BoxIcon,
  Truck,
  Wallet,
  UserCheck,
  CalendarDays,
  Banknote,
  ShoppingBag,
  ReceiptText,
  BellRing,
  Settings,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { subscribePendingNotificationCount } from '../features/qualityControl/services/qualityControl.service';
import { SidebarShell, type SidebarNavItem, type SidebarSection } from './SidebarShell';

interface SidebarProps {
  drawerWidth: number;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen: boolean;
  handleDrawerToggle: () => void;
  isMobile?: boolean;
}

interface KeyedNavItem extends SidebarNavItem {
  moduleKey: string;
}

const Sidebar = ({
  drawerWidth,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  handleDrawerToggle,
}: SidebarProps) => {
  const { canViewModule } = useAuth();
  const [awaitingQcCount, setAwaitingQcCount] = useState(0);

  useEffect(() => {
    const unsub = subscribePendingNotificationCount((count) => {
      setAwaitingQcCount(count);
    });
    return () => unsub();
  }, []);

  const rawSections: KeyedNavItem[][] = [
    [
      { moduleKey: 'dashboard', text: 'Dashboard', icon: <LayoutDashboard size={17} strokeWidth={1.6} />, path: '/dashboard' },
      { moduleKey: 'productionLedger', text: 'Production Ledger', icon: <Factory size={17} strokeWidth={1.6} />, path: '/production-ledger' },
      { moduleKey: 'qcNotifications', text: 'Notifications', icon: <BellRing size={17} strokeWidth={1.6} />, path: '/qc-notifications', badgeCount: awaitingQcCount },
      { moduleKey: 'qualityControl', text: 'Quality Control', icon: <ShieldCheck size={17} strokeWidth={1.6} />, path: '/quality-control' },
      { moduleKey: 'warehouse', text: 'Warehouse', icon: <Warehouse size={17} strokeWidth={1.6} />, path: '/warehouse' },
      { moduleKey: 'finishedGoods', text: 'Finished Goods', icon: <PackageCheck size={17} strokeWidth={1.6} />, path: '/finished-goods' },
      { moduleKey: 'dispatch', text: 'Dispatch Management', icon: <Truck size={17} strokeWidth={1.6} />, path: '/dispatch' },
    ],
    [
      { moduleKey: 'purchaseOrder', text: 'Purchase Order', icon: <ShoppingBag size={17} strokeWidth={1.6} />, path: '/purchase-order' },
      { moduleKey: 'proformaInvoice', text: 'Proforma Invoice', icon: <ReceiptText size={17} strokeWidth={1.6} />, path: '/proforma-invoice' },
      { moduleKey: 'costLedger', text: 'Cost Ledger', icon: <Calculator size={17} strokeWidth={1.6} />, path: '/cost-ledger' },
      { moduleKey: 'expenseRegister', text: 'Expense Register', icon: <Wallet size={17} strokeWidth={1.6} />, path: '/expense-register' },
      { moduleKey: 'productionWages', text: 'Production Wages', icon: <Banknote size={17} strokeWidth={1.6} />, path: '/production-wages' },
    ],
    [
      { moduleKey: 'employeeMaster', text: 'Employee Master', icon: <UserCheck size={17} strokeWidth={1.6} />, path: '/employee-master' },
      { moduleKey: 'attendance', text: 'Attendance', icon: <CalendarDays size={17} strokeWidth={1.6} />, path: '/attendance' },
      { moduleKey: 'salarySheet', text: 'Salary Sheet', icon: <Banknote size={17} strokeWidth={1.6} />, path: '/salary-sheet' },
    ],
    [
      { moduleKey: 'vendorMaster', text: 'Vendor Master', icon: <Building2 size={17} strokeWidth={1.6} />, path: '/vendor-master' },
      { moduleKey: 'alloyMaster', text: 'Alloy Master', icon: <BoxIcon size={17} strokeWidth={1.6} />, path: '/alloy-master' },
      { moduleKey: 'masterController', text: 'Master Controller', icon: <Settings size={17} strokeWidth={1.6} />, path: '/master-controller' },
      { moduleKey: 'users', text: 'User Management', icon: <Users size={17} strokeWidth={1.6} />, path: '/users' },
    ],
  ];

  // Filter sections and items based on the signed-in user's module permissions
  const sections: SidebarSection[] = rawSections
    .map((group) => ({
      items: group.filter((item) => canViewModule(item.moduleKey)),
    }))
    .filter((section) => section.items.length > 0);

  return (
    <SidebarShell
      title="Zion Metals ERP"
      sections={sections}
      drawerWidth={drawerWidth}
      collapsed={collapsed}
      onToggleCollapse={onToggleCollapse}
      mobileOpen={mobileOpen}
      handleDrawerToggle={handleDrawerToggle}
    />
  );
};

export default Sidebar;
