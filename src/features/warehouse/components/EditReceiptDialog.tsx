import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  Button,
  IconButton,
  CircularProgress,
} from '@mui/material';
import { X, Plus, Trash2 } from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import type { MaterialReceipt, ReceiptMaterial } from '../types/warehouse.types';
import { updateMaterialReceipt, addMaterialReceipt } from '../services/warehouse.service';
import { useMaterials } from '../../../context/MaterialContext';
import { useAuth } from '../../../context/AuthContext';
import { fetchVendors } from '../../vendorMaster/services/vendorMaster.service';
import type { VendorMaster } from '../../vendorMaster/types/vendorMaster.types';

interface EditReceiptDialogProps {
  open: boolean;
  onClose: () => void;
  receipt: MaterialReceipt | null;
  onSave: (message?: string) => void;
}

interface ReceiptRowDraft {
  materialId: string;
  materialCode: string;
  materialName: string;
  receivedWeightKg: string;
  returnedWeightKg: string;
  netIntakeWeightKg: number;
  costPerKg: string;
  efficiencyPercentage: string;
  remarks: string;
}

const emptyRow = (): ReceiptRowDraft => ({
  materialId: '',
  materialCode: '',
  materialName: '',
  receivedWeightKg: '',
  returnedWeightKg: '0',
  netIntakeWeightKg: 0,
  costPerKg: '',
  efficiencyPercentage: '',
  remarks: '',
});

const inputCls =
  'w-full h-10 px-3 rounded-[10px] border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 disabled:bg-slate-50 disabled:text-slate-500';
const labelCls = 'text-[10.5px] font-bold uppercase tracking-wider text-slate-600';

const EditReceiptDialog = ({ open, onClose, receipt, onSave }: EditReceiptDialogProps) => {
  const { materials } = useMaterials();
  const { profile } = useAuth();
  const [vendorName, setVendorName] = useState('');
  const [dateReceived, setDateReceived] = useState(() => new Date().toISOString().split('T')[0]);
  const [rows, setRows] = useState<ReceiptRowDraft[]>([emptyRow()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [vendors, setVendors] = useState<VendorMaster[]>([]);

  const isAddMode = !receipt;

  useEffect(() => {
    const loadVendors = async () => {
      try {
        const vList = await fetchVendors();
        const filtered = vList.filter(
          (v) =>
            (v.vendorCategory === 'Supplier' || v.vendorCategory === 'Both') &&
            v.status === 'Active'
        );
        setVendors(filtered);
      } catch (err) {
        console.error('Failed to load vendors:', err);
      }
    };

    if (open) {
      void loadVendors();
      if (receipt) {
        setVendorName(receipt.vendorName || '');
        const dStr =
          receipt.dateReceived instanceof Timestamp
            ? receipt.dateReceived.toDate().toISOString().split('T')[0]
            : new Date().toISOString().split('T')[0];
        setDateReceived(dStr);
        const mapped: ReceiptRowDraft[] = (receipt.materials || []).map((m) => ({
          materialId: m.materialId || '',
          materialCode: m.materialCode || '',
          materialName: m.materialName || '',
          receivedWeightKg: m.receivedWeightKg !== undefined ? String(m.receivedWeightKg) : '',
          returnedWeightKg: m.returnedWeightKg !== undefined ? String(m.returnedWeightKg) : '0',
          netIntakeWeightKg: Number(m.netIntakeWeightKg) || 0,
          costPerKg: m.costPerKg !== undefined ? String(m.costPerKg) : '',
          efficiencyPercentage:
            m.efficiencyPercentage !== undefined ? String(m.efficiencyPercentage) : '',
          remarks: m.remarks || '',
        }));
        setRows(mapped.length > 0 ? mapped : [emptyRow()]);
      } else {
        setVendorName('');
        setDateReceived(new Date().toISOString().split('T')[0]);
        setRows([emptyRow()]);
      }
      setError('');
    }
  }, [receipt, open]);

  const updateRow = (index: number, patch: Partial<ReceiptRowDraft>) => {
    setRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const next = { ...row, ...patch };
        const rec = parseFloat(next.receivedWeightKg);
        const ret = parseFloat(next.returnedWeightKg);
        const safeRec = Number.isFinite(rec) ? rec : 0;
        const safeRet = Number.isFinite(ret) ? ret : 0;
        next.netIntakeWeightKg = Math.max(0, Number((safeRec - safeRet).toFixed(2)));
        return next;
      })
    );
  };

  const addMaterialRow = () => {
    setRows((prev) => [...prev, emptyRow()]);
  };

  const removeMaterialRow = (index: number) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!vendorName.trim()) {
      setError('Vendor Name is required.');
      return;
    }
    if (!dateReceived.trim()) {
      setError('Date Received is required.');
      return;
    }
    if (rows.length === 0) {
      setError('Please add at least one material row.');
      return;
    }

    const parsedMaterials: ReceiptMaterial[] = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const rowNum = i + 1;
      if (!r.materialCode.trim()) {
        setError(`Row ${rowNum}: Material is required.`);
        return;
      }
      if (r.receivedWeightKg.trim() === '' || Number(r.receivedWeightKg) <= 0) {
        setError(`Row ${rowNum} (${r.materialCode}): Received (Kg) must be greater than 0.`);
        return;
      }
      if (r.returnedWeightKg.trim() === '' || Number(r.returnedWeightKg) < 0) {
        setError(`Row ${rowNum} (${r.materialCode}): Returned (Kg) is required (0 or more).`);
        return;
      }
      const rec = Number(r.receivedWeightKg);
      const ret = Number(r.returnedWeightKg);
      if (ret > rec) {
        setError(`Row ${rowNum} (${r.materialCode}): Returned (Kg) cannot exceed Received (Kg).`);
        return;
      }
      if (r.costPerKg.trim() === '' || Number(r.costPerKg) <= 0) {
        setError(`Row ${rowNum} (${r.materialCode}): Cost per Kg (₹) must be greater than 0.`);
        return;
      }
      if (
        r.efficiencyPercentage.trim() === '' ||
        Number(r.efficiencyPercentage) <= 0 ||
        Number(r.efficiencyPercentage) > 100
      ) {
        setError(
          `Row ${rowNum} (${r.materialCode}): Efficiency (%) must be between 1 and 100.`
        );
        return;
      }
      if (!r.remarks.trim()) {
        setError(`Row ${rowNum} (${r.materialCode}): Remarks is required.`);
        return;
      }

      parsedMaterials.push({
        materialId: r.materialId,
        materialCode: r.materialCode.trim(),
        materialName: r.materialName.trim(),
        receivedWeightKg: rec,
        returnedWeightKg: ret,
        netIntakeWeightKg: Math.max(0, Number((rec - ret).toFixed(2))),
        costPerKg: Number(r.costPerKg),
        efficiencyPercentage: Number(r.efficiencyPercentage),
        remarks: r.remarks.trim(),
      });
    }

    setSaving(true);
    try {
      const totalReceivedWeightKg = parsedMaterials.reduce(
        (s, m) => s + m.receivedWeightKg,
        0
      );
      const totalReturnedWeightKg = parsedMaterials.reduce(
        (s, m) => s + m.returnedWeightKg,
        0
      );
      const totalNetIntakeWeightKg = parsedMaterials.reduce(
        (s, m) => s + m.netIntakeWeightKg,
        0
      );
      const parsedDate = Timestamp.fromDate(new Date(`${dateReceived}T09:00:00`));

      if (isAddMode) {
        await addMaterialReceipt({
          vendorName: vendorName.trim(),
          dateReceived: parsedDate,
          materials: parsedMaterials,
          totalReceivedWeightKg,
          totalReturnedWeightKg,
          totalNetIntakeWeightKg,
          createdBy: profile?.name || 'Admin User',
        });
        onSave('Inward receipt saved and Warehouse stock updated.');
      } else {
        await updateMaterialReceipt(receipt.id, {
          vendorName: vendorName.trim(),
          dateReceived: parsedDate,
          materials: parsedMaterials,
          totalReceivedWeightKg,
          totalReturnedWeightKg,
          totalNetIntakeWeightKg,
        });
        onSave(`Inward receipt ${receipt.receiptNumber} updated successfully.`);
      }
      onClose();
    } catch (err) {
      console.error(err);
      setError('Failed to save inward receipt.');
    } finally {
      setSaving(false);
    }
  };

  const totalNet = rows.reduce((s, r) => s + (r.netIntakeWeightKg || 0), 0);

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      maxWidth="md"
      fullWidth
      disableRestoreFocus
      slotProps={{
        paper: {
          sx: {
            borderRadius: '18px',
            bgcolor: '#F8FAFC',
            maxHeight: '94vh',
            overflow: 'hidden',
          },
        },
      }}
    >
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-3 flex-shrink-0">
        <div>
          <h2 className="text-[17px] font-bold text-[#0F3D5E]">
            {isAddMode
              ? 'Enter Inward Receipt'
              : `Edit Inward Receipt — ${receipt?.receiptNumber}`}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            All fields marked with * are required. Net intake automatically updates Warehouse stock.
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
            borderRadius: '10px',
            '&:hover': { bgcolor: '#F8FAFC', color: '#0F172A' },
          }}
        >
          <X size={16} />
        </IconButton>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        <DialogContent sx={{ p: 3, overflowY: 'auto' }}>
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-semibold">
              {error}
            </div>
          )}

          <div className="space-y-5">
            {/* Section 1: Receipt Details */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-[13px] font-bold uppercase tracking-wider text-slate-800 pb-2.5 mb-4 border-b border-slate-100">
                Receipt Details
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>
                    Vendor Name <span className="text-rose-500">*</span>
                  </span>
                  <select
                    required
                    value={vendorName}
                    onChange={(e) => setVendorName(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Select Supplier Vendor</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.vendorName}>
                        {v.vendorName}
                      </option>
                    ))}
                    {vendorName && !vendors.some((v) => v.vendorName === vendorName) && (
                      <option value={vendorName}>{vendorName}</option>
                    )}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>
                    Date Received <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="date"
                    required
                    value={dateReceived}
                    onChange={(e) => setDateReceived(e.target.value)}
                    className={inputCls}
                  />
                </label>
              </div>
            </section>

            {/* Section 2: Received Materials */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between pb-2.5 mb-4 border-b border-slate-100">
                <h3 className="text-[13px] font-bold uppercase tracking-wider text-slate-800">
                  Received Materials ({rows.length})
                </h3>
                <button
                  type="button"
                  onClick={addMaterialRow}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Plus size={14} />
                  Add Material
                </button>
              </div>

              <div className="space-y-4">
                {rows.map((mat, index) => (
                  <div
                    key={index}
                    className="p-4 border border-slate-200 rounded-xl bg-slate-50/50 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Material Item #{index + 1}
                      </span>
                      {rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeMaterialRow(index)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 size={13} />
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      <label className="flex flex-col gap-1.5">
                        <span className={labelCls}>
                          Material <span className="text-rose-500">*</span>
                        </span>
                        <select
                          required
                          value={mat.materialCode}
                          onChange={(e) => {
                            const m = materials.find((x) => x.materialCode === e.target.value);
                            updateRow(index, {
                              materialCode: e.target.value,
                              materialId: m ? m.id : '',
                              materialName: m ? m.materialName : '',
                              efficiencyPercentage:
                                m && !mat.efficiencyPercentage
                                  ? String(m.efficiencyPercentage ?? 90)
                                  : mat.efficiencyPercentage,
                            });
                          }}
                          className={inputCls}
                        >
                          <option value="">Select Material</option>
                          {materials.map((m) => (
                            <option key={m.id} value={m.materialCode}>
                              {m.materialName} ({m.materialCode})
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1.5">
                        <span className={labelCls}>
                          Received (Kg) <span className="text-rose-500">*</span>
                        </span>
                        <input
                          type="number"
                          required
                          min="0.01"
                          step="0.01"
                          placeholder="0.00"
                          value={mat.receivedWeightKg}
                          onChange={(e) =>
                            updateRow(index, { receivedWeightKg: e.target.value })
                          }
                          className={`${inputCls} text-right font-mono`}
                        />
                      </label>

                      <label className="flex flex-col gap-1.5">
                        <span className={labelCls}>
                          Returned (Kg) <span className="text-rose-500">*</span>
                        </span>
                        <input
                          type="number"
                          required
                          min="0"
                          step="0.01"
                          placeholder="0"
                          value={mat.returnedWeightKg}
                          onChange={(e) =>
                            updateRow(index, { returnedWeightKg: e.target.value })
                          }
                          className={`${inputCls} text-right font-mono`}
                        />
                      </label>

                      <label className="flex flex-col gap-1.5">
                        <span className={labelCls}>Net Intake (Kg)</span>
                        <input
                          type="number"
                          readOnly
                          disabled
                          value={mat.netIntakeWeightKg}
                          className={`${inputCls} text-right font-mono font-bold text-emerald-700`}
                        />
                      </label>

                      <label className="flex flex-col gap-1.5">
                        <span className={labelCls}>
                          Cost / Kg (₹) <span className="text-rose-500">*</span>
                        </span>
                        <input
                          type="number"
                          required
                          min="0.01"
                          step="0.01"
                          placeholder="0.00"
                          value={mat.costPerKg}
                          onChange={(e) => updateRow(index, { costPerKg: e.target.value })}
                          className={`${inputCls} text-right font-mono`}
                        />
                      </label>

                      <label className="flex flex-col gap-1.5">
                        <span className={labelCls}>
                          Efficiency (%) <span className="text-rose-500">*</span>
                        </span>
                        <input
                          type="number"
                          required
                          min="1"
                          max="100"
                          step="0.1"
                          placeholder="90"
                          value={mat.efficiencyPercentage}
                          onChange={(e) =>
                            updateRow(index, { efficiencyPercentage: e.target.value })
                          }
                          className={`${inputCls} text-right font-mono`}
                        />
                      </label>
                    </div>

                    <label className="flex flex-col gap-1.5">
                      <span className={labelCls}>
                        Remarks <span className="text-rose-500">*</span>
                      </span>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Verified weighbridge slip #104, moisture check OK"
                        value={mat.remarks}
                        onChange={(e) => updateRow(index, { remarks: e.target.value })}
                        className={inputCls}
                      />
                    </label>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </DialogContent>

        {/* Footer */}
        <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex items-center justify-between gap-3 flex-shrink-0">
          <div className="text-xs text-slate-600">
            Total Net Intake:{' '}
            <strong className="text-slate-900 font-mono">
              {totalNet.toLocaleString('en-IN', {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}{' '}
              Kg
            </strong>
          </div>

          <div className="flex items-center gap-2.5">
            <Button variant="outlined" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={saving}
              sx={{ backgroundColor: '#0B0F17', '&:hover': { backgroundColor: '#1E293B' } }}
            >
              {saving ? (
                <CircularProgress size={16} color="inherit" />
              ) : isAddMode ? (
                'Save Inward Receipt'
              ) : (
                'Save Changes'
              )}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
};

export default EditReceiptDialog;
