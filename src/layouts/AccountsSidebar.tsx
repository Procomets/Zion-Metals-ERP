import {
  PackageCheck,
  Truck,
  Building2,
  Warehouse,
  Wallet,
  CalendarDays,
  Banknote,
  UserCheck,
  ShoppingBag,
  ReceiptText,
  ClipboardList,
} from 'lucide-react';
import { SidebarShell, type SidebarSection } from './SidebarShell';

interface SidebarProps {
  drawerWidth: number;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen: boolean;
  handleDrawerToggle: () => void;
  isMobile?: boolean;
}

const ACCOUNTS_SECTIONS: SidebarSection[] = [
  {
    items: [
      { text: 'Finished Goods', icon: <PackageCheck size={17} strokeWidth={1.6} />, path: '/accounts/finished-goods' },
      { text: 'Dispatch Management', icon: <Truck size={17} strokeWidth={1.6} />, path: '/accounts/dispatch' },
      { text: 'Warehouse', icon: <Warehouse size={17} strokeWidth={1.6} />, path: '/accounts/warehouse' },
      { text: 'Inward Receipts', icon: <ClipboardList size={17} strokeWidth={1.6} />, path: '/accounts/inward-receipts' },
    ],
  },
  {
    items: [
      { text: 'Purchase Order', icon: <ShoppingBag size={17} strokeWidth={1.6} />, path: '/accounts/purchase-order' },
      { text: 'Proforma Invoice', icon: <ReceiptText size={17} strokeWidth={1.6} />, path: '/accounts/proforma-invoice' },
      { text: 'Expense Register', icon: <Wallet size={17} strokeWidth={1.6} />, path: '/accounts/expense-register' },
    ],
  },
  {
    items: [
      { text: 'Employee Master', icon: <UserCheck size={17} strokeWidth={1.6} />, path: '/accounts/employee-master' },
      { text: 'Attendance', icon: <CalendarDays size={17} strokeWidth={1.6} />, path: '/accounts/attendance' },
      { text: 'Salary Sheet', icon: <Banknote size={17} strokeWidth={1.6} />, path: '/accounts/salary-sheet' },
      { text: 'Production Wages', icon: <Banknote size={17} strokeWidth={1.6} />, path: '/accounts/production-wages' },
    ],
  },
  {
    items: [
      { text: 'Vendor Master', icon: <Building2 size={17} strokeWidth={1.6} />, path: '/accounts/vendor-master' },
    ],
  },
];

const AccountsSidebar = ({
  drawerWidth,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  handleDrawerToggle,
}: SidebarProps) => {
  return (
    <SidebarShell
      title="Zion Metals ERP"
      sections={ACCOUNTS_SECTIONS}
      roleLabel="ACCOUNTS"
      drawerWidth={drawerWidth}
      collapsed={collapsed}
      onToggleCollapse={onToggleCollapse}
      mobileOpen={mobileOpen}
      handleDrawerToggle={handleDrawerToggle}
    />
  );
};

export default AccountsSidebar;
