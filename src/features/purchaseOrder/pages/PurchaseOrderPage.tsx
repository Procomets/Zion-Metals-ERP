import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Box,
  Typography,
  Tabs,
  Tab,
  Snackbar,
  Alert,
  Card,
  CardContent,
  Grid,
} from '@mui/material';
import {
  History,
  FilePlus,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import type {
  PurchaseOrder,
  PurchaseOrderFormData,
} from '../types/purchaseOrder.types';
import {
  subscribePurchaseOrders,
  createPurchaseOrder,
  updatePurchaseOrder,
  deletePurchaseOrder,
  generateNextPoNumber,
  calculatePurchaseOrderTotals,
} from '../services/purchaseOrder.service';
import { downloadPurchaseOrderPdf } from '../utils/purchaseOrderPdf';
import { PurchaseOrderForm } from '../components/PurchaseOrderForm';
import { PurchaseOrderHistory } from '../components/PurchaseOrderHistory';
import { PurchaseOrderPreviewDialog } from '../components/PurchaseOrderPreviewDialog';

interface Props {
  accountsMode?: boolean;
}

export const PurchaseOrderPage: React.FC<Props> = ({ accountsMode = false }) => {
  const { user, profile, canEditModule, canDeleteModule } = useAuth();
  const canEdit = canEditModule('purchaseOrder');
  const [activeTab, setActiveTab] = useState<number>(() => (canEditModule('purchaseOrder') ? 0 : 1));
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState<boolean>(true);
  const [editingOrder, setEditingOrder] = useState<PurchaseOrder | null>(null);
  const [previewOrder, setPreviewOrder] = useState<PurchaseOrder | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Notification state
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'error' | 'info';
  }>({
    open: false,
    message: '',
    severity: 'success',
  });

  // Role detection: accounts team cannot delete
  const userRole = (profile?.role || '').toLowerCase();
  const isAccounts = accountsMode || userRole.includes('accounts');
  const canDelete = !isAccounts && canDeleteModule('purchaseOrder');

  // Real-time subscription to purchaseOrders collection
  useEffect(() => {
    setLoadingOrders(true);
    const unsubscribe = subscribePurchaseOrders((list) => {
      setOrders(list);
      setLoadingOrders(false);
    });

    return () => unsubscribe();
  }, []);

  // Compute next PO sequence suggestion
  const nextPoSuggestion = useMemo(() => {
    return generateNextPoNumber(orders);
  }, [orders]);

  // Summary Metrics
  const totalPos = orders.length;
  const totalValue = orders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const uniqueVendors = new Set(orders.map((o) => o.vendorName).filter(Boolean)).size;

  // Handlers
  const handleSave = async (formData: PurchaseOrderFormData, andGeneratePdf: boolean) => {
    try {
      setIsSaving(true);
      const creatorName = profile?.name || user?.email || (isAccounts ? 'Accounts Team' : 'Admin');
      const calc = calculatePurchaseOrderTotals(
        formData.items,
        formData.terms?.gstTax || '',
        formData.includeGstInTotal
      );

      let savedPoData: PurchaseOrder;

      if (editingOrder) {
        await updatePurchaseOrder(editingOrder.id, formData, creatorName);
        savedPoData = {
          ...editingOrder,
          ...formData,
          items: calc.items,
          subTotal: calc.subTotal,
          taxPercent: calc.taxPercent,
          taxAmount: calc.taxAmount,
          includeGstInTotal: calc.includeGstInTotal,
          totalAmount: calc.totalAmount,
          updatedBy: creatorName,
        };
        setSnackbar({
          open: true,
          message: `Purchase Order ${formData.poNumber} updated successfully.`,
          severity: 'success',
        });
        setEditingOrder(null);
      } else {
        const newId = await createPurchaseOrder(formData, creatorName);
        savedPoData = {
          id: newId,
          ...formData,
          items: calc.items,
          subTotal: calc.subTotal,
          taxPercent: calc.taxPercent,
          taxAmount: calc.taxAmount,
          includeGstInTotal: calc.includeGstInTotal,
          totalAmount: calc.totalAmount,
          createdBy: creatorName,
          updatedBy: creatorName,
          createdAt: {} as any,
          updatedAt: {} as any,
        };
        setSnackbar({
          open: true,
          message: `Purchase Order ${formData.poNumber} created and saved to Firebase.`,
          severity: 'success',
        });
      }

      if (andGeneratePdf) {
        downloadPurchaseOrderPdf(savedPoData);
      }

      // Switch to history tab to view generated PO
      setActiveTab(1);
    } catch (err: any) {
      console.error('Error saving purchase order', err);
      setSnackbar({
        open: true,
        message: err.message || 'Failed to save Purchase Order. Please try again.',
        severity: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (order: PurchaseOrder) => {
    setEditingOrder(order);
    setActiveTab(0); // Switch to form tab
  };

  const handleDelete = async (order: PurchaseOrder) => {
    if (!canDelete) {
      setSnackbar({
        open: true,
        message: 'Accounts team is not permitted to delete purchase orders.',
        severity: 'error',
      });
      return;
    }

    try {
      await deletePurchaseOrder(order.id);
      setSnackbar({
        open: true,
        message: `Purchase Order ${order.poNumber} deleted successfully.`,
        severity: 'success',
      });
    } catch (err: any) {
      console.error('Error deleting purchase order', err);
      setSnackbar({
        open: true,
        message: err.message || 'Failed to delete Purchase Order.',
        severity: 'error',
      });
    }
  };

  const handleGeneratePdf = (order: PurchaseOrder) => {
    downloadPurchaseOrderPdf(order);
    setSnackbar({
      open: true,
      message: `Downloaded PDF for ${order.poNumber}.`,
      severity: 'info',
    });
  };

  return (
    <Box sx={{ pb: 6 }}>
      {/* Page Title & Context Header */}
      <Box sx={{ mb: 3 }}>
        <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">
          Purchase Order Management
        </h1>
        <p className="text-[13px] text-slate-500 mt-0.5">
          Generate formal ZION METALS Moulding Works purchase orders with exact PDF formatting, vendor master integration, and complete order history.
        </p>
      </Box>

      {/* Overview Metric Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Total Generated POs
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{totalPos}</p>
            <p className="text-xs text-slate-400 mt-1">All recorded orders</p>
          </div>
        </Grid>

        <Grid size={{ xs: 12, sm: 4 }}>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Total Order Value
            </p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">
              ₹ {totalValue.toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-slate-400 mt-1">Cumulative PO amount</p>
          </div>
        </Grid>

        <Grid size={{ xs: 12, sm: 4 }}>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Active Vendors
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{uniqueVendors}</p>
            <p className="text-xs text-slate-400 mt-1">Suppliers with purchase orders</p>
          </div>
        </Grid>
      </Grid>

      {/* Tabs Navigation */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={(_, val) => {
            setActiveTab(val);
            if (val === 1 && editingOrder) {
              setEditingOrder(null);
            }
          }}
          sx={{
            '& .MuiTab-root': {
              textTransform: 'none',
              fontWeight: 700,
              fontSize: '0.95rem',
              minHeight: 48,
            },
          }}
        >
          {canEdit && (
            <Tab
              icon={<FilePlus size={18} />}
              iconPosition="start"
              label={editingOrder ? `Edit PO (${editingOrder.poNumber})` : 'New Purchase Order'}
            />
          )}
          <Tab
            icon={<History size={18} />}
            iconPosition="start"
            label={`PO History (${orders.length})`}
          />
        </Tabs>
      </Box>

      {/* Tab Panels */}
      {canEdit && activeTab === 0 && (
        <PurchaseOrderForm
          initialData={editingOrder}
          nextPoNumberSuggestion={nextPoSuggestion}
          onSave={handleSave}
          onCancelEdit={() => {
            setEditingOrder(null);
          }}
          isSaving={isSaving}
          onPreview={(draft) => setPreviewOrder(draft)}
        />
      )}

      {(activeTab === 1 || !canEdit) && (
        <PurchaseOrderHistory
          orders={orders}
          loading={loadingOrders}
          canEdit={canEdit}
          canDelete={canDelete}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onGeneratePdf={handleGeneratePdf}
          onPreview={(order) => setPreviewOrder(order)}
        />
      )}

      {/* Preview Dialog */}
      <PurchaseOrderPreviewDialog
        open={Boolean(previewOrder)}
        onClose={() => setPreviewOrder(null)}
        purchaseOrder={previewOrder}
      />

      {/* Snackbar Notifications */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          variant="filled"
          sx={{
            width: '100%',
            fontWeight: 600,
            ...(snackbar.severity === 'success' ? { bgcolor: '#16A34A', color: '#FFFFFF' } : {}),
            ...(snackbar.severity === 'error' ? { bgcolor: '#DC2626', color: '#FFFFFF' } : {}),
          }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default PurchaseOrderPage;
