import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, IconButton } from '@mui/material';
import {
  X,
  Lock,
  Shield,
  Search,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  KeyRound,
  ArrowLeft,
} from 'lucide-react';
import { ERP_MODULES, MODULE_CATEGORIES } from '../config/modulePermissions';
import {
  type AccessLockSettings,
  type ModuleLockState,
  setInitialAccessLockPassword,
  verifyAccessLockPassword,
  resetAccessLockPassword,
  saveAccessLockModules,
} from '../services/settings.service';
import { useAuth } from '../context/AuthContext';

interface AccessLockModalProps {
  open: boolean;
  onClose: () => void;
  settings: AccessLockSettings;
  onSuccessToast?: (msg: string) => void;
}

type ModalStep = 'setup' | 'unlock' | 'reset' | 'controls';

export const AccessLockModal = ({
  open,
  onClose,
  settings,
  onSuccessToast,
}: AccessLockModalProps) => {
  const { user, profile } = useAuth();
  const hasPassword = Boolean(settings.passwordHash);

  const [step, setStep] = useState<ModalStep>(hasPassword ? 'unlock' : 'setup');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Setup / Reset password state
  const [recoveryInput, setRecoveryInput] = useState('');
  const [showRecovery, setShowRecovery] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryHint, setRecoveryHint] = useState('admin');

  // Controls state
  const [draftLocks, setDraftLocks] = useState<Record<string, ModuleLockState>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetSource, setResetSource] = useState<'unlock' | 'controls'>('unlock');

  useEffect(() => {
    if (!open) return;
    setStep(settings.passwordHash ? 'unlock' : 'setup');
    setPasswordInput('');
    setShowPassword(false);
    setRecoveryInput('');
    setShowRecovery(false);
    setNewPassword('');
    setConfirmPassword('');
    setRecoveryHint('admin');
    setSearchQuery('');
    setError('');
    setBusy(false);

    const nextDraft: Record<string, ModuleLockState> = {};
    ERP_MODULES.forEach((m) => {
      nextDraft[m.key] = {
        lockEdit: Boolean(settings.locks?.[m.key]?.lockEdit),
        lockDelete: Boolean(settings.locks?.[m.key]?.lockDelete),
      };
    });
    setDraftLocks(nextDraft);
  }, [open, settings.passwordHash]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSetupPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await setInitialAccessLockPassword(
        newPassword,
        recoveryHint,
        user?.uid,
        profile?.name || 'Admin'
      );
      setStep('controls');
      onSuccessToast?.('Access lock password configured.');
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save lock password.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!passwordInput.trim()) {
      setError('Please enter your lock password.');
      return;
    }
    setBusy(true);
    try {
      const ok = await verifyAccessLockPassword(passwordInput);
      if (!ok) {
        setError('Incorrect lock password. Please try again.');
        return;
      }
      setPasswordInput('');
      setStep('controls');
    } catch (err: any) {
      setError(err?.message ?? 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!recoveryInput.trim()) {
      setError('Recovery / current password is required.');
      return;
    }
    if (newPassword.length < 4) {
      setError('New password must be at least 4 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await resetAccessLockPassword(
        recoveryInput,
        newPassword,
        user?.uid,
        profile?.name || 'Admin'
      );
      setRecoveryInput('');
      setNewPassword('');
      setConfirmPassword('');
      onSuccessToast?.('Lock password updated and hashed.');
      setStep(resetSource === 'controls' ? 'controls' : 'unlock');
    } catch (err: any) {
      setError(err?.message ?? 'Failed to reset lock password.');
    } finally {
      setBusy(false);
    }
  };

  const toggleModuleField = (key: string, field: 'lockEdit' | 'lockDelete') => {
    setDraftLocks((prev) => {
      const current = prev[key] || { lockEdit: false, lockDelete: false };
      return {
        ...prev,
        [key]: { ...current, [field]: !current[field] },
      };
    });
  };

  const handleUnlockAll = () => {
    const next: Record<string, ModuleLockState> = {};
    ERP_MODULES.forEach((m) => {
      next[m.key] = { lockEdit: false, lockDelete: false };
    });
    setDraftLocks(next);
  };

  const handleLockAllEdit = () => {
    setDraftLocks((prev) => {
      const next = { ...prev };
      ERP_MODULES.forEach((m) => {
        next[m.key] = { ...(next[m.key] || { lockEdit: false, lockDelete: false }), lockEdit: true };
      });
      return next;
    });
  };

  const handleLockAllDelete = () => {
    setDraftLocks((prev) => {
      const next = { ...prev };
      ERP_MODULES.forEach((m) => {
        next[m.key] = { ...(next[m.key] || { lockEdit: false, lockDelete: false }), lockDelete: true };
      });
      return next;
    });
  };

  const handleApplyLocks = async () => {
    setBusy(true);
    setError('');
    try {
      await saveAccessLockModules(draftLocks, user?.uid, profile?.name || 'Admin');
      onSuccessToast?.('Per-module Edit & Delete lock settings applied.');
      onClose();
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save lock settings.');
    } finally {
      setBusy(false);
    }
  };

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ERP_MODULES;
    return ERP_MODULES.filter(
      (m) =>
        m.label.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const editLockedCount = useMemo(
    () => ERP_MODULES.filter((m) => draftLocks[m.key]?.lockEdit).length,
    [draftLocks]
  );
  const deleteLockedCount = useMemo(
    () => ERP_MODULES.filter((m) => draftLocks[m.key]?.lockDelete).length,
    [draftLocks]
  );

  // Setup / Unlock / Reset compact dialog sizing; Controls wider modal
  const isControls = step === 'controls';

  return (
    <Dialog
      open={open}
      onClose={() => !busy && onClose()}
      maxWidth={isControls ? 'md' : 'xs'}
      fullWidth
      disableRestoreFocus
      slotProps={{
        paper: {
          sx: {
            borderRadius: '18px',
            bgcolor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            maxHeight: '92vh',
            overflow: 'hidden',
            ...(isControls ? { maxWidth: '780px' } : { maxWidth: '460px' }),
          },
        },
      }}
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
        <h2 className="text-[17px] font-bold text-[#0F3D5E]">
          {step === 'setup' && 'Set Access Lock Password'}
          {step === 'unlock' && 'Unlock Admin Access Settings'}
          {step === 'reset' && 'Forgot / Reset Lock Password'}
          {step === 'controls' && 'Per-Module Edit & Delete Lock Controls'}
        </h2>
        <IconButton
          size="small"
          onClick={onClose}
          disabled={busy}
          aria-label="Close"
          sx={{ color: '#94A3B8', '&:hover': { color: '#0F172A', bgcolor: '#F8FAFC' } }}
        >
          <X size={18} />
        </IconButton>
      </div>

      {/* STEP 1: ONE-TIME SETUP */}
      {step === 'setup' && (
        <form onSubmit={handleSetupPassword}>
          <DialogContent sx={{ p: 3 }}>
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Lock size={14} />
                  <span>One-Time Lock Password Setup</span>
                </div>
                <p className="text-slate-500 mt-1 leading-relaxed">
                  Set a lock password once to protect Per-Module Edit &amp; Delete Lock Controls. You can change it anytime later.
                </p>
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {error}
                </div>
              )}

              <label className="block">
                <span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  New Lock Password <span className="text-rose-500">*</span>
                </span>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoFocus
                    required
                    minLength={4}
                    placeholder="Min 4 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full h-10 pl-3.5 pr-10 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Confirm Password <span className="text-rose-500">*</span>
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={4}
                  placeholder="Confirm lock password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </label>

              <label className="block">
                <span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Recovery Password (Default: admin)
                </span>
                <input
                  type="text"
                  placeholder="admin"
                  value={recoveryHint}
                  onChange={(e) => setRecoveryHint(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </label>
            </div>
          </DialogContent>
          <div className="px-6 py-3.5 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="h-9 px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-9 px-4 rounded-xl bg-[#0B0F17] text-white text-xs font-semibold hover:bg-[#1E293B] disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Saving...' : 'Set Password & Open Controls'}
            </button>
          </div>
        </form>
      )}

      {/* STEP 2: UNLOCK ADMIN ACCESS SETTINGS */}
      {step === 'unlock' && (
        <form onSubmit={handleVerifyUnlock}>
          <DialogContent sx={{ p: 3 }}>
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Lock size={14} />
                  <span>Admin Verification Required</span>
                </div>
                <p className="text-slate-500 mt-1 leading-relaxed">
                  Enter your lock password to configure Edit &amp; Delete access across all ERP modules.
                </p>
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {error}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-600">
                    Lock Password <span className="text-rose-500">*</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setRecoveryInput('');
                      setNewPassword('');
                      setConfirmPassword('');
                      setResetSource('unlock');
                      setStep('reset');
                    }}
                    className="text-[11.5px] font-semibold text-[#0F3D5E] hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoFocus
                    placeholder="Enter access lock password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full h-10 pl-3.5 pr-10 rounded-xl border border-slate-900 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            </div>
          </DialogContent>
          <div className="px-6 py-3.5 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="h-9 px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-9 px-4 rounded-xl bg-[#0B0F17] text-white text-xs font-semibold hover:bg-[#1E293B] disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Verifying...' : 'Verify & Open Controls'}
            </button>
          </div>
        </form>
      )}

      {/* STEP 3: FORGOT / RESET LOCK PASSWORD */}
      {step === 'reset' && (
        <form onSubmit={handleResetPassword}>
          <DialogContent sx={{ p: 3 }}>
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs">
                <div className="flex items-center gap-2 font-bold text-amber-900">
                  <KeyRound size={14} />
                  <span>Reset Lock Password</span>
                </div>
                <p className="text-amber-800 mt-1 leading-relaxed">
                  Enter your stored recovery / current password to verify against the hashed password in General Settings, then enter your new password.
                </p>
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {error}
                </div>
              )}

              <label className="block">
                <span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Recovery / Current Password <span className="text-rose-500">*</span>
                </span>
                <div className="relative">
                  <input
                    type={showRecovery ? 'text' : 'password'}
                    autoFocus
                    placeholder="Enter recovery or current password"
                    value={recoveryInput}
                    onChange={(e) => setRecoveryInput(e.target.value)}
                    className="w-full h-10 pl-3.5 pr-10 rounded-xl border border-slate-900 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRecovery((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showRecovery ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    New Password <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="password"
                    minLength={4}
                    placeholder="Min 4 chars"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </label>
                <label className="block">
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    Confirm New Password <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="password"
                    minLength={4}
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </label>
              </div>
            </div>
          </DialogContent>
          <div className="px-6 py-3.5 border-t border-slate-100 flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => {
                setError('');
                setStep(resetSource);
              }}
              disabled={busy}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft size={13} />
              <span>Back</span>
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-9 px-4 rounded-xl bg-[#0B0F17] text-white text-xs font-semibold hover:bg-[#1E293B] disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Updating...' : 'Update & Hash Password'}
            </button>
          </div>
        </form>
      )}

      {/* STEP 4: PER-MODULE EDIT & DELETE LOCK CONTROLS */}
      {step === 'controls' && (
        <>
          <DialogContent sx={{ p: 3, overflowY: 'auto' }}>
            <div className="space-y-4">
              {/* Info Banner */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex items-start gap-2.5 text-xs">
                <Shield size={16} className="text-[#0F3D5E] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900">First-Preference Individual Module Lock</p>
                  <p className="text-slate-500 mt-0.5 leading-relaxed">
                    Lock Edit or Delete access individually per module below. Locked actions take first preference and override all role and admin permissions for that module.
                  </p>
                </div>
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {error}
                </div>
              )}

              {/* Search & Bulk Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search module name or category..."
                    className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={handleUnlockAll}
                    className="h-9 px-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
                  >
                    Unlock All
                  </button>
                  <button
                    type="button"
                    onClick={handleLockAllEdit}
                    className="h-9 px-3 rounded-xl border border-amber-200 bg-amber-50 text-amber-700 text-xs font-semibold hover:bg-amber-100 cursor-pointer"
                  >
                    Lock All Edit
                  </button>
                  <button
                    type="button"
                    onClick={handleLockAllDelete}
                    className="h-9 px-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
                  >
                    Lock All Delete
                  </button>
                </div>
              </div>

              {/* Count Bar */}
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-0.5">
                <span>Showing {filteredModules.length} modules</span>
                <span>
                  <strong className="text-amber-700">Edit Locked: {editLockedCount}</strong>
                  {' • '}
                  <strong className="text-rose-600">Delete Locked: {deleteLockedCount}</strong>
                </span>
              </div>

              {/* Grouped Modules */}
              <div className="space-y-3">
                {MODULE_CATEGORIES.map((category) => {
                  const mods = filteredModules.filter((m) => m.category === category);
                  if (mods.length === 0) return null;

                  return (
                    <div
                      key={category}
                      className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
                    >
                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                          {category}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400">
                          {mods.length} {mods.length === 1 ? 'module' : 'modules'}
                        </span>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {mods.map((mod) => {
                          const state = draftLocks[mod.key] || {
                            lockEdit: false,
                            lockDelete: false,
                          };
                          return (
                            <div
                              key={mod.key}
                              className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50"
                            >
                              <div className="min-w-0">
                                <p className="text-[13px] font-bold text-slate-900">
                                  {mod.label}
                                </p>
                                <p className="text-[11.5px] text-slate-400 mt-0.5">
                                  {mod.description}
                                </p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => toggleModuleField(mod.key, 'lockEdit')}
                                  className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                                    state.lockEdit
                                      ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                      : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  }`}
                                >
                                  {state.lockEdit ? <Lock size={12} /> : <Pencil size={12} />}
                                  <span>{state.lockEdit ? 'Edit Locked' : 'Edit Open'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => toggleModuleField(mod.key, 'lockDelete')}
                                  className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                                    state.lockDelete
                                      ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                      : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  }`}
                                >
                                  {state.lockDelete ? <Lock size={12} /> : <Trash2 size={12} />}
                                  <span>{state.lockDelete ? 'Delete Locked' : 'Delete Open'}</span>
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
            </div>
          </DialogContent>

          <div className="px-6 py-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white">
            <button
              type="button"
              onClick={() => {
                setError('');
                setRecoveryInput('');
                setNewPassword('');
                setConfirmPassword('');
                setResetSource('controls');
                setStep('reset');
              }}
              disabled={busy}
              className="text-xs font-semibold text-[#0F3D5E] hover:underline text-left cursor-pointer"
            >
              Change / Forgot Lock Password?
            </button>
            <div className="flex items-center gap-2.5 justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="h-9 px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyLocks}
                disabled={busy}
                className="h-9 px-4 rounded-xl bg-[#0B0F17] text-white text-xs font-semibold hover:bg-[#1E293B] disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Applying...' : 'Apply Lock Settings'}
              </button>
            </div>
          </div>
        </>
      )}
    </Dialog>
  );
};
