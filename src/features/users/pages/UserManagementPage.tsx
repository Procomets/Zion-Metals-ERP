import { useState, useEffect, useMemo } from 'react';
import {
  Button,
  IconButton,
  Tooltip,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Skeleton,
  TextField,
  Alert,
  Popover,
} from '@mui/material';
import {
  Plus,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Maximize2,
  Minimize2,
  Mail,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  ChevronDown,
  SlidersHorizontal,
  Key,
  Eye,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import {
  fetchUsers,
  addUser,
  updateUserProfile,
  updateUserPassword,
  deleteUser,
  sendResetEmail,
} from '../services/userManagement.service';
import type { UserEntry, UserFormData } from '../types/userManagement.types';
import {
  ERP_MODULES,
  TOTAL_ERP_MODULES,
  countAccessibleModules,
} from '../../../config/modulePermissions';
import { UserPermissionsModal } from '../components/UserPermissionsModal';
import { useAuth } from '../../../context/AuthContext';

type SearchColumn = 'all' | 'name' | 'email' | 'role';

const getDesignationBadgeClass = (role: string | undefined) => {
  const lower = (role || '').toLowerCase();
  if (lower === 'admin') {
    return 'bg-[#0B0F17] text-white';
  }
  if (lower.includes('supervisor') || lower.includes('manager') || lower.includes('quality')) {
    return 'bg-purple-100 text-purple-700';
  }
  return 'bg-slate-100 text-slate-700';
};

const UserManagementPage = () => {
  const { user: currentAuthUser, canEditModule, canDeleteModule } = useAuth();
  const canEdit = canEditModule('users');
  const canDelete = canDeleteModule('users');

  const [users, setUsers] = useState<UserEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tableMaximized, setTableMaximized] = useState(false);

  // Search & inline column filters
  const [searchQuery, setSearchQuery] = useState('');
  const [searchColumn, setSearchColumn] = useState<SearchColumn>('all');
  const [showColumnFilters, setShowColumnFilters] = useState(false);
  const [colFilters, setColFilters] = useState({
    name: '',
    email: '',
    role: '',
    status: '',
  });

  // Sorting & Pagination
  const [sortKey, setSortKey] = useState<keyof UserEntry>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Visible columns toggle
  const [visibleCols, setVisibleCols] = useState({
    user: true,
    email: true,
    role: true,
    modules: true,
    password: true,
    status: true,
    actions: true,
  });

  // Module accessibility popover
  const [modulePopoverAnchor, setModulePopoverAnchor] = useState<HTMLElement | null>(null);
  const [modulePopoverUser, setModulePopoverUser] = useState<UserEntry | null>(null);

  // Modals
  const [permModalOpen, setPermModalOpen] = useState(false);
  const [permModalMode, setPermModalMode] = useState<'add' | 'edit'>('add');
  const [selectedUser, setSelectedUser] = useState<UserEntry | null>(null);

  // Password & Delete modals
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [currentPasswordOverride, setCurrentPasswordOverride] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletePasswordOverride, setDeletePasswordOverride] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchUsers();
      setUsers(data);
    } catch (err: any) {
      console.error('Failed to load users:', err);
      setError(err?.message || 'Failed to fetch users from database.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const uniqueRoles = useMemo(
    () => Array.from(new Set(users.map((u) => u.role).filter(Boolean))).sort(),
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const fName = colFilters.name.trim().toLowerCase();
    const fEmail = colFilters.email.trim().toLowerCase();
    const fRole = colFilters.role.trim().toLowerCase();
    const fStatus = colFilters.status.trim().toLowerCase();

    return users.filter((u) => {
      let queryMatch = true;
      if (q) {
        if (searchColumn === 'name') {
          queryMatch = (u.name || '').toLowerCase().includes(q);
        } else if (searchColumn === 'email') {
          queryMatch = (u.email || '').toLowerCase().includes(q);
        } else if (searchColumn === 'role') {
          queryMatch = (u.role || '').toLowerCase().includes(q);
        } else {
          queryMatch =
            (u.name || '').toLowerCase().includes(q) ||
            (u.email || '').toLowerCase().includes(q) ||
            (u.role || '').toLowerCase().includes(q);
        }
      }

      const nameMatch = !fName || (u.name || '').toLowerCase().includes(fName);
      const emailMatch = !fEmail || (u.email || '').toLowerCase().includes(fEmail);
      const roleMatch = !fRole || (u.role || '').toLowerCase().includes(fRole);
      const statusMatch = !fStatus || (u.status || '').toLowerCase().includes(fStatus);

      return queryMatch && nameMatch && emailMatch && roleMatch && statusMatch;
    });
  }, [users, searchQuery, searchColumn, colFilters]);

  const sortedUsers = useMemo(() => {
    const arr = [...filteredUsers];
    arr.sort((a, b) => {
      const av = (a[sortKey] || '').toString().toLowerCase();
      const bv = (b[sortKey] || '').toString().toLowerCase();
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return arr;
  }, [filteredUsers, sortKey, sortDir]);

  const totalPages = Math.ceil(sortedUsers.length / pageSize) || 1;
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedUsers.slice(start, start + pageSize);
  }, [sortedUsers, currentPage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, searchColumn, colFilters, pageSize]);

  const handleSort = (key: keyof UserEntry) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const handleOpenAdd = () => {
    setSelectedUser(null);
    setPermModalMode('add');
    setPermModalOpen(true);
  };

  const handleOpenEdit = (u: UserEntry) => {
    setSelectedUser(u);
    setPermModalMode('edit');
    setPermModalOpen(true);
  };

  const handleAddUserSubmit = async (form: UserFormData) => {
    await addUser(form);
    await load();
  };

  const handleEditUserSubmit = async (uid: string, form: Partial<UserFormData>) => {
    await updateUserProfile(uid, form);
    await load();
  };

  const handleOpenPassword = (u: UserEntry) => {
    setSelectedUser(u);
    setNewPassword('');
    setCurrentPasswordOverride('');
    setModalError(null);
    setPasswordDialogOpen(true);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setModalError(null);
    if (!newPassword || newPassword.length < 6) {
      return setModalError('New password must be at least 6 characters.');
    }
    if (!currentPasswordOverride) {
      return setModalError('Please enter the current password to authorize this change.');
    }

    setSubmitting(true);
    try {
      await updateUserPassword(
        selectedUser.id,
        selectedUser.email,
        selectedUser.passwordHash || '',
        newPassword,
        currentPasswordOverride
      );
      setPasswordDialogOpen(false);
      await load();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendResetLink = async () => {
    if (!selectedUser) return;
    setSubmitting(true);
    setModalError(null);
    try {
      await sendResetEmail(selectedUser.email);
      setPasswordDialogOpen(false);
    } catch (err: any) {
      setModalError(err?.message || 'Failed to send reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDelete = (u: UserEntry) => {
    setSelectedUser(u);
    setDeletePasswordOverride('');
    setModalError(null);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedUser) return;
    setSubmitting(true);
    setModalError(null);
    try {
      await deleteUser(
        selectedUser.id,
        selectedUser.email,
        selectedUser.passwordHash || '',
        deletePasswordOverride
      );
      setDeleteDialogOpen(false);
      await load();
    } catch (err: any) {
      setDeleteDialogOpen(false);
      setError(err?.message || 'Deleted from database.');
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const SortHeader = ({ label, colKey }: { label: string; colKey: keyof UserEntry }) => {
    const isActive = sortKey === colKey;
    return (
      <th
        onClick={() => handleSort(colKey)}
        className="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600 cursor-pointer hover:bg-slate-100 select-none border-b border-slate-200 border-r border-slate-100 last:border-r-0"
      >
        <div className="flex items-center justify-between gap-2">
          <span>{label}</span>
          {isActive ? (
            sortDir === 'asc' ? (
              <ArrowUp size={12} className="text-slate-900" />
            ) : (
              <ArrowDown size={12} className="text-slate-900" />
            )
          ) : (
            <ArrowUpDown size={12} className="text-slate-400" />
          )}
        </div>
      </th>
    );
  };

  const popoverModules = useMemo(() => {
    if (!modulePopoverUser) return [];
    const perms = modulePopoverUser.modulePermissions;
    if (!perms) return [];
    return ERP_MODULES.filter((m) => perms[m.key]?.view).map((m) => ({
      ...m,
      perm: perms[m.key],
    }));
  }, [modulePopoverUser]);

  return (
    <div className="max-w-full">
      {/* ── Page Header ── */}
      <div className="mb-5">
        <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">User Management</h1>
        <p className="text-[13px] text-slate-500 mt-0.5">
          Assign designations and customize granular access (View, Edit, Delete) for each ERP module
        </p>
      </div>

      {/* ── Search & Action Toolbar Card ── */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 mb-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search all fields (name, email, designation)..."
              className="w-full h-10 pl-10 pr-4 text-[13px] rounded-[10px] border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
            />
          </div>

          <select
            value={searchColumn}
            onChange={(e) => setSearchColumn(e.target.value as SearchColumn)}
            className="h-10 px-3 text-[13px] font-medium rounded-[10px] border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-slate-900"
          >
            <option value="all">All Columns</option>
            <option value="name">User Name</option>
            <option value="email">Email</option>
            <option value="role">Designation</option>
          </select>

          <div className="flex items-center gap-2.5 md:ml-auto">
            <Button
              variant={showColumnFilters ? 'contained' : 'outlined'}
              startIcon={<SlidersHorizontal size={14} />}
              onClick={() => setShowColumnFilters((p) => !p)}
              sx={{
                height: 40,
                px: 2,
                fontSize: '0.8rem',
                ...(showColumnFilters
                  ? { bgcolor: '#0B0F17', color: '#FFFFFF', '&:hover': { bgcolor: '#1E293B' } }
                  : { borderColor: '#E2E8F0', bgcolor: '#FFFFFF', color: '#0F172A' }),
              }}
            >
              Column Filters
            </Button>

            {canEdit && (
              <Button
                variant="contained"
                startIcon={<Plus size={15} />}
                onClick={handleOpenAdd}
                sx={{ height: 40, px: 2.25, fontSize: '0.8rem' }}
              >
                Add User
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Maximize Backdrop */}
      {tableMaximized && (
        <div
          onClick={() => setTableMaximized(false)}
          className="fixed inset-0 bg-black/50 z-[1290]"
        />
      )}

      {/* ── Users Table Card ── */}
      <div
        className="rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden"
        style={
          tableMaximized
            ? {
              position: 'fixed',
              top: '3vh',
              left: '3vw',
              width: '94vw',
              height: '94vh',
              zIndex: 1300,
              display: 'flex',
              flexDirection: 'column',
            }
            : undefined
        }
      >
        {tableMaximized && (
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-white flex-shrink-0">
            <div className="flex items-center gap-2.5">
              <h2 className="text-[15px] font-bold text-slate-900">
                User Management &amp; System Access Control
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                {sortedUsers.length} Users
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outlined"
                size="small"
                startIcon={<Minimize2 size={13} />}
                onClick={() => setTableMaximized(false)}
                sx={{ height: 32, px: 1.5, fontSize: '0.75rem' }}
              >
                Restore View
              </Button>
              <IconButton
                size="small"
                onClick={() => setTableMaximized(false)}
                sx={{ color: '#64748B' }}
              >
                <X size={16} />
              </IconButton>
            </div>
          </div>
        )}
        {error && (
          <div className="px-4 py-3 bg-rose-50 border-b border-rose-200 text-rose-700 text-xs font-medium">
            {error}
          </div>
        )}

        <div className="overflow-x-auto flex-1">
          <table className="min-w-full border-collapse">
            <thead className="bg-slate-50/80">
              <tr>
                {visibleCols.user && <SortHeader label="User" colKey="name" />}
                {visibleCols.email && <SortHeader label="Email" colKey="email" />}
                {visibleCols.role && <SortHeader label="Designation" colKey="role" />}
                {visibleCols.modules && (
                  <th className="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200 border-r border-slate-100">
                    Module Accessibility
                  </th>
                )}
                {visibleCols.password && (
                  <th className="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200 border-r border-slate-100">
                    Password
                  </th>
                )}
                {visibleCols.status && <SortHeader label="Status" colKey="status" />}
                {visibleCols.actions && (
                  <th className="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                    <div className="flex items-center justify-between gap-2">
                      <span>Actions</span>
                      <Tooltip title={tableMaximized ? 'Minimize' : 'Expand Table'}>
                        <IconButton
                          size="small"
                          onClick={() => setTableMaximized((p) => !p)}
                          sx={{
                            width: 26,
                            height: 26,
                            border: '1px solid #E2E8F0',
                            bgcolor: '#FFFFFF',
                            color: '#475569',
                          }}
                        >
                          {tableMaximized ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                        </IconButton>
                      </Tooltip>
                    </div>
                  </th>
                )}
              </tr>
              {showColumnFilters && (
                <tr className="bg-white border-b border-slate-200">
                  {visibleCols.user && (
                    <th className="px-3 py-2 border-r border-slate-100">
                      <input
                        type="text"
                        value={colFilters.name}
                        onChange={(e) => setColFilters((p) => ({ ...p, name: e.target.value }))}
                        placeholder="Filter name..."
                        className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                      />
                    </th>
                  )}
                  {visibleCols.email && (
                    <th className="px-3 py-2 border-r border-slate-100">
                      <input
                        type="text"
                        value={colFilters.email}
                        onChange={(e) => setColFilters((p) => ({ ...p, email: e.target.value }))}
                        placeholder="Filter email..."
                        className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                      />
                    </th>
                  )}
                  {visibleCols.role && (
                    <th className="px-3 py-2 border-r border-slate-100">
                      <input
                        type="text"
                        value={colFilters.role}
                        onChange={(e) => setColFilters((p) => ({ ...p, role: e.target.value }))}
                        placeholder="Filter designation..."
                        className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                      />
                    </th>
                  )}
                  {visibleCols.modules && <th className="px-3 py-2 border-r border-slate-100" />}
                  {visibleCols.password && <th className="px-3 py-2 border-r border-slate-100" />}
                  {visibleCols.status && (
                    <th className="px-3 py-2 border-r border-slate-100">
                      <input
                        type="text"
                        value={colFilters.status}
                        onChange={(e) => setColFilters((p) => ({ ...p, status: e.target.value }))}
                        placeholder="Filter status..."
                        className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                      />
                    </th>
                  )}
                  {visibleCols.actions && <th className="px-3 py-2" />}
                </tr>
              )}
            </thead>

            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 7 }).map((__, j) => (
                      <td key={j} className="px-4 py-3.5">
                        <Skeleton height={18} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-400">
                    No users found. Click &ldquo;+ Add User&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((row) => {
                  const initial = (row.name || 'U').trim().charAt(0).toUpperCase();
                  const isAdminRole = (row.role || '').toLowerCase() === 'admin';
                  const accessibleCount = row.modulePermissions
                    ? countAccessibleModules(row.modulePermissions)
                    : isAdminRole
                      ? TOTAL_ERP_MODULES
                      : 0;
                  const isFullAccess =
                    (isAdminRole && !row.modulePermissions) ||
                    accessibleCount === TOTAL_ERP_MODULES;

                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* USER */}
                      {visibleCols.user && (
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 text-xs font-bold inline-flex items-center justify-center flex-shrink-0">
                              {initial}
                            </span>
                            <span className="text-[13px] font-semibold text-slate-900">
                              {row.name}
                            </span>
                          </div>
                        </td>
                      )}

                      {/* EMAIL */}
                      {visibleCols.email && (
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="inline-flex items-center gap-2 text-[12.5px] text-slate-500">
                            <Mail size={13} className="text-slate-400 flex-shrink-0" />
                            <span>{row.email}</span>
                          </div>
                        </td>
                      )}

                      {/* DESIGNATION */}
                      {visibleCols.role && (
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${getDesignationBadgeClass(
                              row.role
                            )}`}
                          >
                            {row.role || 'User'}
                          </span>
                        </td>
                      )}

                      {/* MODULE ACCESSIBILITY */}
                      {visibleCols.modules && (
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {isFullAccess ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                setModulePopoverAnchor(e.currentTarget);
                                setModulePopoverUser(row);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer"
                            >
                              <ShieldCheck size={13} />
                              All Modules (Full Access)
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                setModulePopoverAnchor(e.currentTarget);
                                setModulePopoverUser(row);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11.5px] font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                            >
                              <span>
                                {accessibleCount} of {TOTAL_ERP_MODULES} Modules
                              </span>
                              <ChevronDown size={13} className="text-slate-500" />
                            </button>
                          )}
                        </td>
                      )}

                      {/* PASSWORD */}
                      {visibleCols.password && (
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-xs tracking-widest font-mono">
                              ••••••••
                            </span>
                            <Tooltip title="Update Password / Send Reset Link">
                              <IconButton
                                size="small"
                                onClick={() => handleOpenPassword(row)}
                                sx={{ color: '#94A3B8', '&:hover': { color: '#0F172A' } }}
                              >
                                <Eye size={14} />
                              </IconButton>
                            </Tooltip>
                          </div>
                        </td>
                      )}

                      {/* STATUS */}
                      {visibleCols.status && (
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {row.status === 'Active' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200">
                              <CheckCircle2 size={12} />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-600 border border-rose-200">
                              <XCircle size={12} />
                              Inactive
                            </span>
                          )}
                        </td>
                      )}

                      {/* ACTIONS */}
                      {visibleCols.actions && (
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(row)}
                                className="px-3 py-1 rounded-lg text-[11.5px] font-semibold bg-amber-50 text-amber-600 hover:bg-amber-100 transition-colors cursor-pointer"
                              >
                                Edit
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                disabled={currentAuthUser?.uid === row.id}
                                onClick={() => handleOpenDelete(row)}
                                className="px-3 py-1 rounded-lg text-[11.5px] font-semibold bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                Delete
                              </button>
                            )}
                            {!canEdit && !canDelete && (
                              <span className="text-[11px] text-slate-400">Locked</span>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!loading && sortedUsers.length > 0 && (
          <div className="bg-slate-50/70 border-t border-slate-200 px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 font-medium">
            <div className="flex items-center gap-2.5">
              <span>Show</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="bg-white border border-slate-200 rounded-md px-2 py-1 text-xs text-slate-700 focus:outline-none"
              >
                {[10, 25, 50, 100].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <span>users</span>
              <span className="text-slate-300">|</span>
              <span>
                Showing {Math.min((currentPage - 1) * pageSize + 1, sortedUsers.length)}–
                {Math.min(currentPage * pageSize, sortedUsers.length)} of {sortedUsers.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <IconButton
                size="small"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                sx={{ border: '1px solid #E2E8F0', bgcolor: '#FFFFFF', width: 28, height: 28 }}
              >
                <ChevronLeft size={14} />
              </IconButton>
              <span className="px-2 text-xs font-semibold text-slate-700">
                {currentPage} / {totalPages}
              </span>
              <IconButton
                size="small"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                sx={{ border: '1px solid #E2E8F0', bgcolor: '#FFFFFF', width: 28, height: 28 }}
              >
                <ChevronRight size={14} />
              </IconButton>
            </div>
          </div>
        )}
      </div>

      {/* ── Module Accessibility Popover ── */}
      <Popover
        open={Boolean(modulePopoverAnchor)}
        anchorEl={modulePopoverAnchor}
        onClose={() => {
          setModulePopoverAnchor(null);
          setModulePopoverUser(null);
        }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              mt: 0.75,
              width: 310,
              maxHeight: 340,
              p: 1.5,
              borderRadius: '14px',
              border: '1px solid #E5E7EB',
              boxShadow: '0 10px 28px rgba(15, 23, 42, 0.1)',
            },
          },
        }}
      >
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 pb-2 mb-2 border-b border-slate-100">
          {modulePopoverUser?.name} — Module Access
        </div>
        {modulePopoverUser &&
          (modulePopoverUser.role || '').toLowerCase() === 'admin' &&
          !modulePopoverUser.modulePermissions ? (
          <p className="text-xs text-emerald-700 font-medium py-2">
            Full Admin access enabled across all {TOTAL_ERP_MODULES} ERP modules.
          </p>
        ) : popoverModules.length === 0 ? (
          <p className="text-xs text-slate-400 py-2">
            No modules assigned yet. Click Edit to assign module permissions.
          </p>
        ) : (
          <div className="flex flex-col gap-1.5 overflow-y-auto max-h-60">
            {popoverModules.map((m) => (
              <div
                key={m.key}
                className="flex items-center justify-between text-xs py-1 px-2 rounded-lg bg-slate-50"
              >
                <span className="font-semibold text-slate-800">{m.label}</span>
                <div className="flex items-center gap-1">
                  {m.perm.view && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                      V
                    </span>
                  )}
                  {m.perm.edit && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-semibold">
                      E
                    </span>
                  )}
                  {m.perm.delete && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-semibold">
                      D
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Popover>

      {/* ── Add / Edit User & Permissions Modal ── */}
      <UserPermissionsModal
        open={permModalOpen}
        mode={permModalMode}
        initialUser={selectedUser}
        onClose={() => setPermModalOpen(false)}
        onSubmitAdd={handleAddUserSubmit}
        onSubmitEdit={handleEditUserSubmit}
      />

      {/* ── Update Password Modal ── */}
      <Dialog
        open={passwordDialogOpen}
        onClose={() => !submitting && setPasswordDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <form onSubmit={handlePasswordSubmit}>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Key size={17} />
            Update Password
          </DialogTitle>
          <DialogContent>
            <p className="text-xs text-slate-500 mb-3">
              Update credentials for <strong>{selectedUser?.email}</strong> or send a reset link.
            </p>
            {modalError && (
              <Alert severity="error" sx={{ mb: 2, fontSize: '0.8rem' }}>
                {modalError}
              </Alert>
            )}
            <div className="flex flex-col gap-3">
              <TextField
                label="Current Password"
                type="password"
                size="small"
                fullWidth
                value={currentPasswordOverride}
                onChange={(e) => setCurrentPasswordOverride(e.target.value)}
                disabled={submitting}
              />
              <TextField
                label="New Password (min 6 chars)"
                type="password"
                size="small"
                fullWidth
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={submitting}
              />
            </div>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2, justifyContent: 'space-between' }}>
            <Button
              size="small"
              onClick={handleSendResetLink}
              disabled={submitting}
              sx={{ fontSize: '0.75rem' }}
            >
              Send Reset Email
            </Button>
            <div className="flex gap-2">
              <Button onClick={() => setPasswordDialogOpen(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" variant="contained" disabled={submitting}>
                {submitting ? <CircularProgress size={16} color="inherit" /> : 'Update'}
              </Button>
            </div>
          </DialogActions>
        </form>
      </Dialog>

      {/* ── Delete Confirmation Modal ── */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => !submitting && setDeleteDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete User Account</DialogTitle>
        <DialogContent>
          <p className="text-xs text-slate-600 mb-3">
            Remove <strong>{selectedUser?.name}</strong> ({selectedUser?.email}) from Zion Metals
            ERP? Optionally enter their current password to also remove their Firebase Auth login.
          </p>
          {modalError && (
            <Alert severity="error" sx={{ mb: 2, fontSize: '0.8rem' }}>
              {modalError}
            </Alert>
          )}
          <TextField
            label="User Current Password (optional)"
            type="password"
            size="small"
            fullWidth
            value={deletePasswordOverride}
            onChange={(e) => setDeletePasswordOverride(e.target.value)}
            disabled={submitting}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDeleteDialogOpen(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleDeleteConfirm}
            disabled={submitting}
            sx={{ bgcolor: '#DC2626', '&:hover': { bgcolor: '#B91C1C' } }}
          >
            {submitting ? <CircularProgress size={16} color="inherit" /> : 'Delete User'}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
};

export default UserManagementPage;
