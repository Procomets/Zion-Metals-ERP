import React, { useState, useEffect, useMemo } from 'react';
import {
  Alert,
  Button,
  Snackbar,
  Tab,
  Tabs,
} from '@mui/material';
import { Plus } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import type {
  PurchaseOrder,
  PurchaseOrderCategory,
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

  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [activeCategory, setActiveCategory] = useState<PurchaseOrderCategory>('OUR_PO');
  const [loadingOrders, setLoadingOrders] = useState<boolean>(true);
  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingOrder, setEditingOrder] = useState<PurchaseOrder | null>(null);
  const [previewOrder, setPreviewOrder] = useState<PurchaseOrder | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'error' | 'info';
  }>({
    open: false,
    message: '',
    severity: 'success',
  });

  const userRole = (profile?.role || '').toLowerCase();
  const isAccounts = accountsMode || userRole.includes('accounts');
  const canDelete = !isAccounts && canDeleteModule('purchaseOrder');

  useEffect(() => {
    setLoadingOrders(true);
    const unsubscribe = subscribePurchaseOrders((list) => {
      setOrders(list);
      setLoadingOrders(false);
    });
    return () => unsubscribe();
  }, []);

  const filteredOrders = useMemo(
    () => orders.filter((o) => (o.poCategory || 'OUR_PO') === activeCategory),
    [orders, activeCategory]
  );

  const nextPoSuggestion = useMemo(() => generateNextPoNumber(orders), [orders]);

  const totalPos = filteredOrders.length;
  const totalValue = filteredOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const uniqueVendors = new Set(filteredOrders.map((o) => o.vendorName).filter(Boolean)).size;

  const handleOpenAdd = () => {
    setEditingOrder(null);
    setFormOpen(true);
  };

  const handleEdit = (order: PurchaseOrder) => {
    setEditingOrder(order);
    setFormOpen(true);
  };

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
      } else {
        const runningPoNumber = generateNextPoNumber(orders);
        const finalForm: PurchaseOrderFormData = {
          ...formData,
          poNumber: formData.poNumber.trim() || runningPoNumber,
        };
        const newId = await createPurchaseOrder(finalForm, creatorName);
        savedPoData = {
          id: newId,
          ...finalForm,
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
          message: `Purchase Order ${finalForm.poNumber} created successfully.`,
          severity: 'success',
        });
      }

      if (andGeneratePdf) {
        downloadPurchaseOrderPdf(savedPoData);
      }

      setFormOpen(false);
      setEditingOrder(null);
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
    <div className="max-w-full">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Purchase Order Management</h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Create purchase orders with running PO numbers, Vendor Master integration, and view previous PO records.
          </p>
        </div>

        {canEdit && (
          <Button
            variant="contained"
            startIcon={<Plus size={16} />}
            onClick={handleOpenAdd}
            sx={{
              textTransform: 'none',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '0.82rem',
              bgcolor: '#0B0F17',
              '&:hover': { bgcolor: '#1E293B' },
            }}
          >
            {activeCategory === 'CUSTOMER_PO' ? 'Add Customer Alloy PO' : 'Add Raw Material PO'}
          </Button>
        )}
      </div>

      {/* 2-Section Tabs: Our PO (Raw Materials) vs Customer PO (Finished Goods Alloy) */}
      <div className="mb-5 border-b border-slate-200 bg-white rounded-t-xl px-2">
        <Tabs
          value={activeCategory}
          onChange={(_, val) => setActiveCategory(val)}
          sx={{
            '& .MuiTab-root': { textTransform: 'none', fontWeight: 700, fontSize: '0.84rem' },
          }}
        >
          <Tab value="OUR_PO" label="Our PO (Raw Materials)" />
          <Tab value="CUSTOMER_PO" label="Customer PO (Finished Goods Alloy)" />
        </Tabs>
      </div>

      {/* Minimal KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Generated POs
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{totalPos}</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Order Value
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            ₹{Math.round(totalValue).toLocaleString('en-IN')}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {activeCategory === 'CUSTOMER_PO' ? 'Active Customers' : 'Active Vendors'}
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{uniqueVendors}</div>
        </div>
      </div>

      {/* Previous PO Records Table & Toolbar */}
      <PurchaseOrderHistory
        orders={filteredOrders}
        loading={loadingOrders}
        canEdit={canEdit}
        canDelete={canDelete}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onGeneratePdf={handleGeneratePdf}
        onPreview={(order) => setPreviewOrder(order)}
      />

      {/* Add / Edit Purchase Order Modal */}
      {canEdit && (
        <PurchaseOrderForm
          open={formOpen}
          onClose={() => {
            if (!isSaving) {
              setFormOpen(false);
              setEditingOrder(null);
            }
          }}
          initialData={editingOrder}
          poCategory={activeCategory}
          nextPoNumberSuggestion={nextPoSuggestion}
          onSave={handleSave}
          isSaving={isSaving}
          onPreview={(draft) => setPreviewOrder(draft)}
        />
      )}

      {/* Preview Dialog */}
      <PurchaseOrderPreviewDialog
        open={Boolean(previewOrder)}
        onClose={() => setPreviewOrder(null)}
        purchaseOrder={previewOrder}
      />

      {/* Toast Notification */}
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
    </div>
  );
};

export default PurchaseOrderPage;
