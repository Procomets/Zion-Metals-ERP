import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  Button,
  CircularProgress,
  IconButton,
  Alert,
  Switch,
} from '@mui/material';
import { Plus, Trash2, X } from 'lucide-react';
import type {
  AlloyMaster,
  AlloyMasterFormData,
  AlloyCategory,
  AlloyStatus,
  ChemicalElement,
} from '../types/alloyMaster.types';
import {
  getEmptyAlloyForm,
  ALLOY_CATEGORIES,
  ALLOY_STATUSES,
  ALLOY_TEMPLATES,
  DEFAULT_ELEMENTS,
} from '../types/alloyMaster.types';

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (form: AlloyMasterFormData) => Promise<void>;
  editAlloy: AlloyMaster | null;
}

const PRESET_COLORS = [
  '#0B0F17',
  '#1565C0',
  '#0891b2',
  '#15803d',
  '#dc2626',
  '#9333ea',
  '#d97706',
  '#475569',
];

const inputCls =
  'w-full h-10 px-3.5 rounded-[10px] border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900';
const labelCls = 'text-[10.5px] font-bold uppercase tracking-wider text-slate-600';

const AlloyDialog = ({ open, onClose, onSave, editAlloy }: Props) => {
  const [form, setForm] = useState<AlloyMasterFormData>(getEmptyAlloyForm());
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSelectedTemplate('');
    if (editAlloy) {
      setForm({
        alloyCode: editAlloy.alloyCode,
        alloyName: editAlloy.alloyName,
        alloyCategory: editAlloy.alloyCategory,
        hsnSacCode: editAlloy.hsnSacCode ?? '',
        description: editAlloy.description ?? '',
        defaultSellingMarginPercentage: editAlloy.defaultSellingMarginPercentage ?? 6,
        displayColors: editAlloy.displayColors ?? {
          primaryColor: editAlloy.displayColor ?? '#0B0F17',
          secondaryColor: editAlloy.secondaryColor ?? '#E2E8F0',
        },
        chemicalComposition: editAlloy.chemicalComposition?.length
          ? editAlloy.chemicalComposition
          : DEFAULT_ELEMENTS.map((e) => ({ ...e })),
        keyProperties: editAlloy.keyProperties ?? '',
        bisCompliant: editAlloy.bisCompliant ?? true,
        isoCompliant: editAlloy.isoCompliant ?? false,
        status: editAlloy.status,
      });
    } else {
      setForm(getEmptyAlloyForm());
    }
  }, [open, editAlloy]);

  const handleLoadTemplate = (code: string) => {
    setSelectedTemplate(code);
    if (!code) return;
    const tpl = ALLOY_TEMPLATES.find((t) => t.alloyCode === code);
    if (!tpl) return;
    setForm((prev) => ({
      ...prev,
      alloyCode: tpl.alloyCode,
      alloyName: tpl.alloyName,
      alloyCategory: tpl.alloyCategory,
      displayColors: { ...tpl.displayColors },
      chemicalComposition: tpl.chemicalComposition.map((e) => ({ ...e })),
      keyProperties: tpl.keyProperties,
      bisCompliant: tpl.bisCompliant,
      isoCompliant: tpl.isoCompliant,
    }));
  };

  const handleCompChange = (idx: number, field: keyof ChemicalElement, value: any) => {
    setForm((prev) => {
      const comp = [...prev.chemicalComposition];
      comp[idx] = { ...comp[idx], [field]: value };
      return { ...prev, chemicalComposition: comp };
    });
  };

  const handleAddElement = () => {
    setForm((prev) => ({
      ...prev,
      chemicalComposition: [...prev.chemicalComposition, { element: '', min: 0, max: 0, unit: '%' }],
    }));
  };

  const handleRemoveElement = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      chemicalComposition: prev.chemicalComposition.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.alloyCode.trim()) return setError('Alloy Code is required.');
    if (!form.alloyName.trim()) return setError('Alloy Name is required.');
    if (form.defaultSellingMarginPercentage < 0 || form.defaultSellingMarginPercentage > 100) {
      return setError('Default Selling Margin must be between 0 and 100.');
    }

    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to save alloy.');
    } finally {
      setSaving(false);
    }
  };

  const isEdit = !!editAlloy;

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      maxWidth="md"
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
            {isEdit ? `Edit Alloy — ${editAlloy.alloyCode}` : 'Add New Alloy Grade'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure alloy grade details, target chemical composition, and compliance standards.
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
            {/* ── Section 1 — Alloy Information ── */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100">
                <h3 className="text-[14px] font-bold text-[#0F3D5E]">
                  Section 1 — Alloy Information
                </h3>
                {!isEdit && (
                  <select
                    value={selectedTemplate}
                    onChange={(e) => handleLoadTemplate(e.target.value)}
                    className="h-8 px-2.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none"
                  >
                    <option value="">Load Standard Template...</option>
                    {ALLOY_TEMPLATES.map((t) => (
                      <option key={t.alloyCode} value={t.alloyCode}>
                        {t.alloyCode} — {t.alloyName}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>
                    Alloy Code <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ADC12, LM6"
                    value={form.alloyCode}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, alloyCode: e.target.value.toUpperCase() }))
                    }
                    className={`${inputCls} font-mono uppercase`}
                  />
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className={labelCls}>
                    Alloy Name <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Aluminium Die Casting Alloy 12"
                    value={form.alloyName}
                    onChange={(e) => setForm((p) => ({ ...p, alloyName: e.target.value }))}
                    className={inputCls}
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>HSN / SAC No.</span>
                  <input
                    type="text"
                    placeholder="e.g. 76012010"
                    value={form.hsnSacCode}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, hsnSacCode: e.target.value.toUpperCase() }))
                    }
                    className={`${inputCls} font-mono`}
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>
                    Category <span className="text-rose-500">*</span>
                  </span>
                  <select
                    value={form.alloyCategory}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, alloyCategory: e.target.value as AlloyCategory }))
                    }
                    className={inputCls}
                  >
                    {ALLOY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Default Selling Margin (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={form.defaultSellingMarginPercentage}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        defaultSellingMarginPercentage: parseFloat(e.target.value) || 0,
                      }))
                    }
                    className={inputCls}
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Status</span>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status: e.target.value as AlloyStatus }))
                    }
                    className={inputCls}
                  >
                    {ALLOY_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-3">
                  <span className={labelCls}>Key Properties / Applications</span>
                  <input
                    type="text"
                    placeholder="e.g. High fluidity, pressure die casting, automotive housings"
                    value={form.keyProperties}
                    onChange={(e) => setForm((p) => ({ ...p, keyProperties: e.target.value }))}
                    className={inputCls}
                  />
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-3">
                  <span className={labelCls}>Description</span>
                  <input
                    type="text"
                    placeholder="Brief metallurgical summary..."
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    className={inputCls}
                  />
                </label>
              </div>
            </section>

            {/* ── Section 2 — Chemical Composition ── */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
                <h3 className="text-[14px] font-bold text-[#0F3D5E]">
                  Section 2 — Target Chemical Composition (%)
                </h3>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<Plus size={14} />}
                  onClick={handleAddElement}
                  sx={{ height: 32, px: 1.5, fontSize: '0.75rem' }}
                >
                  Add Element
                </Button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-3 py-2.5 text-left text-[11px] font-bold uppercase text-slate-600 border-b border-slate-200">
                        Element
                      </th>
                      <th className="px-3 py-2.5 text-left text-[11px] font-bold uppercase text-slate-600 border-b border-slate-200">
                        Min %
                      </th>
                      <th className="px-3 py-2.5 text-left text-[11px] font-bold uppercase text-slate-600 border-b border-slate-200">
                        Max %
                      </th>
                      <th className="px-3 py-2.5 text-right text-[11px] font-bold uppercase text-slate-600 border-b border-slate-200 w-16">
                        Remove
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {form.chemicalComposition.map((el, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            placeholder="Si"
                            value={el.element}
                            onChange={(e) => handleCompChange(idx, 'element', e.target.value)}
                            className="w-24 h-8 px-2.5 text-xs font-semibold rounded-lg border border-slate-200 focus:outline-none focus:border-slate-900"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={el.min}
                            onChange={(e) =>
                              handleCompChange(idx, 'min', parseFloat(e.target.value) || 0)
                            }
                            className="w-28 h-8 px-2.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-slate-900"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={el.max}
                            onChange={(e) =>
                              handleCompChange(idx, 'max', parseFloat(e.target.value) || 0)
                            }
                            className="w-28 h-8 px-2.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-slate-900"
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <IconButton
                            size="small"
                            disabled={form.chemicalComposition.length <= 1}
                            onClick={() => handleRemoveElement(idx)}
                            sx={{ color: '#DC2626' }}
                          >
                            <Trash2 size={14} />
                          </IconButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* ── Section 3 — Compliance & Display Tag Color ── */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-[14px] font-bold text-[#0F3D5E] pb-3 mb-4 border-b border-slate-100">
                Section 3 — Standards &amp; Tag Color
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/50">
                    <span className="text-xs font-semibold text-slate-800">BIS Compliant</span>
                    <Switch
                      size="small"
                      checked={form.bisCompliant}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, bisCompliant: e.target.checked }))
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/50">
                    <span className="text-xs font-semibold text-slate-800">ISO Compliant</span>
                    <Switch
                      size="small"
                      checked={form.isoCompliant}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, isoCompliant: e.target.checked }))
                      }
                    />
                  </div>
                </div>

                <div>
                  <span className={labelCls}>Alloy Tag Color</span>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {PRESET_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            displayColors: { ...p.displayColors, primaryColor: c },
                          }))
                        }
                        className={`w-7 h-7 rounded-lg cursor-pointer transition-transform ${
                          form.displayColors.primaryColor === c
                            ? 'ring-2 ring-offset-2 ring-slate-900 scale-105'
                            : 'border border-black/10'
                        }`}
                        style={{ backgroundColor: c }}
                        aria-label={`Select color ${c}`}
                      />
                    ))}
                  </div>
                </div>
              </div>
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
              'Update Alloy'
            ) : (
              'Save Alloy'
            )}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};

export default AlloyDialog;
