import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  Button,
  Alert,
  CircularProgress,
  IconButton,
} from '@mui/material';
import { Plus, Trash2, X } from 'lucide-react';
import {
  getEmptyVendorForm,
  type ContactPerson,
  type VendorCategory,
  type VendorMaster,
  type VendorMasterFormData,
  type VendorStatus,
} from '../types/vendorMaster.types';

interface VendorDialogProps {
  open: boolean;
  onClose: () => void;
  onSave: (form: VendorMasterFormData, addAnother?: boolean) => Promise<void>;
  editVendor?: VendorMaster | null;
  nextVendorCode?: string;
}

const inputCls =
  'w-full h-10 px-3.5 rounded-[10px] border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900';
const labelCls = 'text-[10.5px] font-bold uppercase tracking-wider text-slate-600';

const VendorDialog = ({
  open,
  onClose,
  onSave,
  editVendor,
  nextVendorCode = 'VND-0000X (Auto Generated)',
}: VendorDialogProps) => {
  const [form, setForm] = useState<VendorMasterFormData>(getEmptyVendorForm());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editVendor) {
      setForm({
        vendorName: editVendor.vendorName || '',
        legalCompanyName: editVendor.legalCompanyName || '',
        vendorCategory: editVendor.vendorCategory || 'Customer',
        vendorHierarchy: editVendor.vendorHierarchy || 'Main Company',
        vendorType: editVendor.vendorType || 'Private Limited',
        businessDescription: editVendor.businessDescription || '',
        companyAddress: {
          addressLine1: editVendor.companyAddress?.addressLine1 || '',
          addressLine2: editVendor.companyAddress?.addressLine2 || '',
          city: editVendor.companyAddress?.city || '',
          district: editVendor.companyAddress?.district || '',
          state: editVendor.companyAddress?.state || 'Tamil Nadu',
          stateCode: editVendor.companyAddress?.stateCode || '33',
          country: editVendor.companyAddress?.country || 'India',
          pinCode: editVendor.companyAddress?.pinCode || '',
        },
        gstRegistered: editVendor.gstRegistered ?? true,
        gstRegistrationStatus:
          editVendor.gstRegistrationStatus ||
          (editVendor.gstRegistered ? 'Registered Regular' : 'Unregistered'),
        gstNumber: editVendor.gstNumber || '',
        panNumber: editVendor.panNumber || '',
        cinNumber: editVendor.cinNumber || '',
        udyamNumber: editVendor.udyamNumber || '',
        otherRegistration: editVendor.otherRegistration || '',
        tanNumber: editVendor.tanNumber || '',
        msmeNumber: editVendor.msmeNumber || '',
        aadhaarNumber: editVendor.aadhaarNumber || '',
        preferredPaymentMethod:
          editVendor.preferredPaymentMethod || 'Bank Transfer (NEFT/RTGS/IMPS)',
        contactPersonName: editVendor.contactPersonName || '',
        contactNumber: editVendor.contactNumber || '',
        officePhone: editVendor.officePhone || '',
        alternateContactNumber: editVendor.alternateContactNumber || '',
        email: editVendor.email || '',
        website: editVendor.website || '',
        contactPersons:
          editVendor.contactPersons && editVendor.contactPersons.length > 0
            ? editVendor.contactPersons
            : [
                {
                  id: 'contact-1',
                  isPrimary: true,
                  personName: editVendor.contactPersonName || '',
                  designation: 'Manager',
                  department: 'Purchase / Sales',
                  contactNumber: editVendor.contactNumber || '',
                  email: editVendor.email || '',
                  preferredCommunication: 'Phone Call',
                },
              ],
        internalNotes: editVendor.internalNotes || '',
        bankDetails: {
          accountHolderName: editVendor.bankDetails?.accountHolderName || '',
          bankName: editVendor.bankDetails?.bankName || '',
          accountNumber: editVendor.bankDetails?.accountNumber || '',
          ifscCode: editVendor.bankDetails?.ifscCode || '',
          branchName: editVendor.bankDetails?.branchName || '',
          upiId: editVendor.bankDetails?.upiId || '',
        },
        status: editVendor.status || 'Active',
      });
    } else {
      setForm(getEmptyVendorForm());
    }
  }, [open, editVendor]);

  const updateAddress = (field: keyof VendorMasterFormData['companyAddress'], value: string) => {
    setForm((prev) => ({
      ...prev,
      companyAddress: { ...prev.companyAddress, [field]: value },
    }));
  };

  const updateBank = (field: keyof VendorMasterFormData['bankDetails'], value: string) => {
    setForm((prev) => ({
      ...prev,
      bankDetails: { ...prev.bankDetails, [field]: value },
    }));
  };

  const updateContact = (id: string, field: keyof ContactPerson, value: any) => {
    setForm((prev) => ({
      ...prev,
      contactPersons: prev.contactPersons.map((c) =>
        c.id === id ? { ...c, [field]: value } : c
      ),
    }));
  };

  const setPrimaryContact = (id: string) => {
    setForm((prev) => ({
      ...prev,
      contactPersons: prev.contactPersons.map((c) => ({
        ...c,
        isPrimary: c.id === id,
      })),
    }));
  };

  const addContactPerson = () => {
    setForm((prev) => ({
      ...prev,
      contactPersons: [
        ...prev.contactPersons,
        {
          id: `contact-${Date.now()}`,
          isPrimary: prev.contactPersons.length === 0,
          personName: '',
          designation: '',
          department: '',
          contactNumber: '',
          email: '',
          preferredCommunication: 'Phone Call',
        },
      ],
    }));
  };

  const removeContactPerson = (id: string) => {
    setForm((prev) => {
      const remaining = prev.contactPersons.filter((c) => c.id !== id);
      if (remaining.length > 0 && !remaining.some((c) => c.isPrimary)) {
        remaining[0].isPrimary = true;
      }
      return { ...prev, contactPersons: remaining };
    });
  };

  const handleSaveClick = async (addAnother = false) => {
    setError(null);
    if (!form.vendorName.trim()) {
      setError('Company Name is required.');
      return;
    }
    if (!form.companyAddress.state.trim()) {
      setError('State is required.');
      return;
    }
    const isRegistered = form.gstRegistrationStatus.toLowerCase().includes('registered') &&
      !form.gstRegistrationStatus.toLowerCase().includes('unregistered');
    if (isRegistered && !form.gstNumber.trim()) {
      setError('GSTIN is mandatory for Registered GST status.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          ...form,
          gstRegistered: isRegistered,
        },
        addAnother
      );
      if (addAnother) {
        setForm(getEmptyVendorForm());
      } else {
        onClose();
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to save vendor record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      maxWidth="lg"
      fullWidth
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
      {/* Top Bar */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-3 flex-shrink-0">
        <div>
          <h2 className="text-[17px] font-bold text-[#0F3D5E]">
            {editVendor ? 'Edit Vendor & Client Record' : 'Add New Vendor & Client Record'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Fill out all 7 sections to create a verified, audit-logged vendor master record.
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

      {/* Scrollable 7 Sections */}
      <DialogContent sx={{ p: { xs: 2, md: 3 }, overflowY: 'auto' }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2.5 }}>
            {error}
          </Alert>
        )}

        <div className="flex flex-col gap-5 pb-4">
          {/* ── Section 1 — Company Information ── */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-[14px] font-bold text-[#0F3D5E] pb-3 mb-4 border-b border-slate-100">
              Section 1 — Company Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>
                  Company Name <span className="text-rose-500">*</span>
                </span>
                <input
                  type="text"
                  placeholder="e.g. Zion Alloys & Metals Pvt Ltd"
                  value={form.vendorName}
                  onChange={(e) => setForm((p) => ({ ...p, vendorName: e.target.value }))}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Legal Company Name (Optional)</span>
                <input
                  type="text"
                  placeholder="e.g. Zion Alloys & Metals Pvt Ltd"
                  value={form.legalCompanyName}
                  onChange={(e) => setForm((p) => ({ ...p, legalCompanyName: e.target.value }))}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Vendor Code (System Generated)</span>
                <input
                  type="text"
                  readOnly
                  value={editVendor?.vendorCode || nextVendorCode}
                  className={`${inputCls} bg-slate-50 font-mono text-slate-600`}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>
                  Vendor Type <span className="text-rose-500">*</span>
                </span>
                <select
                  value={form.vendorCategory}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, vendorCategory: e.target.value as VendorCategory }))
                  }
                  className={inputCls}
                >
                  <option value="Customer">Customer Only</option>
                  <option value="Supplier">Supplier Only</option>
                  <option value="Both">Both (Supplier &amp; Customer)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>
                  Vendor Category <span className="text-rose-500">*</span>
                </span>
                <select
                  value={form.vendorHierarchy}
                  onChange={(e) => setForm((p) => ({ ...p, vendorHierarchy: e.target.value }))}
                  className={inputCls}
                >
                  <option value="Main Company">Main Company</option>
                  <option value="Branch / Unit">Branch / Unit</option>
                  <option value="Sub-Contractor">Sub-Contractor</option>
                  <option value="Job Worker">Job Worker</option>
                  <option value="Distributor">Distributor</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Account Status</span>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, status: e.target.value as VendorStatus }))
                  }
                  className={inputCls}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Blocked">Blocked</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 md:col-span-3">
                <span className={labelCls}>Business Description / Operations Summary</span>
                <input
                  type="text"
                  placeholder="e.g. Aluminium scrap supply, alloy ingot casting, die casting"
                  value={form.businessDescription}
                  onChange={(e) => setForm((p) => ({ ...p, businessDescription: e.target.value }))}
                  className={inputCls}
                />
              </label>
            </div>
          </section>

          {/* ── Section 2 — Address Details ── */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-[14px] font-bold text-[#0F3D5E] pb-3 mb-4 border-b border-slate-100">
              Section 2 — Address Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5 md:col-span-2">
                <span className={labelCls}>Address Line 1</span>
                <input
                  type="text"
                  placeholder="Door No, Street Name, Industrial Area"
                  value={form.companyAddress.addressLine1}
                  onChange={(e) => updateAddress('addressLine1', e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Address Line 2</span>
                <input
                  type="text"
                  placeholder="Landmark, Building Name"
                  value={form.companyAddress.addressLine2}
                  onChange={(e) => updateAddress('addressLine2', e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>City</span>
                <input
                  type="text"
                  placeholder="Coimbatore"
                  value={form.companyAddress.city}
                  onChange={(e) => updateAddress('city', e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>District</span>
                <input
                  type="text"
                  placeholder="Coimbatore"
                  value={form.companyAddress.district}
                  onChange={(e) => updateAddress('district', e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>
                  State <span className="text-rose-500">*</span>
                </span>
                <input
                  type="text"
                  placeholder="Tamil Nadu"
                  value={form.companyAddress.state}
                  onChange={(e) => updateAddress('state', e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Pin Code</span>
                <input
                  type="text"
                  placeholder="641004"
                  value={form.companyAddress.pinCode}
                  onChange={(e) => updateAddress('pinCode', e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Country</span>
                <input
                  type="text"
                  placeholder="India"
                  value={form.companyAddress.country}
                  onChange={(e) => updateAddress('country', e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>GST State Code</span>
                <input
                  type="text"
                  placeholder="33"
                  value={form.companyAddress.stateCode}
                  onChange={(e) => updateAddress('stateCode', e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
          </section>

          {/* ── Section 3 — Tax and Registration Details ── */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <h3 className="text-[14px] font-bold text-[#0F3D5E]">
                Section 3 — Tax and Registration Details
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                GSTIN Mandatory for Registered
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>
                  GST Registration Status <span className="text-rose-500">*</span>
                </span>
                <select
                  value={form.gstRegistrationStatus}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, gstRegistrationStatus: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value="Registered Regular">Registered Regular</option>
                  <option value="Registered Composition">Registered Composition</option>
                  <option value="Unregistered">Unregistered</option>
                  <option value="SEZ">SEZ</option>
                  <option value="Exempt">Exempt</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>
                  GSTIN <span className="text-rose-500">*</span>
                </span>
                <input
                  type="text"
                  placeholder="33AAAAA0000A1Z5 (Mandatory)"
                  value={form.gstNumber}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, gstNumber: e.target.value.toUpperCase() }))
                  }
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>PAN</span>
                <input
                  type="text"
                  placeholder="AAAAA0000A"
                  value={form.panNumber}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, panNumber: e.target.value.toUpperCase() }))
                  }
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>CIN (Company Identification No)</span>
                <input
                  type="text"
                  placeholder="U17111TZ2010PTC015890"
                  value={form.cinNumber}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, cinNumber: e.target.value.toUpperCase() }))
                  }
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Udyam Registration Number</span>
                <input
                  type="text"
                  placeholder="UDYAM-TN-03-0000000"
                  value={form.udyamNumber}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, udyamNumber: e.target.value.toUpperCase() }))
                  }
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Other Registration / License</span>
                <input
                  type="text"
                  placeholder="Factory License / Pollution Control No"
                  value={form.otherRegistration}
                  onChange={(e) => setForm((p) => ({ ...p, otherRegistration: e.target.value }))}
                  className={inputCls}
                />
              </label>
            </div>
          </section>

          {/* ── Section 4 — Financial Details ── */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <h3 className="text-[14px] font-bold text-[#0F3D5E]">
                Section 4 — Financial Details
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                Restricted Access Fields
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Preferred Payment Method</span>
                <select
                  value={form.preferredPaymentMethod}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, preferredPaymentMethod: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value="Bank Transfer (NEFT/RTGS/IMPS)">
                    Bank Transfer (NEFT/RTGS/IMPS)
                  </option>
                  <option value="RTGS">RTGS</option>
                  <option value="Cheque">Cheque</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Bank Account Holder Name</span>
                <input
                  type="text"
                  placeholder="Account Name"
                  value={form.bankDetails.accountHolderName || ''}
                  onChange={(e) => updateBank('accountHolderName', e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Bank Name</span>
                <input
                  type="text"
                  placeholder="e.g. State Bank of India"
                  value={form.bankDetails.bankName}
                  onChange={(e) => updateBank('bankName', e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Bank Account Number</span>
                <input
                  type="text"
                  placeholder="Account Number"
                  value={form.bankDetails.accountNumber}
                  onChange={(e) => updateBank('accountNumber', e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>IFSC Code</span>
                <input
                  type="text"
                  placeholder="SBIN0001234"
                  value={form.bankDetails.ifscCode}
                  onChange={(e) => updateBank('ifscCode', e.target.value.toUpperCase())}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Branch Name</span>
                <input
                  type="text"
                  placeholder="Branch Location"
                  value={form.bankDetails.branchName}
                  onChange={(e) => updateBank('branchName', e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>UPI ID (Optional)</span>
                <input
                  type="text"
                  placeholder="vendor@upi"
                  value={form.bankDetails.upiId || ''}
                  onChange={(e) => updateBank('upiId', e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
          </section>

          {/* ── Section 5 — Official Communication Details ── */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-[14px] font-bold text-[#0F3D5E] pb-3 mb-4 border-b border-slate-100">
              Section 5 — Official Communication Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Official Email</span>
                <input
                  type="email"
                  placeholder="contact@company.com"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Office Phone / Landline</span>
                <input
                  type="text"
                  placeholder="0422-2578900"
                  value={form.officePhone}
                  onChange={(e) => setForm((p) => ({ ...p, officePhone: e.target.value }))}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Mobile Number</span>
                <input
                  type="text"
                  placeholder="9842212345"
                  value={form.contactNumber}
                  onChange={(e) => setForm((p) => ({ ...p, contactNumber: e.target.value }))}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Website</span>
                <input
                  type="text"
                  placeholder="https://company.com"
                  value={form.website}
                  onChange={(e) => setForm((p) => ({ ...p, website: e.target.value }))}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelCls}>Alternate Contact Number</span>
                <input
                  type="text"
                  placeholder="Emergency / Alternate Phone"
                  value={form.alternateContactNumber}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, alternateContactNumber: e.target.value }))
                  }
                  className={inputCls}
                />
              </label>
            </div>
          </section>

          {/* ── Section 6 — Contact Persons ── */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
              <h3 className="text-[14px] font-bold text-[#0F3D5E]">
                Section 6 — Contact Persons
              </h3>
              <Button
                variant="outlined"
                size="small"
                startIcon={<Plus size={14} />}
                onClick={addContactPerson}
                sx={{ height: 34, px: 1.75, fontSize: '0.78rem' }}
              >
                Add Contact Person
              </Button>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Specify executive key contacts. Exactly one active contact can be designated as the Primary Contact.
            </p>

            <div className="flex flex-col gap-4">
              {form.contactPersons.map((cp, index) => (
                <div
                  key={cp.id}
                  className={`rounded-xl border p-4 ${
                    cp.isPrimary ? 'border-sky-300 bg-sky-50/20' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                        Contact #{index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPrimaryContact(cp.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                          cp.isPrimary
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-500'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            cp.isPrimary ? 'bg-emerald-400' : 'bg-slate-300'
                          }`}
                        />
                        Primary Contact
                      </button>
                    </div>

                    {form.contactPersons.length > 1 && (
                      <IconButton
                        size="small"
                        onClick={() => removeContactPerson(cp.id)}
                        sx={{ color: '#DC2626' }}
                      >
                        <Trash2 size={14} />
                      </IconButton>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <label className="flex flex-col gap-1.5">
                      <span className={labelCls}>
                        Person Name <span className="text-rose-500">*</span>
                      </span>
                      <input
                        type="text"
                        placeholder="Full Person Name"
                        value={cp.personName}
                        onChange={(e) => updateContact(cp.id, 'personName', e.target.value)}
                        className={inputCls}
                      />
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className={labelCls}>Designation</span>
                      <input
                        type="text"
                        placeholder="Manager"
                        value={cp.designation}
                        onChange={(e) => updateContact(cp.id, 'designation', e.target.value)}
                        className={inputCls}
                      />
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className={labelCls}>Department</span>
                      <input
                        type="text"
                        placeholder="Purchase / Sales"
                        value={cp.department}
                        onChange={(e) => updateContact(cp.id, 'department', e.target.value)}
                        className={inputCls}
                      />
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className={labelCls}>
                        Contact Number <span className="text-rose-500">*</span>
                      </span>
                      <input
                        type="text"
                        placeholder="10-digit Mobile Number"
                        value={cp.contactNumber}
                        onChange={(e) => updateContact(cp.id, 'contactNumber', e.target.value)}
                        className={inputCls}
                      />
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className={labelCls}>Email Address</span>
                      <input
                        type="email"
                        placeholder="person@company.com"
                        value={cp.email}
                        onChange={(e) => updateContact(cp.id, 'email', e.target.value)}
                        className={inputCls}
                      />
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className={labelCls}>Preferred Communication</span>
                      <select
                        value={cp.preferredCommunication}
                        onChange={(e) =>
                          updateContact(cp.id, 'preferredCommunication', e.target.value)
                        }
                        className={inputCls}
                      >
                        <option value="Phone Call">Phone Call</option>
                        <option value="Email">Email</option>
                        <option value="WhatsApp">WhatsApp</option>
                        <option value="SMS">SMS</option>
                      </select>
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ── Section 7 — Notes and Attachments ── */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-[14px] font-bold text-[#0F3D5E] pb-3 mb-4 border-b border-slate-100">
              Section 7 — Notes and Attachments
            </h3>
            <label className="flex flex-col gap-1.5">
              <span className={labelCls}>Internal Vendor Notes &amp; Remarks</span>
              <textarea
                rows={3}
                placeholder="Add internal observations, compliance notes, or special credit terms..."
                value={form.internalNotes}
                onChange={(e) => setForm((p) => ({ ...p, internalNotes: e.target.value }))}
                className="w-full p-3.5 rounded-[10px] border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
              />
            </label>
          </section>
        </div>
      </DialogContent>

      {/* Sticky Bottom Action Bar */}
      <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
        <button
          type="button"
          onClick={() => setForm(getEmptyVendorForm())}
          disabled={saving}
          className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
        >
          Reset Form
        </button>

        <div className="flex items-center gap-2.5">
          <Button variant="outlined" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          {!editVendor && (
            <Button
              variant="outlined"
              onClick={() => handleSaveClick(true)}
              disabled={saving}
              sx={{ bgcolor: '#F8FAFC' }}
            >
              Save &amp; Add Another
            </Button>
          )}
          <Button
            variant="contained"
            onClick={() => handleSaveClick(false)}
            disabled={saving}
          >
            {saving ? <CircularProgress size={16} color="inherit" /> : 'Save Vendor Master'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
};

export default VendorDialog;
