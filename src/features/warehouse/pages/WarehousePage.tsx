import { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  IconButton,
  Tooltip,
  Skeleton,
  Chip,
  LinearProgress,
} from '@mui/material';
import { Package, RefreshCw, Search } from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import ExcelJS from 'exceljs';
import ExportExcelButton from '../../../components/common/ExportExcelButton';
import { fetchInventory, fetchMaterialReceipts } from '../services/warehouse.service';
import type { InventoryItem, MaterialReceipt, StockStatus } from '../types/warehouse.types';

const fmtDate = (ts: Timestamp | null | undefined) => {
  if (!ts) return '—';
  return ts.toDate().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const fmtNum = (v: number | undefined | null, decimals = 1) => {
  if (v === undefined || v === null) return '—';
  return v.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

const fmtMoney = (v: number | undefined | null) => {
  if (v === undefined || v === null || v === 0) return '—';
  return '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const getStatusConfig = (status: StockStatus) => {
  switch (status) {
    case 'Healthy':
      return { color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0', barColor: '#22c55e', label: 'Healthy' };
    case 'Low Stock':
      return { color: '#d97706', bg: '#fffbeb', border: '#fde68a', barColor: '#f59e0b', label: 'Low Stock' };
    case 'Critical Stock':
      return { color: '#dc2626', bg: '#fff5f5', border: '#fecaca', barColor: '#ef4444', label: 'Critical' };
    case 'Out Of Stock':
      return { color: '#991b1b', bg: '#fff1f2', border: '#fecdd3', barColor: '#f43f5e', label: 'Out Of Stock' };
    default:
      return { color: '#6b7280', bg: '#f9fafb', border: '#e5e7eb', barColor: '#9ca3af', label: status };
  }
};

const computeStatus = (current: number, minimum: number): StockStatus => {
  if (current <= 0) return 'Out Of Stock';
  if (current < minimum * 0.5) return 'Critical Stock';
  if (current < minimum) return 'Low Stock';
  return 'Healthy';
};

const getStockBarPercent = (current: number, minimum: number) => {
  if (minimum <= 0) return 100;
  const ratio = current / (minimum * 2);
  return Math.min(Math.max(ratio * 100, 0), 100);
};

interface OverviewProps {
  inventory: InventoryItem[];
  receipts: MaterialReceipt[];
}

const InventoryOverview = ({ inventory, receipts }: OverviewProps) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const totalStock = inventory.reduce((s, i) => s + (i.currentStockKg || 0), 0);
  const lowStockCount = inventory.filter((i) => {
    const s = computeStatus(i.currentStockKg, i.minimumStockKg);
    return s === 'Low Stock' || s === 'Critical Stock' || s === 'Out Of Stock';
  }).length;
  const receivedToday = receipts.filter((r) => {
    if (!r.dateReceived) return false;
    const d = r.dateReceived.toDate();
    d.setHours(0, 0, 0, 0);
    return d.getTime() === today.getTime();
  }).length;
  const totalValue = inventory.reduce(
    (s, i) => s + (i.currentStockKg || 0) * (i.averageCost || 0),
    0
  );
  const healthyCount = inventory.filter(
    (i) => computeStatus(i.currentStockKg, i.minimumStockKg) === 'Healthy'
  ).length;

  const kpis = [
    {
      label: 'Total Stock',
      sublabel: 'Inventory',
      value: `${fmtNum(totalStock, 1)} kg`,
      color: '#0f172a',
    },
    {
      label: 'Low Stock',
      sublabel: 'Materials',
      value: String(lowStockCount),
      color: '#dc2626',
    },
    {
      label: 'Healthy Stock',
      sublabel: 'Materials',
      value: String(healthyCount),
      color: '#15803d',
    },
    {
      label: 'Received Today',
      sublabel: 'Inward Receipts',
      value: String(receivedToday),
      color: '#0f172a',
    },
    {
      label: 'Inventory Value',
      sublabel: 'Inventory',
      value: totalValue > 0 ? '₹' + (totalValue / 100000).toFixed(2) + 'L' : '₹0',
      color: '#0f172a',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
      {kpis.map((k, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {k.label}
          </p>
          <p className="text-2xl font-bold mt-1 leading-tight" style={{ color: k.color }}>
            {k.value}
          </p>
          <p className="text-xs text-slate-400 mt-1">{k.sublabel}</p>
        </div>
      ))}
    </div>
  );
};

interface StockCardsProps {
  inventory: InventoryItem[];
  loading: boolean;
  searchTerm: string;
}

const MaterialStockCards = ({ inventory, loading, searchTerm }: StockCardsProps) => {
  const filtered = useMemo(
    () =>
      inventory.filter(
        (i) =>
          !searchTerm ||
          i.materialName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          i.materialCode.toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [inventory, searchTerm]
  );

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <Card key={i} sx={{ border: '1px solid #f1f5f9', borderRadius: 1 }}>
            <CardContent sx={{ p: 2.5 }}>
              <Skeleton width="60%" height={24} />
              <Skeleton width="40%" height={18} sx={{ mt: 1 }} />
              <Skeleton width="100%" height={8} sx={{ mt: 2, borderRadius: 4 }} />
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2 }}>
                <Skeleton width="30%" height={16} />
                <Skeleton width="30%" height={16} />
                <Skeleton width="30%" height={16} />
              </Box>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
      {filtered.map((item) => {
        const status = computeStatus(item.currentStockKg, item.minimumStockKg);
        const cfg = getStatusConfig(status);
        const barPct = getStockBarPercent(item.currentStockKg, item.minimumStockKg);

        return (
          <Card
            key={item.id}
            sx={{
              border: `1px solid ${cfg.border}`,
              borderRadius: 1.5,
              backgroundColor: cfg.bg,
              boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
              transition: 'all 0.2s',
              '&:hover': { boxShadow: '0 6px 20px rgba(0,0,0,0.09)', transform: 'translateY(-1px)' },
            }}
          >
            <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box
                    sx={{
                      px: 1.2,
                      py: 0.3,
                      borderRadius: 1.5,
                      fontSize: '0.65rem',
                      fontWeight: 700,
                      backgroundColor: '#f1f5f9',
                      color: '#0f172a',
                      border: '1px solid #e2e8f0',
                      letterSpacing: 0.5,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.materialCode}
                  </Box>
                  <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, color: '#1e293b' }}>
                    {item.materialName}
                  </Typography>
                </Box>
                <Box
                  sx={{
                    px: 1.5,
                    py: 0.4,
                    borderRadius: 20,
                    fontSize: '0.6rem',
                    fontWeight: 700,
                    backgroundColor: cfg.color + '18',
                    color: cfg.color,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {cfg.label}
                </Box>
              </Box>

              <Box sx={{ mb: 1.5 }}>
                <LinearProgress
                  variant="determinate"
                  value={barPct}
                  sx={{
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: '#e2e8f0',
                    '& .MuiLinearProgress-bar': {
                      backgroundColor: cfg.barColor,
                      borderRadius: 3,
                    },
                  }}
                />
              </Box>

              <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
                <Box>
                  <Typography
                    sx={{
                      fontSize: '0.6rem',
                      color: '#94a3b8',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: 0.4,
                    }}
                  >
                    Current Stock
                  </Typography>
                  <Typography sx={{ fontSize: '0.9rem', fontWeight: 800, color: cfg.color, mt: 0.2 }}>
                    {fmtNum(item.currentStockKg, 1)} kg
                  </Typography>
                </Box>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography
                    sx={{
                      fontSize: '0.6rem',
                      color: '#94a3b8',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: 0.4,
                    }}
                  >
                    Min. Stock
                  </Typography>
                  <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, color: '#475569', mt: 0.2 }}>
                    {fmtNum(item.minimumStockKg, 0)} kg
                  </Typography>
                </Box>
                <Box sx={{ textAlign: 'right' }}>
                  <Typography
                    sx={{
                      fontSize: '0.6rem',
                      color: '#94a3b8',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: 0.4,
                    }}
                  >
                    Avg. Cost
                  </Typography>
                  <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, color: '#475569', mt: 0.2 }}>
                    {item.averageCost > 0 ? fmtMoney(item.averageCost) : '—'}
                  </Typography>
                </Box>
              </Box>

              <Typography sx={{ fontSize: '0.65rem', color: '#94a3b8', mt: 1.5 }}>
                Last received:{' '}
                <span style={{ color: '#64748b', fontWeight: 600 }}>
                  {fmtDate(item.lastReceiptDate)}
                </span>
              </Typography>
            </CardContent>
          </Card>
        );
      })}
      {filtered.length === 0 && (
        <Box sx={{ gridColumn: '1/-1', py: 6, textAlign: 'center', color: '#94a3b8' }}>
          <Package size={40} style={{ marginBottom: 8, opacity: 0.4 }} />
          <Typography sx={{ fontWeight: 600 }}>No materials match your search</Typography>
        </Box>
      )}
    </div>
  );
};

const WarehousePage = ({
  productionManager = false,
}: {
  readOnly?: boolean;
  productionManager?: boolean;
}) => {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [receipts, setReceipts] = useState<MaterialReceipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [stockSearch, setStockSearch] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [inv, rec] = await Promise.all([fetchInventory(), fetchMaterialReceipts()]);
      setInventory(inv);
      setReceipts(rec);
    } catch (err) {
      console.error('Warehouse load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const enrichedInventory = useMemo(
    () =>
      inventory.map((item) => ({
        ...item,
        status: computeStatus(item.currentStockKg, item.minimumStockKg),
      })),
    [inventory]
  );

  const handleExportStockExcel = async () => {
    if (enrichedInventory.length === 0) return;

    let data = enrichedInventory;
    if (stockSearch) {
      const s = stockSearch.toLowerCase();
      data = data.filter(
        (i) =>
          i.materialName.toLowerCase().includes(s) ||
          i.materialCode.toLowerCase().includes(s)
      );
    }

    if (data.length === 0) return;

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Stock Overview');

    worksheet.columns = [
      { header: 'SI No', key: 'serialNo', width: 10 },
      { header: 'Material Code', key: 'code', width: 15 },
      { header: 'Material Name', key: 'name', width: 25 },
      { header: 'Current Stock (kg)', key: 'currentStock', width: 18 },
      { header: 'Min Stock (kg)', key: 'minStock', width: 15 },
      { header: 'Status', key: 'status', width: 15 },
      { header: 'Last Updated', key: 'lastUpdated', width: 15, style: { numFmt: 'dd mmm yyyy' } },
    ];

    const headerRow = worksheet.getRow(1);
    headerRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFADD8E6' } };
      cell.font = { bold: true };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    let sumCurrent = 0;
    let sumMin = 0;

    data.forEach((item, idx) => {
      const d =
        item.updatedAt instanceof Timestamp
          ? item.updatedAt.toDate()
          : item.updatedAt
            ? new Date(item.updatedAt)
            : null;
      worksheet.addRow({
        serialNo: idx + 1,
        code: item.materialCode,
        name: item.materialName,
        currentStock: item.currentStockKg || 0,
        minStock: item.minimumStockKg || 0,
        status: item.status,
        lastUpdated: d || null,
      });
      sumCurrent += item.currentStockKg || 0;
      sumMin += item.minimumStockKg || 0;
    });

    const totalRow = worksheet.addRow({
      serialNo: 'Total',
      currentStock: sumCurrent,
      minStock: sumMin,
    });

    totalRow.eachCell((cell, colNumber) => {
      cell.font = { bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
      if (colNumber > 4) {
        cell.alignment = { horizontal: 'right' };
      }
    });

    const fileName = `Warehouse Stock (${new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}).xlsx`;

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <Box className={`space-y-6 text-slate-800 antialiased ${productionManager ? 'pm-mode' : ''}`}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: { xs: 'stretch', sm: 'center' },
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Box>
          <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">
            Warehouse Management
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Raw material stock overview · Live stock monitoring
          </p>
        </Box>
        <Tooltip title="Refresh Data">
          <span style={{ display: 'inline-flex' }}>
            <IconButton
              onClick={loadData}
              disabled={loading}
              sx={{
                border: '1px solid #e2e8f0',
                backgroundColor: '#fff',
                borderRadius: 2,
                '&:hover': { backgroundColor: '#f8fafc' },
                alignSelf: { xs: 'flex-start', sm: 'auto' },
              }}
            >
              <RefreshCw
                size={18}
                className={loading ? 'animate-spin' : ''}
                style={{ color: '#64748b' }}
              />
            </IconButton>
          </span>
        </Tooltip>
      </Box>

      <InventoryOverview inventory={enrichedInventory} receipts={receipts} />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            alignItems: { xs: 'stretch', md: 'center' },
            gap: 1.5,
          }}
        >
          <Box sx={{ position: 'relative', flex: 1, maxWidth: { xs: '100%', sm: 320 }, width: '100%' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
              }}
            />
            <input
              type="text"
              value={stockSearch}
              onChange={(e) => setStockSearch(e.target.value)}
              placeholder="Search materials..."
              style={{
                width: '100%',
                paddingLeft: 36,
                paddingRight: 12,
                paddingTop: 8,
                paddingBottom: 8,
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                fontSize: '0.82rem',
                outline: 'none',
                color: '#1e293b',
                background: '#fff',
              }}
            />
          </Box>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {(['Healthy', 'Low Stock', 'Critical Stock', 'Out Of Stock'] as StockStatus[]).map((s) => {
              const cfg = getStatusConfig(s);
              const count = enrichedInventory.filter((i) => i.status === s).length;
              return (
                <Chip
                  key={s}
                  label={`${s}: ${count}`}
                  size="small"
                  sx={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    backgroundColor: cfg.bg,
                    color: cfg.color,
                    border: `1px solid ${cfg.border}`,
                  }}
                />
              );
            })}
          </Box>
          <ExportExcelButton
            onClick={handleExportStockExcel}
            sx={{ ml: { xs: 0, md: 'auto' } }}
          >
            Export Excel
          </ExportExcelButton>
        </Box>

        <MaterialStockCards inventory={enrichedInventory} loading={loading} searchTerm={stockSearch} />
      </Box>
    </Box>
  );
};

export default WarehousePage;
