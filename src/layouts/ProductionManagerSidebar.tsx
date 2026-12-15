import { Factory, Warehouse, Truck, ShieldCheck, IndianRupee, ClipboardList } from 'lucide-react';
import { SidebarShell, type SidebarSection } from './SidebarShell';

interface SidebarProps {
  drawerWidth: number;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen: boolean;
  handleDrawerToggle: () => void;
  isMobile?: boolean;
}

const ProductionManagerSidebar = ({
  drawerWidth,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  handleDrawerToggle,
}: SidebarProps) => {
  const sections: SidebarSection[] = [
    {
      items: [
        { text: 'Production Ledger', icon: <Factory size={17} strokeWidth={1.6} />, path: '/production/production-ledger' },
        { text: 'Warehouse', icon: <Warehouse size={17} strokeWidth={1.6} />, path: '/production/warehouse' },
        { text: 'Inward Receipts', icon: <ClipboardList size={17} strokeWidth={1.6} />, path: '/production/inward-receipts' },
        { text: 'Dispatch Entry', icon: <Truck size={17} strokeWidth={1.6} />, path: '/production/dispatch' },
      ],
    },
    {
      items: [
        { text: 'Quality Control', icon: <ShieldCheck size={17} strokeWidth={1.6} />, path: '/production/quality-control' },
        { text: 'Cost Ledger', icon: <IndianRupee size={17} strokeWidth={1.6} />, path: '/production/cost-ledger' },
      ],
    },
  ];

  return (
    <SidebarShell
      title="Zion Metals ERP"
      sections={sections}
      roleLabel="PROD"
      drawerWidth={drawerWidth}
      collapsed={collapsed}
      onToggleCollapse={onToggleCollapse}
      mobileOpen={mobileOpen}
      handleDrawerToggle={handleDrawerToggle}
    />
  );
};

export default ProductionManagerSidebar;
