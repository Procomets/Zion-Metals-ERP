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
  Box,
  Typography,
} from '@mui/material';
import {
  Plus,
  Search,
  ArrowUp,
  ArrowDown,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Filter,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  X,
} from 'lucide-react';
import type {
  VendorMaster,
  VendorMasterFormData,
  VendorCategory,
  VendorStatus,
} from '../types/vendorMaster.types';
import {
  subscribeVendors,
  addVendor,
  updateVendor,
  deleteVendor,
} from '../services/vendorMaster.service';
import VendorDialog from '../components/VendorDialog';
import VendorViewDialog from '../components/VendorViewDialog';
import { useAuth } from '../../../context/AuthContext';

type SearchColumn =
  | 'all'
  | 'vendorCode'
  | 'vendorName'
  | 'gstNumber'
  | 'contactNumber'
  | 'email'
  | 'state';

const getVendorTypeBadgeClass = (category: VendorCategory) => {
  if (category === 'Customer') return 'bg-purple-100 text-purple-700';
  if (category === 'Supplier') return 'bg-amber-100 text-amber-700';
  return 'bg-emerald-100 text-emerald-700';
};

const VendorMasterPage = ({ noDelete = false }: { noDelete?: boolean }) => {
  const { user, canEditModule, canDeleteModule } = useAuth();
  const canEdit = canEditModule('vendorMaster');
  const canDelete = !noDelete && canDeleteModule('vendorMaster');
  const [vendors, setVendors] = useState<VendorMaster[]>([]);
  const [loading, setLoading] = useState(true);
  const [tableMaximized, setTableMaximized] = useState(false);

  // Search, column filters & advanced filters
  const [searchQuery, setSearchQuery] = useState('');
  const [searchColumn, setSearchColumn] = useState<SearchColumn>('all');
  const [showColumnFilters, setShowColumnFilters] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [colFilters, setColFilters] = useState({
    vendorCode: '',
    vendorName: '',
    vendorCategory: '',
    primaryContact: '',
    phone: '',
    email: '',
    state: '',
  });

  const [filterCategory, setFilterCategory] = useState<VendorCategory | 'All'>('All');
  const [filterStatus, setFilterStatus] = useState<VendorStatus | 'All'>('All');
  const [filterGST, setFilterGST] = useState<'All' | 'Registered' | 'Unregistered'>('All');

  // Sorting & Pagination
  const [sortKey, setSortKey] = useState<string>('vendorCode');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Dialogs
  const [addEditOpen, setAddEditOpen] = useState(false);
  const [editVendor, setEditVendor] = useState<VendorMaster | null>(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [viewVendor, setViewVendor] = useState<VendorMaster | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<VendorMaster | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    const unsub = subscribeVendors((data) => {
      setVendors(data);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const nextVendorCode = useMemo(() => {
    const maxNum = vendors.reduce((max, v) => {
      const digits = (v.vendorCode || '').replace(/\D/g, '');
      const num = parseInt(digits, 10);
      return isNaN(num) ? max : Math.max(max, num);
    }, 0);
    return `VND-${String(maxNum + 1).padStart(6, '0')}`;
  }, [vendors]);

  const getPrimaryContactName = (v: VendorMaster): string => {
    const primary = v.contactPersons?.find((c) => c.isPrimary) || v.contactPersons?.[0];
    return (primary?.personName || v.contactPersonName || '').trim();
  };

  const getPrimaryPhone = (v: VendorMaster): string => {
    const primary = v.contactPersons?.find((c) => c.isPrimary) || v.contactPersons?.[0];
    return (v.contactNumber || primary?.contactNumber || v.officePhone || '').trim();
  };

  const getPrimaryEmail = (v: VendorMaster): string => {
    const primary = v.contactPersons?.find((c) => c.isPrimary) || v.contactPersons?.[0];
    return (v.email || primary?.email || '').trim();
  };

  const filteredVendors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return vendors.filter((v) => {
      const code = (v.vendorCode || '').toLowerCase();
      const name = (v.vendorName || '').toLowerCase();
      const gst = (v.gstNumber || '').toLowerCase();
      const contact = getPrimaryContactName(v).toLowerCase();
      const phone = getPrimaryPhone(v).toLowerCase();
      const email = getPrimaryEmail(v).toLowerCase();
      const state = (v.companyAddress?.state || '').toLowerCase();
      const type = (v.vendorCategory || '').toLowerCase();

      let queryMatch = true;
      if (q) {
        if (searchColumn === 'vendorCode') queryMatch = code.includes(q);
        else if (searchColumn === 'vendorName') queryMatch = name.includes(q);
        else if (searchColumn === 'gstNumber') queryMatch = gst.includes(q);
        else if (searchColumn === 'contactNumber') queryMatch = phone.includes(q);
        else if (searchColumn === 'email') queryMatch = email.includes(q);
        else if (searchColumn === 'state') queryMatch = state.includes(q);
        else {
          queryMatch =
            code.includes(q) ||
            name.includes(q) ||
            gst.includes(q) ||
            phone.includes(q) ||
            email.includes(q) ||
            state.includes(q) ||
            contact.includes(q);
        }
      }

      const colMatch =
        (!colFilters.vendorCode || code.includes(colFilters.vendorCode.toLowerCase())) &&
        (!colFilters.vendorName || name.includes(colFilters.vendorName.toLowerCase())) &&
        (!colFilters.vendorCategory || type.includes(colFilters.vendorCategory.toLowerCase())) &&
        (!colFilters.primaryContact || contact.includes(colFilters.primaryContact.toLowerCase())) &&
        (!colFilters.phone || phone.includes(colFilters.phone.toLowerCase())) &&
        (!colFilters.email || email.includes(colFilters.email.toLowerCase())) &&
        (!colFilters.state || state.includes(colFilters.state.toLowerCase()));

      const advCategory = filterCategory === 'All' || v.vendorCategory === filterCategory;
      const advStatus = filterStatus === 'All' || v.status === filterStatus;
      const advGst =
        filterGST === 'All' ||
        (filterGST === 'Registered' && v.gstRegistered) ||
        (filterGST === 'Unregistered' && !v.gstRegistered);

      return queryMatch && colMatch && advCategory && advStatus && advGst;
    });
  }, [vendors, searchQuery, searchColumn, colFilters, filterCategory, filterStatus, filterGST]);

  const sortedVendors = useMemo(() => {
    const arr = [...filteredVendors];
    arr.sort((a, b) => {
      const getVal = (v: VendorMaster) => {
        if (sortKey === 'state') return v.companyAddress?.state || '';
        if (sortKey === 'primaryContact') return getPrimaryContactName(v);
        if (sortKey === 'phone') return getPrimaryPhone(v);
        if (sortKey === 'email') return getPrimaryEmail(v);
        return ((v as any)[sortKey] || '').toString();
      };
      const av = getVal(a).toLowerCase();
      const bv = getVal(b).toLowerCase();
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return arr;
  }, [filteredVendors, sortKey, sortDir]);

  const totalPages = Math.ceil(sortedVendors.length / pageSize) || 1;
  const paginatedVendors = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedVendors.slice(start, start + pageSize);
  }, [sortedVendors, currentPage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, searchColumn, colFilters, filterCategory, filterStatus, filterGST, pageSize]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const displayName = user?.displayName ?? user?.email ?? 'Admin';

  const handleSave = async (form: VendorMasterFormData) => {
    if (editVendor) {
      await updateVendor(editVendor.id, form, displayName);
    } else {
      await addVendor(form, vendors, displayName);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirm) return;
    setActionLoading(true);
    try {
      await deleteVendor(deleteConfirm.id);
      setDeleteConfirm(null);
    } finally {
      setActionLoading(false);
    }
  };

  const SortHeader = ({ label, colKey }: { label: string; colKey: string }) => {
    const isActive = sortKey === colKey;
    return (
      <th
        onClick={() => handleSort(colKey)}
        className="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600 cursor-pointer hover:bg-slate-100 select-none border-b border-slate-200 border-r border-slate-100 last:border-r-0"
      >
        <div className="flex items-center justify-between gap-2">
          <span>{label}</span>
          <span className="inline-flex items-center -space-x-0.5">
            <ArrowUp
              size={11}
              className={isActive && sortDir === 'asc' ? 'text-slate-900' : 'text-slate-300'}
            />
            <ArrowDown
              size={11}
              className={isActive && sortDir === 'desc' ? 'text-slate-900' : 'text-slate-300'}
            />
          </span>
        </div>
      </th>
    );
  };

  return (
    <div className="max-w-full">
      {/* ── Page Header ── */}
      <div className="mb-5">
        <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Vendor Master</h1>
        <p className="text-[13px] text-slate-500 mt-0.5">
          Directory of raw material suppliers, alloy customers, and contractor profiles
        </p>
      </div>

      {/* ── Search & Action Toolbar Card ── */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 mb-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search all fields (Company, Code, GSTIN, Phone, Email)..."
              className="w-full h-10 pl-10 pr-4 text-[13px] rounded-[10px] border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
            />
          </div>

          <select
            value={searchColumn}
            onChange={(e) => setSearchColumn(e.target.value as SearchColumn)}
            className="h-10 px-3 text-[13px] font-medium rounded-[10px] border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-slate-900"
          >
            <option value="all">All Columns</option>
            <option value="vendorCode">Vendor Code</option>
            <option value="vendorName">Company Name</option>
            <option value="gstNumber">GSTIN</option>
            <option value="contactNumber">Phone</option>
            <option value="email">Email</option>
            <option value="state">State</option>
          </select>

          <div className="flex flex-wrap items-center gap-2.5 lg:ml-auto">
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

            <Button
              variant={showAdvanced ? 'contained' : 'outlined'}
              startIcon={<Filter size={14} />}
              onClick={() => setShowAdvanced((p) => !p)}
              sx={{
                height: 40,
                px: 2,
                fontSize: '0.8rem',
                ...(showAdvanced
                  ? { bgcolor: '#0B0F17', color: '#FFFFFF', '&:hover': { bgcolor: '#1E293B' } }
                  : { borderColor: '#E2E8F0', bgcolor: '#FFFFFF', color: '#0F172A' }),
              }}
            >
              Advanced
            </Button>

            {canEdit && (
              <Button
                variant="contained"
                startIcon={<Plus size={15} />}
                onClick={() => {
                  setEditVendor(null);
                  setAddEditOpen(true);
                }}
                sx={{ height: 40, px: 2.25, fontSize: '0.8rem' }}
              >
                Add Vendor
              </Button>
            )}
          </div>
        </div>

        {showAdvanced && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value as any)}
              className="h-9 px-3 text-xs font-medium rounded-[10px] border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none"
            >
              <option value="All">All Vendor Types</option>
              <option value="Customer">Customer</option>
              <option value="Supplier">Supplier</option>
              <option value="Both">Both</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
              className="h-9 px-3 text-xs font-medium rounded-[10px] border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Blocked">Blocked</option>
            </select>

            <select
              value={filterGST}
              onChange={(e) => setFilterGST(e.target.value as any)}
              className="h-9 px-3 text-xs font-medium rounded-[10px] border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none"
            >
              <option value="All">All GST Status</option>
              <option value="Registered">GST Registered</option>
              <option value="Unregistered">Unregistered</option>
            </select>

            {(filterCategory !== 'All' ||
              filterStatus !== 'All' ||
              filterGST !== 'All' ||
              searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setFilterCategory('All');
                  setFilterStatus('All');
                  setFilterGST('All');
                  setSearchQuery('');
                }}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        )}
      </div>

      {tableMaximized && (
        <div
          onClick={() => setTableMaximized(false)}
          className="fixed inset-0 bg-black/50 z-[1290]"
        />
      )}

      {/* ── Table Card ── */}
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
              <h2 className="text-[15px] font-bold text-slate-900">Vendor Master Directory</h2>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                {sortedVendors.length} Vendors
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

        <div className="overflow-x-auto flex-1">
          <table className="min-w-full border-collapse">
            <thead className="bg-slate-50/80">
              <tr>
                <SortHeader label="Vendor Code" colKey="vendorCode" />
                <SortHeader label="Company Name" colKey="vendorName" />
                <SortHeader label="Vendor Type" colKey="vendorCategory" />
                <SortHeader label="Primary Contact" colKey="primaryContact" />
                <SortHeader label="Phone" colKey="phone" />
                <SortHeader label="Email" colKey="email" />
                <SortHeader label="State" colKey="state" />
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
              </tr>

              {showColumnFilters && (
                <tr className="bg-white border-b border-slate-200">
                  <th className="px-3 py-2 border-r border-slate-100">
                    <input
                      type="text"
                      value={colFilters.vendorCode}
                      onChange={(e) =>
                        setColFilters((p) => ({ ...p, vendorCode: e.target.value }))
                      }
                      placeholder="Filter code..."
                      className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-3 py-2 border-r border-slate-100">
                    <input
                      type="text"
                      value={colFilters.vendorName}
                      onChange={(e) =>
                        setColFilters((p) => ({ ...p, vendorName: e.target.value }))
                      }
                      placeholder="Filter company..."
                      className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-3 py-2 border-r border-slate-100">
                    <input
                      type="text"
                      value={colFilters.vendorCategory}
                      onChange={(e) =>
                        setColFilters((p) => ({ ...p, vendorCategory: e.target.value }))
                      }
                      placeholder="Filter type..."
                      className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-3 py-2 border-r border-slate-100">
                    <input
                      type="text"
                      value={colFilters.primaryContact}
                      onChange={(e) =>
                        setColFilters((p) => ({ ...p, primaryContact: e.target.value }))
                      }
                      placeholder="Filter contact..."
                      className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-3 py-2 border-r border-slate-100">
                    <input
                      type="text"
                      value={colFilters.phone}
                      onChange={(e) => setColFilters((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="Filter phone..."
                      className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-3 py-2 border-r border-slate-100">
                    <input
                      type="text"
                      value={colFilters.email}
                      onChange={(e) => setColFilters((p) => ({ ...p, email: e.target.value }))}
                      placeholder="Filter email..."
                      className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-3 py-2 border-r border-slate-100">
                    <input
                      type="text"
                      value={colFilters.state}
                      onChange={(e) => setColFilters((p) => ({ ...p, state: e.target.value }))}
                      placeholder="Filter state..."
                      className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-3 py-2" />
                </tr>
              )}
            </thead>

            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 8 }).map((__, j) => (
                      <td key={j} className="px-4 py-3.5">
                        <Skeleton height={18} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : paginatedVendors.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-400">
                    No vendors found. Click &ldquo;+ Add Vendor&rdquo; to register one.
                  </td>
                </tr>
              ) : (
                paginatedVendors.map((v) => {
                  const primaryContact = getPrimaryContactName(v);
                  const phone = getPrimaryPhone(v);
                  const email = getPrimaryEmail(v);

                  return (
                    <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono text-[12.5px] font-bold text-[#0F3D5E]">
                        {v.vendorCode}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setViewVendor(v);
                            setViewOpen(true);
                          }}
                          className="text-[13px] font-semibold text-slate-900 hover:underline text-left cursor-pointer"
                        >
                          {v.vendorName}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ${getVendorTypeBadgeClass(
                            v.vendorCategory
                          )}`}
                        >
                          {v.vendorCategory}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-[12.5px]">
                        {primaryContact ? (
                          <span className="text-slate-700 font-medium">{primaryContact}</span>
                        ) : (
                          <span className="italic text-rose-500 font-medium">Missing Contact</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-[12.5px] text-slate-600 font-mono">
                        {phone || '-'}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-[12.5px] text-slate-600">
                        {email || '-'}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-[12.5px] text-slate-700">
                        {v.companyAddress?.state || '-'}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditVendor(v);
                                setAddEditOpen(true);
                              }}
                              className="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold bg-amber-50 text-amber-600 hover:bg-amber-100 transition-colors cursor-pointer"
                            >
                              Edit
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteConfirm(v)}
                              className="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
                            >
                              Delete
                            </button>
                          )}
                          {!canEdit && !canDelete && (
                            <span className="text-[11px] text-slate-400">Locked</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!loading && sortedVendors.length > 0 && (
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
              <span>vendors</span>
              <span className="text-slate-300">|</span>
              <span>
                Showing {Math.min((currentPage - 1) * pageSize + 1, sortedVendors.length)}–
                {Math.min(currentPage * pageSize, sortedVendors.length)} of {sortedVendors.length}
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

      {/* ── Dialogs ── */}
      <VendorDialog
        open={addEditOpen}
        onClose={() => setAddEditOpen(false)}
        onSave={handleSave}
        editVendor={editVendor}
        nextVendorCode={nextVendorCode}
      />

      <VendorViewDialog
        open={viewOpen}
        onClose={() => setViewOpen(false)}
        vendor={viewVendor}
      />

      {/* Delete Confirmation */}
      <Dialog
        open={!!deleteConfirm}
        onClose={() => !actionLoading && setDeleteConfirm(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pb: 1 }}>
          <Box sx={{ p: 1, bgcolor: '#FEF2F2', borderRadius: 1.5, display: 'flex' }}>
            <AlertTriangle size={18} color="#DC2626" />
          </Box>
          <Typography sx={{ fontWeight: 700 }}>Delete Vendor?</Typography>
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: '0.85rem', color: 'text.secondary', lineHeight: 1.6 }}>
            Permanently delete <strong style={{ color: '#0F172A' }}>{deleteConfirm?.vendorName}</strong> (
            {deleteConfirm?.vendorCode})? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setDeleteConfirm(null)} variant="outlined" disabled={actionLoading}>
            Cancel
          </Button>
          <Button
            onClick={handleDeleteConfirm}
            variant="contained"
            color="error"
            disabled={actionLoading}
            sx={{ bgcolor: '#DC2626', '&:hover': { bgcolor: '#B91C1C' } }}
          >
            {actionLoading ? <CircularProgress size={14} sx={{ color: 'white' }} /> : 'Delete Permanently'}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
};

export default VendorMasterPage;
