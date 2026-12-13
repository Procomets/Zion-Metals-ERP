import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogActions,
  Button,
  Alert,
  CircularProgress,
  IconButton,
  Checkbox,
} from '@mui/material';
import { X } from 'lucide-react';
import {
  ERP_MODULES,
  MODULE_CATEGORIES,
  DESIGNATION_OPTIONS,
  buildPresetPermissions,
  createAllAccessPermissions,
  createEmptyPermissions,
  type ModulePermissionsMap,
  type PresetKey,
} from '../../../config/modulePermissions';
import type { UserEntry, UserFormData } from '../types/userManagement.types';

interface UserPermissionsModalProps {
  open: boolean;
  mode: 'add' | 'edit';
  initialUser?: UserEntry | null;
  onClose: () => void;
  onSubmitAdd: (form: UserFormData) => Promise<void>;
  onSubmitEdit: (uid: string, form: Partial<UserFormData>) => Promise<void>;
}

const PRESET_BUTTONS: Array<{ key: PresetKey; label: string }> = [
  { key: 'all', label: 'All Access' },
  { key: 'manager', label: 'Manager' },
  { key: 'supervisor', label: 'Supervisor' },
  { key: 'accountant', label: 'Accountant' },
  { key: 'viewOnly', label: 'View Only' },
];

const getDefaultPermissionsForRole = (role: string): ModulePermissionsMap => {
  const lower = role.toLowerCase();
  if (lower === 'admin') return createAllAccessPermissions();
  if (lower.includes('accounts')) return buildPresetPermissions('accountant');
  if (lower.includes('production')) return buildPresetPermissions('manager');
  if (lower.includes('supervisor') || lower.includes('quality') || lower.includes('warehouse')) {
    return buildPresetPermissions('supervisor');
  }
  return createEmptyPermissions();
};

export const UserPermissionsModal = ({
  open,
  mode,
  initialUser,
  onClose,
  onSubmitAdd,
  onSubmitEdit,
}: UserPermissionsModalProps) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [designation, setDesignation] = useState('Shift Supervisor');
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [permissions, setPermissions] = useState<ModulePermissionsMap>(createEmptyPermissions());
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (mode === 'edit' && initialUser) {
      setName(initialUser.name || '');
      setEmail(initialUser.email || '');
      setDesignation(initialUser.role || 'Shift Supervisor');
      setStatus(initialUser.status || 'Active');
      setPassword('');
      setConfirmPassword('');
      setPermissions(
        initialUser.modulePermissions
          ? { ...createEmptyPermissions(), ...initialUser.modulePermissions }
          : getDefaultPermissionsForRole(initialUser.role || '')
      );
    } else {
      setName('');
      setEmail('');
      setDesignation('Shift Supervisor');
      setStatus('Active');
      setPassword('');
      setConfirmPassword('');
      setPermissions(buildPresetPermissions('supervisor'));
    }
  }, [open, mode, initialUser]);

  const handleDesignationChange = (nextRole: string) => {
    setDesignation(nextRole);
    if (mode === 'add') {
      setPermissions(getDefaultPermissionsForRole(nextRole));
    }
  };

  const handleTogglePerm = (moduleKey: string, field: 'view' | 'edit' | 'delete') => {
    setPermissions((prev) => {
      const current = prev[moduleKey] || { view: false, edit: false, delete: false };
      let next = { ...current, [field]: !current[field] };

      // Enabling Edit or Delete automatically enables View; disabling View clears Edit & Delete
      if ((field === 'edit' || field === 'delete') && next[field]) {
        next.view = true;
      }
      if (field === 'view' && !next.view) {
        next = { view: false, edit: false, delete: false };
      }

      return { ...prev, [moduleKey]: next };
    });
  };

  const handleToggleRowAll = (moduleKey: string) => {
    setPermissions((prev) => {
      const current = prev[moduleKey] || { view: false, edit: false, delete: false };
      const isAll = current.view && current.edit && current.delete;
      return {
        ...prev,
        [moduleKey]: { view: !isAll, edit: !isAll, delete: !isAll },
      };
    });
  };

  const handleApplyPreset = (preset: PresetKey) => {
    setPermissions(buildPresetPermissions(preset));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) return setError('Full name is required.');
    if (!designation.trim()) return setError('Designation is required.');

    if (mode === 'add') {
      if (!email.trim()) return setError('Email address is required.');
      if (!password || password.length < 6) {
        return setError('Password must be at least 6 characters.');
      }
      if (password !== confirmPassword) {
        return setError('Passwords do not match.');
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'add') {
        await onSubmitAdd({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          role: designation.trim(),
          status,
          modulePermissions: permissions,
        });
      } else if (initialUser) {
        await onSubmitEdit(initialUser.id, {
          name: name.trim(),
          role: designation.trim(),
          status,
          modulePermissions: permissions,
        });
      }
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to save user permissions.');
    } finally {
      setSubmitting(false);
    }
  };

  const designationChoices = DESIGNATION_OPTIONS.includes(designation)
    ? DESIGNATION_OPTIONS
    : [designation, ...DESIGNATION_OPTIONS];

  return (
    <Dialog
      open={open}
      onClose={() => !submitting && onClose()}
      maxWidth="md"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: '18px',
            overflow: 'hidden',
            maxHeight: '90vh',
          },
        },
      }}
    >
      {/* Modal Header */}
      <div className="flex items-start justify-between px-6 py-5 border-b border-slate-100 bg-white">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {mode === 'add' ? 'Register New User & Assign Permissions' : 'Edit User & Module Permissions'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure account credentials, designation, and granular module access.
          </p>
        </div>
        <IconButton
          size="small"
          onClick={onClose}
          disabled={submitting}
          sx={{ color: '#64748B', border: '1px solid #E2E8F0', width: 30, height: 30 }}
        >
          <X size={15} />
        </IconButton>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden flex-1">
        <DialogContent sx={{ p: 3, bgcolor: '#FFFFFF', overflowY: 'auto' }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2.5, fontSize: '0.82rem' }}>
              {error}
            </Alert>
          )}

          {/* ── 1. ACCOUNT & DESIGNATION PROFILE ── */}
          <div className="rounded-2xl border border-slate-200 p-5 mb-6 bg-white">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-4">
              1. Account &amp; Designation Profile
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Full Name <span className="text-rose-500">*</span>
                </span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={submitting}
                  className="h-10 px-3.5 rounded-[10px] border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Designation <span className="text-rose-500">*</span>
                </span>
                <select
                  value={designation}
                  onChange={(e) => handleDesignationChange(e.target.value)}
                  disabled={submitting}
                  className="h-10 px-3 rounded-[10px] border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-slate-900"
                >
                  {designationChoices.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Email Address <span className="text-rose-500">*</span>
                </span>
                <input
                  type="email"
                  required
                  placeholder="user@zionmetals.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting || mode === 'edit'}
                  className="h-10 px-3.5 rounded-[10px] border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 disabled:bg-slate-50 disabled:text-slate-500"
                />
              </label>

              {mode === 'add' ? (
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      Password <span className="text-rose-500">*</span>
                    </span>
                    <input
                      type="password"
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={submitting}
                      className="h-10 px-3.5 rounded-[10px] border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      Confirm Password <span className="text-rose-500">*</span>
                    </span>
                    <input
                      type="password"
                      required
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={submitting}
                      className="h-10 px-3.5 rounded-[10px] border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                </div>
              ) : (
                <label className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Account Status
                  </span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive')}
                    disabled={submitting}
                    className="h-10 px-3 rounded-[10px] border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-slate-900"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </label>
              )}
            </div>
          </div>

          {/* ── 2. MODULE PERMISSIONS (VIEW, EDIT, DELETE) ── */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                2. Module Permissions (View, Edit, Delete)
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Select which modules will appear in this user&apos;s sidebar and specify edit/delete rights.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                Presets:
              </span>
              {PRESET_BUTTONS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => handleApplyPreset(p.key)}
                  className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleApplyPreset('clear')}
                className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Categorized Module Boxes */}
          <div className="flex flex-col gap-4">
            {MODULE_CATEGORIES.map((category) => {
              const mods = ERP_MODULES.filter((m) => m.category === category);
              return (
                <div
                  key={category}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
                >
                  <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      {category}
                    </span>
                    <span className="text-[11px] font-medium text-slate-400">
                      {mods.length} Modules
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {mods.map((mod) => {
                      const perm = permissions[mod.key] || {
                        view: false,
                        edit: false,
                        delete: false,
                      };
                      return (
                        <div
                          key={mod.key}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/60 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[13px] font-semibold text-slate-900">
                                {mod.label}
                              </span>
                              {perm.view && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-600">
                                  Visible
                                </span>
                              )}
                            </div>
                            <p className="text-[11.5px] text-slate-400 mt-0.5">
                              {mod.description}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 flex-shrink-0">
                            {(['view', 'edit', 'delete'] as const).map((field) => (
                              <label
                                key={field}
                                className="inline-flex items-center gap-1 cursor-pointer select-none text-xs font-medium text-slate-700"
                              >
                                <Checkbox
                                  size="small"
                                  checked={perm[field]}
                                  onChange={() => handleTogglePerm(mod.key, field)}
                                  sx={{
                                    p: 0.4,
                                    color: '#CBD5E1',
                                    '&.Mui-checked': { color: '#0B0F17' },
                                  }}
                                />
                                <span className="capitalize text-[12px] text-slate-600">
                                  {field}
                                </span>
                              </label>
                            ))}

                            <button
                              type="button"
                              onClick={() => handleToggleRowAll(mod.key)}
                              className="text-[11px] font-semibold text-slate-400 hover:text-slate-900 underline ml-1 cursor-pointer"
                            >
                              All
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </DialogContent>

        <DialogActions
          sx={{
            px: 3,
            py: 2,
            borderTop: '1px solid #F1F5F9',
            bgcolor: '#FFFFFF',
            gap: 1.25,
          }}
        >
          <Button
            variant="outlined"
            onClick={onClose}
            disabled={submitting}
            sx={{ px: 2.5 }}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={submitting}
            sx={{ px: 3 }}
          >
            {submitting ? (
              <CircularProgress size={18} color="inherit" />
            ) : mode === 'add' ? (
              'Create User & Assign Access'
            ) : (
              'Save Changes'
            )}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};
