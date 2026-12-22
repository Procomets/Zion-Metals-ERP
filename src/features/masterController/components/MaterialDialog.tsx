import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  Button,
  CircularProgress,
  IconButton,
  Alert,
} from '@mui/material';
import { X } from 'lucide-react';
import type { MaterialMaster, MaterialMasterFormData } from '../types/materialMaster.types';
import { getEmptyMaterialForm } from '../types/materialMaster.types';

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (form: MaterialMasterFormData) => Promise<void>;
  editMaterial?: MaterialMaster | null;
}

const inputCls =
  'w-full h-10 px-3.5 rounded-[10px] border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 disabled:bg-slate-50 disabled:text-slate-500';
const labelCls = 'text-[10.5px] font-bold uppercase tracking-wider text-slate-600';

const MaterialDialog = ({ open, onClose, onSave, editMaterial }: Props) => {
  const [form, setForm] = useState<MaterialMasterFormData>(getEmptyMaterialForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editMaterial) {
      setForm({
        materialId: editMaterial.materialId,
        materialCode: editMaterial.materialCode,
        materialName: editMaterial.materialName,
        hsnSacCode: editMaterial.hsnSacCode ?? '',
        efficiencyPercentage: editMaterial.efficiencyPercentage,
        minimumStockKg: editMaterial.minimumStockKg,
        currentAvailableQty: editMaterial.currentAvailableQty ?? 0,
        unit: editMaterial.unit,
        status: editMaterial.status,
        showInWarehouse: editMaterial.showInWarehouse,
        showInProduction: editMaterial.showInProduction,
        showInCostLedger: editMaterial.showInCostLedger,
        showInReports: editMaterial.showInReports,
      });
    } else {
      setForm(getEmptyMaterialForm());
    }
    setError('');
  }, [editMaterial, open]);

  const set = (key: keyof MaterialMasterFormData, val: any) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  const validate = (): string => {
    if (!form.materialCode.trim()) return 'Material Code is required.';
    if (!form.materialName.trim()) return 'Material Name is required.';
    if (form.efficiencyPercentage < 0 || form.efficiencyPercentage > 100) {
      return 'Efficiency must be between 0 and 100.';
    }
    if (form.minimumStockKg < 0) return 'Minimum Stock cannot be negative.';
    if ((form.currentAvailableQty ?? 0) < 0) {
      return 'Current Available Quantity cannot be negative.';
    }
    return '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validate();
    if (err) {
      setError(err);
      return;
    }
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } catch (e: any) {
      setError(e.message ?? 'Failed to save material.');
    } finally {
      setSaving(false);
    }
  };

  const isEdit = !!editMaterial;

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: '18px',
            bgcolor: '#F8FAFC',
            maxHeight: '92vh',
            overflow: 'hidden',
          },
        },
      }}
    >
      {/* Clean White Header with X Close */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-3 flex-shrink-0">
        <div>
          <h2 className="text-[17px] font-bold text-[#0F3D5E]">
            {isEdit ? `Edit Material — ${editMaterial.materialCode}` : 'Add New Material'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isEdit
              ? 'Update material specification and current available stock.'
              : 'Register a new raw material in Master Controller.'}
          </p>
        </div>

        <IconButton
          size="small"
          onClick={onClose}
          disabled={saving}
          aria-label="Close"
          sx={{
            color: '#64748B',
            border: '1px solid #E2E8F0',
            width: 32,
            height: 32,
            '&:hover': { bgcolor: '#F8FAFC', color: '#0F172A' },
          }}
        >
          <X size={16} />
        </IconButton>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden flex-1">
        <DialogContent sx={{ p: { xs: 2, md: 3 }, overflowY: 'auto' }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2.5 }}>
              {error}
            </Alert>
          )}

          <div className="flex flex-col gap-5">
            {/* ── Section 1 — Basic Information ── */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-[14px] font-bold text-[#0F3D5E] pb-3 mb-4 border-b border-slate-100">
                Section 1 — Basic Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>
                    Material Code <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. RTR"
                    value={form.materialCode}
                    onChange={(e) => set('materialCode', e.target.value.toUpperCase())}
                    className={`${inputCls} font-mono uppercase`}
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Material ID</span>
                  <input
                    type="text"
                    placeholder="Auto-generated"
                    value={form.materialId}
                    onChange={(e) => set('materialId', e.target.value)}
                    disabled={isEdit}
                    className={`${inputCls} font-mono`}
                  />
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className={labelCls}>
                    Material Name <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Return Scrap"
                    value={form.materialName}
                    onChange={(e) => set('materialName', e.target.value)}
                    className={inputCls}
                  />
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className={labelCls}>HSN / SAC No.</span>
                  <input
                    type="text"
                    placeholder="e.g. 76020010"
                    value={form.hsnSacCode ?? ''}
                    onChange={(e) => set('hsnSacCode', e.target.value.toUpperCase())}
                    className={`${inputCls} font-mono`}
                  />
                </label>
              </div>
            </section>

            {/* ── Section 2 — Technical Properties ── */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-[14px] font-bold text-[#0F3D5E] pb-3 mb-4 border-b border-slate-100">
                Section 2 — Technical Properties
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Efficiency (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.1}
                    value={form.efficiencyPercentage}
                    onChange={(e) => set('efficiencyPercentage', parseFloat(e.target.value) || 0)}
                    className={inputCls}
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Minimum Stock ({form.unit || 'Kg'})</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={form.minimumStockKg}
                    onChange={(e) => set('minimumStockKg', parseFloat(e.target.value) || 0)}
                    className={inputCls}
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Unit</span>
                  <select
                    value={form.unit}
                    onChange={(e) => set('unit', e.target.value)}
                    className={inputCls}
                  >
                    <option value="Kg">Kg</option>
                    <option value="Ton">Ton</option>
                    <option value="Pcs">Pcs</option>
                    <option value="Ltr">Ltr</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Status</span>
                  <select
                    value={form.status}
                    onChange={(e) => set('status', e.target.value as 'Active' | 'Disabled')}
                    className={inputCls}
                  >
                    <option value="Active">Active</option>
                    <option value="Disabled">Disabled</option>
                  </select>
                </label>
              </div>
            </section>

            {/* ── Section 3 — Inventory Stock ── */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-[14px] font-bold text-[#0F3D5E] pb-3 mb-4 border-b border-slate-100">
                Section 3 — Inventory Stock
              </h3>
              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>
                  Current Available Quantity ({form.unit || 'Kg'})
                </span>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  placeholder="0"
                  value={form.currentAvailableQty ?? 0}
                  onChange={(e) => set('currentAvailableQty', parseFloat(e.target.value) || 0)}
                  className={inputCls}
                />
              </label>
            </section>
          </div>
        </DialogContent>

        {/* Sticky White Footer */}
        <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex items-center justify-end gap-2.5 flex-shrink-0">
          <Button variant="outlined" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? (
              <CircularProgress size={16} color="inherit" />
            ) : isEdit ? (
              'Update Material'
            ) : (
              'Add Material'
            )}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};

export default MaterialDialog;
