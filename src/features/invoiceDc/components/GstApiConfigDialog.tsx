import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  Button,
  IconButton,
  Alert,
  Switch,
  CircularProgress,
} from '@mui/material';
import { X, KeyRound, Save } from 'lucide-react';
import type { GstApiConfig, GstEnvironment, GstGspProvider } from '../types/invoiceDc.types';
import { DEFAULT_GST_API_CONFIG } from '../types/invoiceDc.types';

interface Props {
  open: boolean;
  onClose: () => void;
  config: GstApiConfig;
  canEdit: boolean;
  onSave: (cfg: GstApiConfig) => Promise<void>;
}

const inputCls =
  'w-full h-10 px-3.5 rounded-[10px] border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900';
const labelCls = 'text-[10.5px] font-bold uppercase tracking-wider text-slate-600';

export const GstApiConfigDialog = ({ open, onClose, config, canEdit, onSave }: Props) => {
  const [form, setForm] = useState<GstApiConfig>(DEFAULT_GST_API_CONFIG);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm({ ...DEFAULT_GST_API_CONFIG, ...config });
      setError(null);
    }
  }, [open, config]);

  const setField = <K extends keyof GstApiConfig>(k: K, v: GstApiConfig[K]) => {
    setForm((p) => ({ ...p, [k]: v }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSave({
        ...form,
        gstin: form.gstin.trim().toUpperCase(),
        apiUsername: form.apiUsername.trim(),
        clientId: form.clientId.trim(),
        eInvoiceEndpoint: form.eInvoiceEndpoint.trim(),
        ewayBillEndpoint: form.ewayBillEndpoint.trim(),
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save GST API configuration.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: { borderRadius: '16px', bgcolor: '#F8FAFC', overflow: 'hidden', maxHeight: '92vh' },
        },
      }}
    >
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-900">
            <KeyRound size={17} />
          </div>
          <div>
            <h2 className="text-[16px] font-bold text-slate-900">GST Portal &amp; GSP API Integration</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Store your GSP / Cloud Function gateway credentials for live NIC e-Invoice (IRN) &amp; e-Way Bill generation.
            </p>
          </div>
        </div>
        <IconButton
          size="small"
          onClick={onClose}
          disabled={saving}
          sx={{ border: '1px solid #E2E8F0', color: '#64748B', width: 32, height: 32 }}
        >
          <X size={16} />
        </IconButton>
      </div>

      <form onSubmit={handleSave} className="flex flex-col overflow-hidden flex-1">
        <DialogContent sx={{ p: 3, overflowY: 'auto' }}>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          <div className="rounded-xl border border-slate-200 bg-white p-4 mb-4 flex items-center justify-between">
            <div>
              <div className="text-[13px] font-bold text-slate-900">Enable Live GST API Gateway</div>
              <div className="text-xs text-slate-500">
                When disabled, you can enter IRN / EWB manually or generate provisional PDFs.
              </div>
            </div>
            <Switch
              checked={form.enabled}
              disabled={!canEdit}
              onChange={(e) => setField('enabled', e.target.checked)}
              color="default"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className={labelCls}>GSP Provider</span>
              <select
                value={form.provider}
                disabled={!canEdit}
                onChange={(e) => setField('provider', e.target.value as GstGspProvider)}
                className={inputCls}
              >
                <option value="ClearTax">ClearTax (Clear IRP)</option>
                <option value="MastersIndia">Masters India</option>
                <option value="Cygnet">Cygnet GSP</option>
                <option value="IRIS">IRIS GST</option>
                <option value="Custom">Custom Proxy / Cloud Function</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className={labelCls}>Environment</span>
              <select
                value={form.environment}
                disabled={!canEdit}
                onChange={(e) => setField('environment', e.target.value as GstEnvironment)}
                className={inputCls}
              >
                <option value="Sandbox">Sandbox (Testing)</option>
                <option value="Production">Production (Live NIC)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className={labelCls}>Taxpayer GSTIN</span>
              <input
                type="text"
                disabled={!canEdit}
                placeholder="e.g. 33AUMPN5224D1ZU (leave blank to use General Settings)"
                value={form.gstin}
                onChange={(e) => setField('gstin', e.target.value.toUpperCase())}
                className={`${inputCls} font-mono uppercase`}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className={labelCls}>NIC API Username</span>
              <input
                type="text"
                disabled={!canEdit}
                placeholder="e.g. API_ZIONMETALS"
                value={form.apiUsername}
                onChange={(e) => setField('apiUsername', e.target.value)}
                className={inputCls}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className={labelCls}>NIC API Password</span>
              <input
                type="password"
                disabled={!canEdit}
                placeholder="••••••••"
                value={form.apiPassword}
                onChange={(e) => setField('apiPassword', e.target.value)}
                className={inputCls}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className={labelCls}>GSP Client ID / API Key</span>
              <input
                type="text"
                disabled={!canEdit}
                placeholder="Paste GSP Client ID / Key"
                value={form.clientId}
                onChange={(e) => setField('clientId', e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className={labelCls}>GSP Client Secret</span>
              <input
                type="password"
                disabled={!canEdit}
                placeholder="Paste GSP Client Secret"
                value={form.clientSecret}
                onChange={(e) => setField('clientSecret', e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </label>

            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className={labelCls}>e-Invoice Generate Endpoint URL (Proxy / Cloud Function)</span>
              <input
                type="url"
                disabled={!canEdit}
                placeholder="https://us-central1-zion-metals-erp.cloudfunctions.net/generateEInvoice"
                value={form.eInvoiceEndpoint}
                onChange={(e) => setField('eInvoiceEndpoint', e.target.value)}
                className={`${inputCls} font-mono text-xs`}
              />
            </label>

            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className={labelCls}>e-Way Bill Generate Endpoint URL</span>
              <input
                type="url"
                disabled={!canEdit}
                placeholder="https://us-central1-zion-metals-erp.cloudfunctions.net/generateEWayBill"
                value={form.ewayBillEndpoint}
                onChange={(e) => setField('ewayBillEndpoint', e.target.value)}
                className={`${inputCls} font-mono text-xs`}
              />
            </label>
          </div>
        </DialogContent>

        <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex items-center justify-end gap-2.5">
          <Button
            onClick={onClose}
            variant="outlined"
            disabled={saving}
            sx={{
              textTransform: 'none',
              borderRadius: '10px',
              fontWeight: 600,
              color: '#0F172A',
              borderColor: '#CBD5E1',
            }}
          >
            Cancel
          </Button>
          {canEdit && (
            <Button
              type="submit"
              variant="contained"
              disabled={saving}
              startIcon={saving ? <CircularProgress size={14} color="inherit" /> : <Save size={15} />}
              sx={{
                textTransform: 'none',
                borderRadius: '10px',
                fontWeight: 700,
                bgcolor: '#0B0F17',
                '&:hover': { bgcolor: '#1E293B' },
              }}
            >
              {saving ? 'Saving...' : 'Save API Config'}
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
};
