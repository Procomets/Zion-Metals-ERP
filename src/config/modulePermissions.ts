export interface ModulePermission {
  view: boolean;
  edit: boolean;
  delete: boolean;
}

export type ModulePermissionsMap = Record<string, ModulePermission>;

export interface ErpModuleDef {
  key: string;
  label: string;
  description: string;
  path: string;
  category: 'OVERVIEW' | 'OPERATIONS' | 'FINANCE & ACCOUNTS' | 'HUMAN RESOURCES' | 'MASTERS & SETTINGS';
}

export const ERP_MODULES: ErpModuleDef[] = [
  // OVERVIEW
  {
    key: 'dashboard',
    label: 'Dashboard',
    description: 'Executive dashboard, KPI cards, and operational charts',
    path: '/dashboard',
    category: 'OVERVIEW',
  },

  // OPERATIONS
  {
    key: 'productionLedger',
    label: 'Production Ledger',
    description: 'Daily furnace heats, raw charge inputs, and ingot output',
    path: '/production-ledger',
    category: 'OPERATIONS',
  },
  {
    key: 'qualityControl',
    label: 'Quality Control — Lab Entry',
    description: 'Enter chemical composition values for pending or failed production heats',
    path: '/quality-control',
    category: 'OPERATIONS',
  },
  {
    key: 'qualityApproval',
    label: 'Quality Control — Approval',
    description: 'Review submitted lab values and approve or manage QC records',
    path: '/quality-approval',
    category: 'OPERATIONS',
  },
  {
    key: 'warehouse',
    label: 'Warehouse',
    description: 'Raw material scrap inventory, stock monitoring, and thresholds',
    path: '/warehouse',
    category: 'OPERATIONS',
  },
  {
    key: 'inwardReceipts',
    label: 'Inward Receipts',
    description: 'Raw material inward deliveries, vendor receipts, and stock intake',
    path: '/inward-receipts',
    category: 'OPERATIONS',
  },
  {
    key: 'rawMaterialSales',
    label: 'Raw Material Sales',
    description: 'Raw material trading sales, stock deduction, and GST Tax Invoice / DC PDFs',
    path: '/raw-material-sales',
    category: 'OPERATIONS',
  },
  {
    key: 'finishedGoods',
    label: 'Finished Goods',
    description: 'Approved alloy ingot inventory and bundle stock tracking',
    path: '/finished-goods',
    category: 'OPERATIONS',
  },
  {
    key: 'dispatch',
    label: 'Dispatch Management',
    description: 'Outward customer dispatches, tonnage, and delivery records',
    path: '/dispatch',
    category: 'OPERATIONS',
  },

  // FINANCE & ACCOUNTS
  {
    key: 'purchaseOrder',
    label: 'Purchase Order',
    description: 'Supplier PO creation, alloy specs, and order tracking',
    path: '/purchase-order',
    category: 'FINANCE & ACCOUNTS',
  },
  {
    key: 'invoiceDc',
    label: 'Invoice & DC Generation',
    description: 'Tax Invoice, GST e-Invoice, e-Way Bill, and Delivery Note PDFs from Dispatches',
    path: '/invoice-dc',
    category: 'FINANCE & ACCOUNTS',
  },
  {
    key: 'costLedger',
    label: 'Cost Ledger',
    description: 'Heat-wise production cost, yield efficiency, and margins',
    path: '/cost-ledger',
    category: 'FINANCE & ACCOUNTS',
  },
  {
    key: 'costLedgerProfit',
    label: 'Cost Ledger — Sold Cost & Profit',
    description: 'View and edit Sold Cost/Kg, Total Selling Cost, and Profit Amount',
    path: '/cost-ledger-profit',
    category: 'FINANCE & ACCOUNTS',
  },
  {
    key: 'expenseRegister',
    label: 'Expense Register',
    description: 'Monthly factory overheads, power, fuel, and misc expenses',
    path: '/expense-register',
    category: 'FINANCE & ACCOUNTS',
  },
  {
    key: 'productionWages',
    label: 'Production Wages',
    description: 'Furnace shift and casting labour wage computations',
    path: '/production-wages',
    category: 'FINANCE & ACCOUNTS',
  },

  // HUMAN RESOURCES
  {
    key: 'employeeMaster',
    label: 'Employee Master',
    description: 'Worker directory, wage profiles, and department records',
    path: '/employee-master',
    category: 'HUMAN RESOURCES',
  },
  {
    key: 'attendance',
    label: 'Attendance',
    description: 'Daily worker shifts, overtime, and attendance logs',
    path: '/attendance',
    category: 'HUMAN RESOURCES',
  },
  {
    key: 'salarySheet',
    label: 'Salary Sheet',
    description: 'Monthly payroll computation, advances, and net payouts',
    path: '/salary-sheet',
    category: 'HUMAN RESOURCES',
  },

  // MASTERS & SETTINGS
  {
    key: 'vendorMaster',
    label: 'Vendor Master',
    description: 'Directory of scrap suppliers, mills, and customers',
    path: '/vendor-master',
    category: 'MASTERS & SETTINGS',
  },
  {
    key: 'alloyMaster',
    label: 'Alloy Master',
    description: 'Alloy grades, target chemistry, and standard tolerances',
    path: '/alloy-master',
    category: 'MASTERS & SETTINGS',
  },
  {
    key: 'masterController',
    label: 'Master Controller',
    description: 'Material catalog, module toggles, and system lock settings',
    path: '/master-controller',
    category: 'MASTERS & SETTINGS',
  },
  {
    key: 'users',
    label: 'User Management',
    description: 'Assign designations and granular ERP module access rights',
    path: '/users',
    category: 'MASTERS & SETTINGS',
  },
  {
    key: 'generalSettings',
    label: 'General Settings',
    description: 'Manage Supervisor Master, Furnace Master, and Operator Master lists',
    path: '/general-settings',
    category: 'MASTERS & SETTINGS',
  },
];

export const MODULE_CATEGORIES: ErpModuleDef['category'][] = [
  'OVERVIEW',
  'OPERATIONS',
  'FINANCE & ACCOUNTS',
  'HUMAN RESOURCES',
  'MASTERS & SETTINGS',
];

export const TOTAL_ERP_MODULES = ERP_MODULES.length;

export const DESIGNATION_OPTIONS = [
  'Admin',
  'Production Manager',
  'Accounts Manager',
  'Shift Supervisor',
  'Quality Control',
  'Warehouse Supervisor',
  'Dispatch Coordinator',
  'HR & Payroll',
];

export const createEmptyPermissions = (): ModulePermissionsMap => {
  const map: ModulePermissionsMap = {};
  ERP_MODULES.forEach((m) => {
    map[m.key] = { view: false, edit: false, delete: false };
  });
  return map;
};

export const createAllAccessPermissions = (): ModulePermissionsMap => {
  const map: ModulePermissionsMap = {};
  ERP_MODULES.forEach((m) => {
    map[m.key] = { view: true, edit: true, delete: true };
  });
  return map;
};

export type PresetKey = 'all' | 'manager' | 'supervisor' | 'accountant' | 'viewOnly' | 'clear';

export const buildPresetPermissions = (preset: PresetKey): ModulePermissionsMap => {
  const map = createEmptyPermissions();

  if (preset === 'clear') return map;

  if (preset === 'all') return createAllAccessPermissions();

  if (preset === 'viewOnly') {
    ERP_MODULES.forEach((m) => {
      map[m.key] = { view: true, edit: false, delete: false };
    });
    return map;
  }

  if (preset === 'manager') {
    ERP_MODULES.forEach((m) => {
      if (m.key === 'users') {
        map[m.key] = { view: false, edit: false, delete: false };
      } else {
        map[m.key] = { view: true, edit: true, delete: false };
      }
    });
    return map;
  }

  if (preset === 'supervisor') {
    const keys = [
      'productionLedger',
      'qualityControl',
      'warehouse',
      'inwardReceipts',
      'rawMaterialSales',
      'finishedGoods',
      'dispatch',
      'attendance',
    ];
    keys.forEach((k) => {
      map[k] = { view: true, edit: true, delete: false };
    });
    return map;
  }

  if (preset === 'accountant') {
    const viewOnlyKeys = ['finishedGoods', 'productionWages'];
    const editKeys = [
      'dispatch',
      'vendorMaster',
      'purchaseOrder',
      'invoiceDc',
      'warehouse',
      'inwardReceipts',
      'rawMaterialSales',
      'employeeMaster',
      'expenseRegister',
      'attendance',
      'salarySheet',
    ];
    viewOnlyKeys.forEach((k) => {
      map[k] = { view: true, edit: false, delete: false };
    });
    editKeys.forEach((k) => {
      map[k] = { view: true, edit: true, delete: false };
    });
    return map;
  }

  return map;
};

export const countAccessibleModules = (perms?: ModulePermissionsMap): number => {
  if (!perms) return 0;
  return ERP_MODULES.filter((m) => perms[m.key]?.view).length;
};

export const getModuleByPath = (pathname: string): ErpModuleDef | undefined => {
  return ERP_MODULES.find(
    (m) => pathname === m.path || pathname.startsWith(m.path + '/')
  );
};
