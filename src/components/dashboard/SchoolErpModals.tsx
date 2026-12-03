import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Mail,
  Megaphone,
  Plus,
  Receipt,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import {
  formatPKR,
  generateSecurePassword,
  getTodayISO,
} from '../../context/PlatformStoreContext';
import { PERMISSION_LABELS } from '../../data/dashboardMockData';
import {
  AnnouncementAudience,
  AnnouncementPriority,
  ClassSectionRecord,
  ExamResultRecord,
  ExamScheduleRecord,
  ExpenseCategory,
  ExpenseRecord,
  FeePaymentEntry,
  FeeRecord,
  FeeStructureItem,
  IncomeRecord,
  PortalAccount,
  SchoolAnnouncement,
  SchoolPermissionKey,
  StaffMemberRecord,
  StudentRecord,
  TeacherRecord,
  TimetableSlot,
  UserRole,
} from '../../types';
import { AdminModalShell, ModalSectionCard } from './SuperAdminModals';

const inputClass =
  'w-full rounded-xl border border-[#D8E0EC] bg-white px-3.5 py-2.5 text-sm text-[#12151C] placeholder:text-slate-400 transition-colors focus:border-[#0077F5] focus:outline-none focus:ring-2 focus:ring-[#0077F5]/15';
const labelClass = 'mb-1.5 block text-xs font-semibold text-[#334155]';

function resolveClassFeeAmount(feeStructures: FeeStructureItem[], className: string): number {
  if (!className) return 0;
  const exact = feeStructures.filter(
    (f) => f.className.trim().toLowerCase() === className.trim().toLowerCase()
  );
  if (exact.length > 0) {
    const monthlyTuition = exact.find((f) => f.feeType === 'Monthly Tuition');
    return monthlyTuition ? monthlyTuition.amountPKR : exact[0].amountPKR;
  }
  const universal = feeStructures.filter(
    (f) => f.className.trim().toLowerCase() === 'all classes'
  );
  if (universal.length > 0) {
    const monthlyTuition = universal.find((f) => f.feeType === 'Monthly Tuition');
    return monthlyTuition ? monthlyTuition.amountPKR : universal[0].amountPKR;
  }
  return 0;
}

function parseTimeRangeParts(range?: string): { start: string; end: string } {
  if (!range) return { start: '08:00', end: '08:45' };
  const matches = range.match(/\d{1,2}:\d{2}/g);
  if (matches && matches.length >= 2) {
    return {
      start: matches[0].padStart(5, '0'),
      end: matches[1].padStart(5, '0'),
    };
  }
  return { start: '08:00', end: '08:45' };
}

/* Reusable Passport Portrait Photo Uploader (resized to lightweight crisp data URL for cloud profile & PVC ID cards) */
const PhotoUploadField: React.FC<{
  label: string;
  nameFallback: string;
  photoUrl?: string;
  onChange: (url?: string) => void;
}> = ({ label, nameFallback, photoUrl, onChange }) => {
  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        const maxSide = 360;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          onChange(canvas.toDataURL('image/jpeg', 0.85));
        } else {
          onChange(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const initials = (nameFallback || 'ID')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-3">
      <div className="flex items-center gap-3">
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={nameFallback || 'Portrait'}
            className="h-14 w-12 shrink-0 rounded-xl border-2 border-[#0077F5]/30 object-cover object-top"
          />
        ) : (
          <div className="flex h-14 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-dashed border-[#CBD5E1] bg-white font-display text-sm font-extrabold text-[#64748B]">
            {initials || 'ID'}
          </div>
        )}
        <div>
          <p className="text-xs font-bold text-[#12151C]">{label}</p>
          <p className="text-[11px] text-[#64748B]">
            Used directly on printable CR80 PVC ID Cards &amp; Official PDF Profiles.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#0077F5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer">
          <Upload className="h-3.5 w-3.5" />
          <span>{photoUrl ? 'Change Photo' : 'Upload Photo'}</span>
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        </label>
        {photoUrl && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
          >
            Remove
          </button>
        )}
      </div>
    </div>
  );
};

/* 1. STUDENT ADMISSION / EDIT MODAL (Dynamic Classes, Auto-Fill Class Fee, Shared Family Portal) */
export const StudentFormModal: React.FC<{
  schoolId: string;
  availableClasses?: string[];
  feeStructures?: FeeStructureItem[];
  existing?: StudentRecord | null;
  defaultStatus?: StudentRecord['status'];
  onClose: () => void;
  onSave: (data: Omit<StudentRecord, 'id'>) => void;
}> = ({
  schoolId,
  availableClasses = [],
  feeStructures = [],
  existing,
  defaultStatus = 'Active',
  onClose,
  onSave,
}) => {
  const classOptions = useMemo(() => {
    const list = [...availableClasses];
    if (existing?.className && !list.includes(existing.className)) {
      list.push(existing.className);
    }
    return Array.from(new Set(list.filter(Boolean)));
  }, [availableClasses, existing?.className]);

  const initialClass = existing?.className ?? classOptions[0] ?? '';
  const initialClassFee = resolveClassFeeAmount(feeStructures, initialClass);

  const [name, setName] = useState(existing?.name ?? '');
  const [admissionNo, setAdmissionNo] = useState(
    existing?.admissionNo ?? `DNX-2026-${Math.floor(1100 + Math.random() * 8800)}`
  );
  const [registrationNo, setRegistrationNo] = useState(
    existing?.registrationNo ?? (existing ? '' : `REG-26-${Math.floor(100 + Math.random() * 899)}`)
  );
  const [gender, setGender] = useState<'Male' | 'Female'>(existing?.gender ?? 'Male');
  const [dob, setDob] = useState(existing?.dob ?? '');
  const [className, setClassName] = useState(initialClass);
  const [section, setSection] = useState(existing?.section ?? 'A');
  const [guardianName, setGuardianName] = useState(existing?.guardianName ?? '');
  const [guardianRelation, setGuardianRelation] = useState(existing?.guardianRelation ?? 'Father');
  const [guardianEmail, setGuardianEmail] = useState(existing?.guardianEmail ?? '');
  const [studentEmail, setStudentEmail] = useState(existing?.studentEmail ?? '');
  const [createStudentLogin, setCreateStudentLogin] = useState<boolean>(
    Boolean(!existing || existing?.studentEmail)
  );
  const [studentPortalPassword, setStudentPortalPassword] = useState<string>(() =>
    existing ? '' : generateSecurePassword('STU')
  );
  const [showStudentPwd, setShowStudentPwd] = useState(false);
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [emergencyPhone, setEmergencyPhone] = useState(existing?.emergencyPhone ?? '');
  const [address, setAddress] = useState(existing?.address ?? '');
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(existing?.photoUrl);
  const [previousSchool, setPreviousSchool] = useState(existing?.previousSchool ?? '');
  const [feeStatus, setFeeStatus] = useState<StudentRecord['feeStatus']>(
    existing?.feeStatus ?? 'Paid'
  );
  const [feeAmountPKR, setFeeAmountPKR] = useState<string>(
    String(
      existing?.feeStatus === 'Free'
        ? 0
        : existing?.feeAmountPKR ?? (initialClassFee > 0 ? initialClassFee : 0)
    )
  );
  const [feeDiscountPKR, setFeeDiscountPKR] = useState<string>(
    String(existing?.feeDiscountPKR ?? 0)
  );
  const [paymentMethod, setPaymentMethod] = useState<NonNullable<StudentRecord['paymentMethod']>>(
    existing?.paymentMethod ?? 'Cash'
  );
  const [portalPassword, setPortalPassword] = useState<string>(() =>
    existing ? '' : generateSecurePassword('FAM')
  );
  const [showPortalPwd, setShowPortalPwd] = useState(false);
  const [sendCredentialsEmail, setSendCredentialsEmail] = useState<boolean>(!existing);
  const [status, setStatus] = useState<NonNullable<StudentRecord['status']>>(
    existing?.status ?? defaultStatus ?? 'Active'
  );
  const [formError, setFormError] = useState('');

  // Re-sync form state cleanly whenever a different existing student is opened (prevents stale field overwrites)
  useEffect(() => {
    if (!existing) return;
    setName(existing.name ?? '');
    setAdmissionNo(existing.admissionNo ?? '');
    setRegistrationNo(existing.registrationNo ?? '');
    setGender(existing.gender ?? 'Male');
    setDob(existing.dob ?? '');
    setClassName(existing.className ?? '');
    setSection(existing.section ?? 'A');
    setGuardianName(existing.guardianName ?? '');
    setGuardianRelation(existing.guardianRelation ?? 'Father');
    setGuardianEmail(existing.guardianEmail ?? '');
    setStudentEmail(existing.studentEmail ?? '');
    setCreateStudentLogin(Boolean(existing.studentEmail));
    setStudentPortalPassword('');
    setPhone(existing.phone ?? '');
    setEmergencyPhone(existing.emergencyPhone ?? '');
    setAddress(existing.address ?? '');
    setPhotoUrl(existing.photoUrl);
    setPreviousSchool(existing.previousSchool ?? '');
    setFeeStatus(existing.feeStatus ?? 'Paid');
    setFeeAmountPKR(String(existing.feeAmountPKR ?? 0));
    setFeeDiscountPKR(String(existing.feeDiscountPKR ?? 0));
    setPaymentMethod(existing.paymentMethod ?? 'Cash');
    setPortalPassword('');
    setStatus(existing.status ?? 'Active');
  }, [existing?.id]);

  const handleClassChange = (nextClass: string) => {
    setClassName(nextClass);
    if (feeStatus !== 'Free') {
      const autoFee = resolveClassFeeAmount(feeStructures, nextClass);
      if (autoFee > 0 || !existing) {
        setFeeAmountPKR(String(autoFee));
      }
    }
  };

  const handleFeeStandingChange = (nextStatus: StudentRecord['feeStatus']) => {
    setFeeStatus(nextStatus);
    if (nextStatus === 'Free') {
      setFeeAmountPKR('0');
      setFeeDiscountPKR('0');
    } else if (Number(feeAmountPKR) === 0 && className) {
      const autoFee = resolveClassFeeAmount(feeStructures, className);
      if (autoFee > 0) setFeeAmountPKR(String(autoFee));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim() || !guardianName.trim()) {
      setFormError('Student name and guardian name are required.');
      return;
    }
    if (!className.trim()) {
      setFormError('Please select or enter a class for this student.');
      return;
    }
    const cleanEmail = guardianEmail.trim().toLowerCase();
    const cleanStudentEmail = studentEmail.trim().toLowerCase();
    if (cleanEmail && cleanStudentEmail && cleanEmail === cleanStudentEmail) {
      setFormError('Student portal email and Guardian/Parent portal email must be different addresses.');
      return;
    }
    if (!existing && cleanEmail && portalPassword.trim().length > 0 && portalPassword.trim().length < 8) {
      setFormError('Parent portal password must be at least 8 characters.');
      return;
    }
    if (
      cleanStudentEmail &&
      studentPortalPassword.trim().length > 0 &&
      studentPortalPassword.trim().length < 8
    ) {
      setFormError('Student portal password must be at least 8 characters.');
      return;
    }

    const numericFee = feeStatus === 'Free' ? 0 : Math.max(0, Number(feeAmountPKR) || 0);
    const numericDiscount = feeStatus === 'Free' ? 0 : Math.max(0, Number(feeDiscountPKR) || 0);

    onSave({
      schoolId,
      admissionNo: admissionNo.trim(),
      registrationNo: registrationNo.trim() || existing?.registrationNo || undefined,
      name: name.trim(),
      gender,
      dob: dob.trim() || existing?.dob || undefined,
      className: className.trim(),
      section,
      academicSession: existing?.academicSession ?? '2026–2027',
      guardianName: guardianName.trim(),
      guardianRelation: guardianRelation.trim() || existing?.guardianRelation || 'Father',
      guardianEmail: cleanEmail || undefined,
      studentEmail: cleanStudentEmail || undefined,
      createStudentLogin: Boolean(cleanStudentEmail && createStudentLogin),
      studentPortalPassword:
        cleanStudentEmail && studentPortalPassword.trim().length >= 8
          ? studentPortalPassword.trim()
          : undefined,
      phone: phone.trim(),
      emergencyPhone: emergencyPhone.trim() || undefined,
      address: address.trim() || undefined,
      photoUrl,
      previousSchool: previousSchool.trim() || undefined,
      feeStatus,
      feeAmountPKR: numericFee,
      feeDiscountPKR: numericDiscount,
      paymentMethod,
      portalPassword: cleanEmail && portalPassword.trim().length >= 8 ? portalPassword.trim() : undefined,
      sendCredentialsEmail: Boolean((cleanEmail || cleanStudentEmail) && sendCredentialsEmail),
      attendanceRate: existing?.attendanceRate ?? 100,
      admissionDate: existing?.admissionDate ?? getTodayISO(),
      status,
      history: existing?.history ?? [],
    });
  };

  return (
    <AdminModalShell
      badge="Student Admission Desk"
      icon={UserPlus}
      title={existing ? `Edit Student · ${existing.name}` : 'New Student Admission'}
      subtitle="Auto-fills class fee structures, generates fee records, and shares family portal credentials."
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <ModalSectionCard title="1. Student Identity, Photo & Class Placement" icon={UserPlus}>
          <PhotoUploadField
            label="Student Passport Photo"
            nameFallback={name || 'ST'}
            photoUrl={photoUrl}
            onChange={setPhotoUrl}
          />
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Student Full Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Abdullah Usman"
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelClass}>Admission No *</label>
                <input
                  required
                  value={admissionNo}
                  onChange={(e) => setAdmissionNo(e.target.value)}
                  className={`${inputClass} font-mono text-xs`}
                />
              </div>
              <div>
                <label className={labelClass}>Registration No</label>
                <input
                  value={registrationNo}
                  onChange={(e) => setRegistrationNo(e.target.value)}
                  className={`${inputClass} font-mono text-xs`}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelClass}>Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'Male' | 'Female')}
                  className={inputClass}
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Date of Birth</label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelClass}>Class *</label>
                {classOptions.length > 0 ? (
                  <select
                    required
                    value={className}
                    onChange={(e) => handleClassChange(e.target.value)}
                    className={inputClass}
                  >
                    {classOptions.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    required
                    value={className}
                    onChange={(e) => handleClassChange(e.target.value)}
                    placeholder="Create a class in Academics first"
                    className={inputClass}
                  />
                )}
              </div>
              <div>
                <label className={labelClass}>Section</label>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className={inputClass}
                >
                  {['A', 'B', 'C'].map((s) => (
                    <option key={s} value={s}>
                      Section {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          {classOptions.length === 0 && (
            <p className="mt-2 text-[11px] font-medium text-amber-700">
              Tip: Add your school classes under &ldquo;Classes, Subjects &amp; Promo&rdquo; and set per-class fees in &ldquo;Fees &amp; Vouchers&rdquo; to auto-fill tuition on admission.
            </p>
          )}
        </ModalSectionCard>

        <ModalSectionCard title="2. Fee Plan & Admission Billing" icon={CreditCard}>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Fee Standing</label>
              <select
                value={feeStatus}
                onChange={(e) => handleFeeStandingChange(e.target.value as StudentRecord['feeStatus'])}
                className={inputClass}
              >
                <option value="Paid">Paid (Auto-logs Fee Income)</option>
                <option value="Pending">Pending / Unpaid</option>
                <option value="Partial">Partial Payment</option>
                <option value="Free">Free (Fee Waived)</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>
                Class Tuition Fee (PKR){' '}
                {className && resolveClassFeeAmount(feeStructures, className) > 0
                  ? '· Auto-filled'
                  : ''}
              </label>
              <input
                type="number"
                min={0}
                disabled={feeStatus === 'Free'}
                value={feeAmountPKR}
                onChange={(e) => setFeeAmountPKR(e.target.value)}
                className={`${inputClass} tabular-nums disabled:bg-slate-100 disabled:text-slate-500`}
              />
            </div>
            <div>
              <label className={labelClass}>Scholarship / Discount (PKR)</label>
              <input
                type="number"
                min={0}
                disabled={feeStatus === 'Free'}
                value={feeDiscountPKR}
                onChange={(e) => setFeeDiscountPKR(e.target.value)}
                className={`${inputClass} tabular-nums disabled:bg-slate-100 disabled:text-slate-500`}
              />
            </div>
            <div>
              <label className={labelClass}>Payment Mode</label>
              <select
                value={paymentMethod}
                disabled={feeStatus === 'Free'}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as NonNullable<StudentRecord['paymentMethod']>)
                }
                className={`${inputClass} disabled:bg-slate-100 disabled:text-slate-500`}
              >
                <option value="Cash">Cash Counter</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Online">Online</option>
              </select>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-[#64748B]">
            {feeStatus === 'Free'
              ? 'Fee Waived (PKR 0 payable). A Free standing record will be added to the Fee ledger.'
              : 'On admission, a matching Fee Record is created automatically and Paid fees sync directly into School Income.'}
          </p>
        </ModalSectionCard>

        <ModalSectionCard title="3. Guardian Contact & Shared Family Portal Login" icon={ShieldCheck}>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Guardian Full Name *</label>
              <input
                required
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                placeholder="Father / Guardian name"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Relation</label>
              <input
                value={guardianRelation}
                onChange={(e) => setGuardianRelation(e.target.value)}
                placeholder="Father / Mother / Guardian"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Guardian Email (Parent Portal Login)</label>
              <input
                type="email"
                value={guardianEmail}
                onChange={(e) => setGuardianEmail(e.target.value)}
                placeholder="parent.family@gmail.com"
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelClass}>Guardian Phone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+92 300 0000000"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Emergency Phone</label>
                <input
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                  placeholder="+92 321 0000000"
                  className={inputClass}
                />
              </div>
            </div>
            {guardianEmail.trim() && (
              <div className="sm:col-span-2 rounded-xl border border-[#0077F5]/25 bg-[#F0F7FF] p-3.5 space-y-2.5">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-8">
                    <label className={labelClass}>
                      {existing
                        ? 'Reset Parent Portal Password (optional)'
                        : 'Parent Portal Password (min 8 chars)'}
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showPortalPwd ? 'text' : 'password'}
                        value={portalPassword}
                        onChange={(e) => setPortalPassword(e.target.value)}
                        placeholder={existing ? 'Leave blank to keep existing' : 'Min 8 characters'}
                        className={`${inputClass} pl-9 pr-9 font-mono text-xs`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPortalPwd((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#12151C] cursor-pointer"
                      >
                        {showPortalPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="sm:col-span-4 flex items-end">
                    <button
                      type="button"
                      onClick={() => setPortalPassword(generateSecurePassword('PAR'))}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] cursor-pointer"
                    >
                      Generate
                    </button>
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-[#12151C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendCredentialsEmail}
                    onChange={(e) => setSendCredentialsEmail(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#0077F5]"
                  />
                  <span>
                    Email Parent Portal login details to {guardianEmail.trim()} (siblings with the same guardian email auto-link)
                  </span>
                </label>
              </div>
            )}

            {/* Dedicated Student Portal Login (Independent of Parent Account) */}
            <div className="sm:col-span-2 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#12151C]">Dedicated Student Portal Login (Optional)</p>
                  <p className="text-[11px] text-[#64748B]">
                    Give this student their own separate Student Portal email &amp; password (must differ from Guardian email).
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#12151C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createStudentLogin}
                    onChange={(e) => setCreateStudentLogin(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#0077F5]"
                  />
                  <span>Enable</span>
                </label>
              </div>
              {createStudentLogin && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-6">
                    <label className={labelClass}>Student Login Email</label>
                    <input
                      type="email"
                      value={studentEmail}
                      onChange={(e) => setStudentEmail(e.target.value)}
                      placeholder="student.name@gmail.com"
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className={labelClass}>
                      {existing ? 'Reset Student Password' : 'Student Password'}
                    </label>
                    <div className="relative">
                      <input
                        type={showStudentPwd ? 'text' : 'password'}
                        value={studentPortalPassword}
                        onChange={(e) => setStudentPortalPassword(e.target.value)}
                        placeholder={existing ? 'Leave blank to keep' : 'Min 8 chars'}
                        className={`${inputClass} pr-9 font-mono text-xs`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowStudentPwd((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#12151C] cursor-pointer"
                      >
                        {showStudentPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="sm:col-span-2 flex items-end">
                    <button
                      type="button"
                      onClick={() => setStudentPortalPassword(generateSecurePassword('STU'))}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] cursor-pointer"
                    >
                      Gen
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div>
              <label className={labelClass}>Previous School (Optional)</label>
              <input
                value={previousSchool}
                onChange={(e) => setPreviousSchool(e.target.value)}
                placeholder="e.g., Beacon Primary School"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Admission Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as NonNullable<StudentRecord['status']>)}
                className={inputClass}
              >
                <option value="Active">Active (Approved)</option>
                <option value="Pending Approval">Pending Approval</option>
                <option value="Withdrawn">Withdrawn / Transfer</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Residential Address</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House / Street / Sector / City"
                className={inputClass}
              />
            </div>
          </div>
        </ModalSectionCard>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] bg-white px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
          >
            {existing
              ? 'Save Student Record'
              : status === 'Pending Approval'
              ? 'Submit for Admin Approval'
              : 'Complete Admission'}
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 1B. BULK CSV STUDENT IMPORT MODAL */
export const BulkStudentImportModal: React.FC<{
  schoolId: string;
  availableClasses?: string[];
  onClose: () => void;
  onImport: (students: Omit<StudentRecord, 'id'>[]) => void;
}> = ({ schoolId, availableClasses = [], onClose, onImport }) => {
  const defaultClass = availableClasses[0] || '';
  const [csvText, setCsvText] = useState('');

  const parsedRows = csvText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, i) => {
      const [name, className, section, guardianName, phone, gender] = line
        .split(',')
        .map((c) => c.trim());
      return {
        schoolId,
        admissionNo: `DNX-2026-${Math.floor(4000 + i * 7 + (Date.now() % 90))}`,
        name: name || '',
        className: className || defaultClass,
        section: section || 'A',
        guardianName: guardianName || 'Guardian',
        phone: phone || '+92 300 0000000',
        gender: (gender === 'Female' ? 'Female' : 'Male') as 'Male' | 'Female',
        feeStatus: 'Pending' as const,
        attendanceRate: 100,
        admissionDate: getTodayISO(),
        status: 'Active' as const,
      };
    })
    .filter((r) => r.name.length > 0 && r.className.length > 0);

  return (
    <AdminModalShell
      badge="Batch Enrollment Utility"
      icon={FileSpreadsheet}
      title="Bulk Import Students (CSV)"
      subtitle="Paste comma-separated rows: Name, Class, Section, Guardian Name, Phone, Gender"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#334155]">
              CSV Rows ({parsedRows.length} valid students detected)
            </label>
            {defaultClass && (
              <button
                type="button"
                onClick={() =>
                  setCsvText(
                    `Zoya Siddiqui,${defaultClass},A,Kamran Siddiqui,+92 300 4412098,Female\nFaisal Mehmood,${defaultClass},A,Mehmood Akhtar,+92 321 7781204,Male`
                  )
                }
                className="text-xs font-semibold text-[#0077F5] hover:underline cursor-pointer"
              >
                Insert Example ({defaultClass})
              </button>
            )}
          </div>
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={`Student Name, ${defaultClass || 'Class Name'}, A, Guardian Name, +92 300 1234567, Male`}
            className={`${inputClass} font-mono text-xs`}
          />
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={parsedRows.length === 0}
            onClick={() => onImport(parsedRows)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] disabled:opacity-50 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            <span>Import {parsedRows.length} Students</span>
          </button>
        </div>
      </div>
    </AdminModalShell>
  );
};

/* 2. TEACHER MODAL (With Real Class Selection & Gmail Portal Login Provisioning) */
export const TeacherFormModal: React.FC<{
  schoolId: string;
  availableClasses?: string[];
  existing?: TeacherRecord | null;
  onClose: () => void;
  onSave: (data: Omit<TeacherRecord, 'id'>) => Promise<void> | void;
}> = ({ schoolId, availableClasses = [], existing, onClose, onSave }) => {
  const initialSelectedClasses = useMemo(() => {
    if (!existing?.assignedClasses) return availableClasses[0] ? [availableClasses[0]] : [];
    const matched = availableClasses.filter((cls) =>
      existing.assignedClasses.toLowerCase().includes(cls.toLowerCase())
    );
    return matched.length > 0
      ? matched
      : existing.assignedClasses
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
  }, [existing?.assignedClasses, availableClasses]);

  const [name, setName] = useState(existing?.name ?? '');
  const [employeeId, setEmployeeId] = useState(
    existing?.employeeId ?? `EMP-${Math.floor(110 + Math.random() * 880)}`
  );
  const [subject, setSubject] = useState(existing?.subject ?? '');
  const [selectedClasses, setSelectedClasses] = useState<string[]>(initialSelectedClasses);
  const [customClassesText, setCustomClassesText] = useState(
    availableClasses.length === 0 ? existing?.assignedClasses ?? '' : ''
  );
  const [qualification, setQualification] = useState(existing?.qualification ?? 'M.Sc.');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [address, setAddress] = useState(existing?.address ?? '');
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(existing?.photoUrl);
  const [salaryPKR, setSalaryPKR] = useState(String(existing?.salaryPKR ?? 55000));
  const [status, setStatus] = useState<TeacherRecord['status']>(existing?.status ?? 'Active');

  const [createLoginAccount, setCreateLoginAccount] = useState<boolean>(!existing);
  const [portalPassword, setPortalPassword] = useState<string>(() =>
    existing ? '' : generateSecurePassword('TCH')
  );
  const [showPassword, setShowPassword] = useState(false);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!existing) return;
    setName(existing.name ?? '');
    setEmployeeId(existing.employeeId ?? '');
    setSubject(existing.subject ?? '');
    setSelectedClasses(initialSelectedClasses);
    setQualification(existing.qualification ?? '');
    setPhone(existing.phone ?? '');
    setEmail(existing.email ?? '');
    setAddress(existing.address ?? '');
    setPhotoUrl(existing.photoUrl);
    setSalaryPKR(String(existing.salaryPKR ?? 55000));
    setStatus(existing.status ?? 'Active');
    setPortalPassword('');
  }, [existing?.id]);

  const toggleAssignedClass = (cls: string) => {
    setSelectedClasses((prev) =>
      prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls]
    );
  };

  const resolvedAssignedClasses =
    availableClasses.length > 0
      ? selectedClasses.join(', ')
      : customClassesText.trim();

  const handleCopyCredentials = () => {
    if (!email.trim() || !portalPassword) return;
    const text = `DevNixEdu Teacher Portal Login\nEmail: ${email.trim().toLowerCase()}\nPassword: ${portalPassword}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedCreds(true);
    window.setTimeout(() => setCopiedCreds(false), 2200);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim() || !subject.trim()) {
      setFormError('Teacher name and primary subject are required.');
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!existing && createLoginAccount) {
      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        setFormError('Please enter a valid teacher Gmail / email address to enable direct login.');
        return;
      }
      if (portalPassword.trim().length < 8) {
        setFormError('Teacher login password must be at least 8 characters.');
        return;
      }
    }

    setSaving(true);
    try {
      await onSave({
        schoolId,
        employeeId: employeeId.trim(),
        name: name.trim(),
        subject: subject.trim(),
        assignedClasses: resolvedAssignedClasses || 'Pending Assignment',
        qualification: qualification.trim(),
        joiningDate: existing?.joiningDate ?? getTodayISO(),
        phone: phone.trim(),
        email: normalizedEmail,
        address: address.trim() || undefined,
        photoUrl,
        salaryPKR: Number(salaryPKR) || 50000,
        status,
        createLoginAccount: !existing && createLoginAccount,
        portalPassword:
          (!existing && createLoginAccount) || (existing && portalPassword.trim().length >= 8)
            ? portalPassword.trim()
            : undefined,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save teacher record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminModalShell
      badge="Faculty HR & Direct Portal Access"
      icon={Users}
      title={existing ? `Edit Faculty · ${existing.name}` : 'Add Teacher & Direct Login'}
      subtitle="Link teacher to school classes and email their Gmail portal credentials so they can sign in immediately."
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <PhotoUploadField
          label="Teacher Passport Photo"
          nameFallback={name || 'TC'}
          photoUrl={photoUrl}
          onChange={setPhotoUrl}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Teacher Full Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Imran Ali"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Employee ID</label>
            <input
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label className={labelClass}>Primary Subject *</label>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Mathematics, Physics"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Qualification</label>
            <input
              value={qualification}
              onChange={(e) => setQualification(e.target.value)}
              placeholder="e.g., M.Phil Physics"
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-3.5">
            <label className={labelClass}>Assigned School Classes</label>
            {availableClasses.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {availableClasses.map((cls) => {
                  const active = selectedClasses.includes(cls);
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => toggleAssignedClass(cls)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        active
                          ? 'border-[#0077F5] bg-[#0077F5] text-white'
                          : 'border-[#D8E0EC] bg-white text-[#475569] hover:border-[#0077F5]'
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                      <span>{cls}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <input
                value={customClassesText}
                onChange={(e) => setCustomClassesText(e.target.value)}
                placeholder="No classes created yet — add classes in Academics or enter class names"
                className={inputClass}
              />
            )}
            <p className="mt-2 text-[11px] text-[#64748B]">
              Teacher dashboard, attendance register, and exam marks are automatically scoped to these assigned classes.
            </p>
          </div>

          <div>
            <label className={labelClass}>
              Teacher Gmail / Login Email {!existing && createLoginAccount ? '*' : ''}
            </label>
            <input
              type="email"
              required={!existing && createLoginAccount}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teacher.name@gmail.com"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Phone Number</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Residential Location / Address (Printed on Teacher ID Card)</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g., House 41-A, Block M, Model Town, Lahore"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Monthly Salary (PKR)</label>
            <input
              type="number"
              min={0}
              value={salaryPKR}
              onChange={(e) => setSalaryPKR(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TeacherRecord['status'])}
              className={inputClass}
            >
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
            </select>
          </div>
        </div>

        {/* Direct Teacher Login Provisioning Box (on new teacher creation) */}
        {!existing && (
          <div className="rounded-2xl border border-[#0077F5]/25 bg-[#F0F7FF] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0077F5] text-white">
                  <KeyRound className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#12151C]">
                    Direct Teacher Portal Login &amp; Gmail Notification
                  </p>
                  <p className="text-[11px] text-[#475569]">
                    Creates an active Teacher account immediately and emails login details to the teacher&apos;s Gmail.
                  </p>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#12151C] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={createLoginAccount}
                  onChange={(e) => setCreateLoginAccount(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD5E1] text-[#0077F5] focus:ring-[#0077F5]"
                />
                <span>Enable</span>
              </label>
            </div>

            {createLoginAccount && (
              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <label className={labelClass}>Teacher Portal Password (min 8 chars) *</label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required={createLoginAccount}
                      minLength={8}
                      value={portalPassword}
                      onChange={(e) => setPortalPassword(e.target.value)}
                      placeholder="Enter initial password"
                      className={`${inputClass} pl-9 pr-10 font-mono text-xs`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#12151C] cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="sm:col-span-5 flex items-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPortalPassword(generateSecurePassword('TCH'))}
                    className="flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                  >
                    Generate
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyCredentials}
                    disabled={!email.trim() || !portalPassword}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#12151C] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#1E2432] disabled:opacity-50 cursor-pointer"
                  >
                    {copiedCreds ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedCreds ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] cursor-pointer disabled:opacity-50"
          >
            {saving
              ? 'Saving…'
              : existing
              ? 'Save Teacher'
              : createLoginAccount
              ? 'Add Teacher & Email Login'
              : 'Add Teacher'}
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 2B. NON-TEACHING STAFF MODAL */
export const StaffMemberFormModal: React.FC<{
  schoolId: string;
  onClose: () => void;
  onSave: (data: Omit<StaffMemberRecord, 'id'>) => void;
}> = ({ schoolId, onClose, onSave }) => {
  const [name, setName] = useState('');
  const [employeeId, setEmployeeId] = useState(`STF-${Math.floor(200 + Math.random() * 799)}`);
  const [department, setDepartment] =
    useState<StaffMemberRecord['department']>('Administration');
  const [designation, setDesignation] = useState('Campus Coordinator');
  const [phone, setPhone] = useState('+92 300 ');
  const [email, setEmail] = useState('');
  const [salaryPKR, setSalaryPKR] = useState('35000');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      schoolId,
      employeeId: employeeId.trim(),
      name: name.trim(),
      department,
      designation: designation.trim(),
      phone: phone.trim(),
      email: email.trim().toLowerCase() || `${name.trim().toLowerCase().replace(/\s+/g, '.')}@school.edu.pk`,
      joiningDate: getTodayISO(),
      salaryPKR: Math.max(0, Number(salaryPKR) || 30000),
      status: 'Active',
    });
  };

  return (
    <AdminModalShell
      badge="Campus Operations HR"
      icon={UserCheck}
      title="Add Non-Teaching Staff Member"
      subtitle="Register reception, accounts, library, lab support, transport, or security staff."
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Full Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Waqas Ahmed"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Employee ID</label>
            <input
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label className={labelClass}>Department</label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value as StaffMemberRecord['department'])}
              className={inputClass}
            >
              {(
                [
                  'Administration',
                  'Accounts',
                  'Reception',
                  'Library',
                  'Lab Support',
                  'Transport',
                  'Security',
                ] as StaffMemberRecord['department'][]
              ).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Designation *</label>
            <input
              required
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Monthly Salary (PKR)</label>
            <input
              type="number"
              min={0}
              value={salaryPKR}
              onChange={(e) => setSalaryPKR(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Official Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@school.edu.pk"
              className={inputClass}
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
          >
            Save Staff Member
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 3. CLASS & SECTION MODAL */
export const ClassSectionFormModal: React.FC<{
  schoolId: string;
  teachers: TeacherRecord[];
  onClose: () => void;
  onSave: (data: Omit<ClassSectionRecord, 'id'>) => void;
}> = ({ schoolId, teachers, onClose, onSave }) => {
  const [className, setClassName] = useState('');
  const [section, setSection] = useState('A');
  const [description, setDescription] = useState('');
  const [classTeacher, setClassTeacher] = useState(teachers[0]?.name ?? 'Assigned Teacher');
  const [room, setRoom] = useState('Room 101');
  const [subjectsText, setSubjectsText] = useState(
    'Mathematics, English, Science, Computer Science, Urdu'
  );
  const [studentCount, setStudentCount] = useState('0');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim()) return;
    onSave({
      schoolId,
      className: className.trim(),
      section: section.trim() || 'A',
      description: description.trim() || undefined,
      classTeacher,
      room: room.trim() || 'Room 101',
      subjects: subjectsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      studentCount: Number(studentCount) || 0,
    });
  };

  return (
    <AdminModalShell
      badge="Academic Structure"
      icon={BookOpen}
      title="Create Class & Section"
      subtitle="Define class level, section, homeroom teacher, and subject list."
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Class Name *</label>
            <input
              required
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="e.g., Grade 7, Class 5, or Montessori"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Section</label>
            <input
              required
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Class Teacher</label>
            {teachers.length > 0 ? (
              <select
                value={classTeacher}
                onChange={(e) => setClassTeacher(e.target.value)}
                className={inputClass}
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name} ({t.subject})
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={classTeacher}
                onChange={(e) => setClassTeacher(e.target.value)}
                className={inputClass}
              />
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Room</label>
              <input
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Enrolled</label>
              <input
                type="number"
                min={0}
                value={studentCount}
                onChange={(e) => setStudentCount(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Class Description</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Subjects (Comma-separated)</label>
            <input
              value={subjectsText}
              onChange={(e) => setSubjectsText(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
          >
            Create Class Section
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 4. FEE PAYMENT / VOUCHER MODAL (Class Fee Auto-Fill, Discounts, Late Fine & Free Waived Option) */
export const FeePaymentFormModal: React.FC<{
  schoolId: string;
  students: StudentRecord[];
  feeStructures?: FeeStructureItem[];
  onClose: () => void;
  onSave: (data: Omit<FeeRecord, 'id'>) => void;
}> = ({ schoolId, students, feeStructures = [], onClose, onSave }) => {
  const firstStudent = students[0];
  const initialClassFee = firstStudent
    ? resolveClassFeeAmount(feeStructures, firstStudent.className)
    : 0;

  const [studentId, setStudentId] = useState(firstStudent?.id ?? '');
  const [month, setMonth] = useState('December 2026');
  const [isFreeFee, setIsFreeFee] = useState(firstStudent?.feeStatus === 'Free');
  const [totalFee, setTotalFee] = useState(
    String(firstStudent?.feeStatus === 'Free' ? 0 : initialClassFee > 0 ? initialClassFee : 0)
  );
  const [discountPKR, setDiscountPKR] = useState('0');
  const [lateFinePKR, setLateFinePKR] = useState('0');
  const [paidAmount, setPaidAmount] = useState(
    String(firstStudent?.feeStatus === 'Free' ? 0 : initialClassFee > 0 ? initialClassFee : 0)
  );
  const [paymentMethod, setPaymentMethod] =
    useState<NonNullable<FeeRecord['paymentMethod']>>('Cash');

  const handleStudentChange = (nextStudentId: string) => {
    setStudentId(nextStudentId);
    const stu = students.find((s) => s.id === nextStudentId);
    if (!stu) return;
    if (stu.feeStatus === 'Free') {
      setIsFreeFee(true);
      setTotalFee('0');
      setPaidAmount('0');
      setDiscountPKR('0');
      setLateFinePKR('0');
    } else {
      setIsFreeFee(false);
      const clsFee = resolveClassFeeAmount(feeStructures, stu.className);
      setTotalFee(String(clsFee));
      setPaidAmount(String(clsFee));
    }
  };

  const netPayable = isFreeFee
    ? 0
    : Math.max(0, (Number(totalFee) || 0) - (Number(discountPKR) || 0) + (Number(lateFinePKR) || 0));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === studentId);
    if (!stu) return;
    if (isFreeFee) {
      onSave({
        schoolId,
        receiptNo: `RCP-2026-${Math.floor(1000 + Math.random() * 8999)}`,
        studentId: stu.id,
        studentName: stu.name,
        className: `${stu.className} - ${stu.section}`,
        month,
        totalFee: 0,
        discountPKR: 0,
        lateFinePKR: 0,
        paidAmount: 0,
        dueAmount: 0,
        paymentMethod,
        status: 'Free',
        paymentDate: getTodayISO(),
      });
      return;
    }
    const total = Math.max(0, Number(totalFee) || 0);
    const discount = Math.max(0, Number(discountPKR) || 0);
    const fine = Math.max(0, Number(lateFinePKR) || 0);
    const net = Math.max(0, total - discount + fine);
    const paid = Math.max(0, Math.min(net, Number(paidAmount) || 0));
    const due = Math.max(0, net - paid);
    const status: FeeRecord['status'] =
      due === 0 ? 'Paid' : paid === 0 ? 'Pending' : 'Partial';
    onSave({
      schoolId,
      receiptNo: `RCP-2026-${Math.floor(1000 + Math.random() * 8999)}`,
      studentId: stu.id,
      studentName: stu.name,
      className: `${stu.className} - ${stu.section}`,
      month,
      totalFee: total,
      discountPKR: discount,
      lateFinePKR: fine,
      paidAmount: paid,
      dueAmount: due,
      paymentMethod,
      status,
      paymentDate: paid > 0 ? getTodayISO() : '—',
    });
  };

  return (
    <AdminModalShell
      badge="Fee Counter & Challan Desk"
      icon={CreditCard}
      title="Generate Fee Challan / Record Payment"
      subtitle="Auto-fills class tuition from Fee Structures, supports discounts, late fines, and Fee Waived (Free)."
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelClass}>Select Student *</label>
            <select
              required
              value={studentId}
              onChange={(e) => handleStudentChange(e.target.value)}
              className={inputClass}
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.className} - {s.section}) · {s.admissionNo}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Billing Month</label>
            <input
              required
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Payment Method</label>
            <select
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as NonNullable<FeeRecord['paymentMethod']>)
              }
              className={inputClass}
            >
              <option value="Cash">Cash Counter</option>
              <option value="Bank Transfer">Bank Transfer / Challan</option>
              <option value="Online">Online / JazzCash / EasyPaisa</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="flex items-center gap-2 rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] px-3.5 py-2.5 text-xs font-semibold text-[#12151C] cursor-pointer">
              <input
                type="checkbox"
                checked={isFreeFee}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIsFreeFee(checked);
                  if (checked) {
                    setTotalFee('0');
                    setPaidAmount('0');
                  } else {
                    const stu = students.find((s) => s.id === studentId);
                    const clsFee = stu ? resolveClassFeeAmount(feeStructures, stu.className) : 0;
                    setTotalFee(String(clsFee));
                    setPaidAmount(String(clsFee));
                  }
                }}
                className="h-4 w-4 accent-[#0077F5]"
              />
              <span>Mark as Free / Fee Waived (100% Tuition Scholarship · PKR 0 payable)</span>
            </label>
          </div>
          <div>
            <label className={labelClass}>Total Tuition Fee (PKR)</label>
            <input
              type="number"
              required
              min={0}
              disabled={isFreeFee}
              value={totalFee}
              onChange={(e) => setTotalFee(e.target.value)}
              className={`${inputClass} tabular-nums disabled:bg-slate-100`}
            />
          </div>
          <div>
            <label className={labelClass}>Discount / Scholarship (PKR)</label>
            <input
              type="number"
              min={0}
              disabled={isFreeFee}
              value={discountPKR}
              onChange={(e) => setDiscountPKR(e.target.value)}
              className={`${inputClass} tabular-nums disabled:bg-slate-100`}
            />
          </div>
          <div>
            <label className={labelClass}>Late Fee Fine (PKR)</label>
            <input
              type="number"
              min={0}
              disabled={isFreeFee}
              value={lateFinePKR}
              onChange={(e) => setLateFinePKR(e.target.value)}
              className={`${inputClass} tabular-nums disabled:bg-slate-100`}
            />
          </div>
          <div>
            <label className={labelClass}>
              Amount Received (Net Payable: {formatPKR(netPayable)})
            </label>
            <input
              type="number"
              required
              min={0}
              disabled={isFreeFee}
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              className={`${inputClass} tabular-nums disabled:bg-slate-100`}
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
          >
            Issue Fee Voucher / Receipt
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 5. INCOME ENTRY MODAL */
export const IncomeFormModal: React.FC<{
  schoolId: string;
  onClose: () => void;
  onSave: (data: Omit<IncomeRecord, 'id'>) => void;
}> = ({ schoolId, onClose, onSave }) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<IncomeRecord['category']>('Admission Income');
  const [amountPKR, setAmountPKR] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [receivedFrom, setReceivedFrom] = useState('');
  const [paymentMethod, setPaymentMethod] =
    useState<IncomeRecord['paymentMethod']>('Bank Transfer');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !amountPKR) return;
    onSave({
      schoolId,
      receiptNo: `INC-2026-${Math.floor(100 + Math.random() * 899)}`,
      title: title.trim(),
      category,
      amountPKR: Math.max(0, Number(amountPKR) || 0),
      date,
      receivedFrom: receivedFrom.trim() || 'Campus Counter',
      paymentMethod,
    });
  };

  return (
    <AdminModalShell
      badge="Accounts & Treasury"
      icon={Receipt}
      title="Record School Income"
      subtitle="Log admission fees, books & uniform sales, or other institutional income."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelClass}>Income Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Winter Uniform & Prospectus Sales"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as IncomeRecord['category'])}
              className={inputClass}
            >
              <option value="Fee Income">Fee Income</option>
              <option value="Admission Income">Admission Income</option>
              <option value="Books & Uniform">Books & Uniform</option>
              <option value="Other Income">Other Income</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Amount (PKR) *</label>
            <input
              type="number"
              required
              min={1}
              value={amountPKR}
              onChange={(e) => setAmountPKR(e.target.value)}
              placeholder="25000"
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Received From</label>
            <input
              value={receivedFrom}
              onChange={(e) => setReceivedFrom(e.target.value)}
              placeholder="Parent / Bookshop / Donor"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className={labelClass}>Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClass}>Mode</label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as IncomeRecord['paymentMethod'])
                }
                className={inputClass}
              >
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank</option>
                <option value="Online">Online</option>
              </select>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
          >
            Save Income Receipt
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 6. EXPENSE LEDGER MODAL */
export const ExpenseFormModal: React.FC<{
  schoolId: string;
  onClose: () => void;
  onSave: (data: Omit<ExpenseRecord, 'id'>) => void;
}> = ({ schoolId, onClose, onSave }) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Utilities');
  const [amountPKR, setAmountPKR] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [paidTo, setPaidTo] = useState('');
  const [status, setStatus] = useState<'Paid' | 'Pending'>('Paid');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !amountPKR) return;
    onSave({
      schoolId,
      voucherNo: `EXP-2026-${Math.floor(100 + Math.random() * 899)}`,
      title: title.trim(),
      category,
      amountPKR: Math.max(0, Number(amountPKR) || 0),
      date,
      paidTo: paidTo.trim() || 'Campus Vendor',
      status,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <AdminModalShell
      badge="Operational Expense Ledger"
      icon={Wallet}
      title="Record School Expense"
      subtitle="Updates the operational Expense Ledger and recalculates Net Cashflow immediately."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelClass}>Expense Description *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Science Lab Glassware & Microscopes"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className={inputClass}
            >
              {(
                [
                  'Teacher Salaries',
                  'Staff Salaries',
                  'Utilities',
                  'Maintenance',
                  'Stationery',
                  'Lab & Supplies',
                  'Transport & Events',
                  'Other',
                ] as ExpenseCategory[]
              ).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Amount (PKR) *</label>
            <input
              type="number"
              required
              min={1}
              value={amountPKR}
              onChange={(e) => setAmountPKR(e.target.value)}
              placeholder="15000"
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Vendor / Paid To</label>
            <input
              value={paidTo}
              onChange={(e) => setPaidTo(e.target.value)}
              placeholder="Vendor or employee name"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClass}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'Paid' | 'Pending')}
                className={inputClass}
              >
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Notes (Optional)</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Invoice reference or remarks"
              className={inputClass}
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
          >
            Save Expense Voucher
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 7. EXAM MARKS ENTRY MODAL (With Absent Flag) */
export const ExamMarksFormModal: React.FC<{
  existing: ExamResultRecord;
  onClose: () => void;
  onSave: (updated: ExamResultRecord) => void;
}> = ({ existing, onClose, onSave }) => {
  const [marks, setMarks] = useState(existing.marks);
  const [absent, setAbsent] = useState(!!existing.absent);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ ...existing, marks, absent });
  };

  return (
    <AdminModalShell
      badge="Examination Evaluation"
      icon={Award}
      title={`Update Exam Marks · ${existing.studentName}`}
      subtitle={`${existing.examTitle} · ${existing.className} - ${existing.section}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="flex items-center gap-2 rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] px-3.5 py-2.5 text-xs font-semibold text-[#12151C] cursor-pointer">
          <input
            type="checkbox"
            checked={absent}
            onChange={(e) => setAbsent(e.target.checked)}
            className="h-4 w-4 accent-[#DC2626]"
          />
          <span>Mark student as Absent for this examination</span>
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(Object.keys(marks) as (keyof ExamResultRecord['marks'])[]).map((subject) => (
            <div key={subject}>
              <label className={labelClass}>{subject} (Out of 100)</label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={absent}
                required
                value={marks[subject]}
                onChange={(e) =>
                  setMarks((prev) => ({
                    ...prev,
                    [subject]: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                  }))
                }
                className={`${inputClass} tabular-nums disabled:opacity-50`}
              />
            </div>
          ))}
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
          >
            Save Marks & Recalculate Rank
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 7B. EXAM SCHEDULE MODAL */
export const ExamScheduleModal: React.FC<{
  schoolId: string;
  academicSession: string;
  allowedClasses?: string[];
  isTeacher?: boolean;
  onClose: () => void;
  onSave: (schedule: Omit<ExamScheduleRecord, 'id'>) => void;
}> = ({
  schoolId,
  academicSession,
  allowedClasses = [],
  isTeacher = false,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState(
    isTeacher ? 'Monthly Subject Assessment' : 'Final Term Examinations 2026'
  );
  const [examType, setExamType] = useState<ExamScheduleRecord['examType']>(
    isTeacher ? 'Monthly Test' : 'Final Term'
  );
  const [applyAllGrades, setApplyAllGrades] = useState(!isTeacher);
  const [selectedClasses, setSelectedClasses] = useState<string[]>(
    isTeacher ? (allowedClasses.length > 0 ? [allowedClasses[0]] : []) : []
  );
  const [startDate, setStartDate] = useState(getTodayISO());
  const [endDate, setEndDate] = useState(getTodayISO());
  const [totalMarksPerSubject, setTotalMarks] = useState(isTeacher ? '50' : '100');
  const [passingMarksPerSubject, setPassingMarks] = useState(isTeacher ? '20' : '40');

  const toggleExamClass = (cls: string) => {
    setApplyAllGrades(false);
    setSelectedClasses((prev) =>
      prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls]
    );
  };

  const resolvedClassName =
    !isTeacher && applyAllGrades
      ? 'All Classes'
      : selectedClasses.join(', ');

  const canSubmit = Boolean(title.trim() && resolvedClassName.trim() && startDate && endDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSave({
      schoolId,
      title: title.trim(),
      examType,
      academicSession,
      className: resolvedClassName,
      startDate,
      endDate: endDate < startDate ? startDate : endDate,
      totalMarksPerSubject: Number(totalMarksPerSubject) || 100,
      passingMarksPerSubject: Number(passingMarksPerSubject) || 40,
      status: 'Upcoming',
    });
  };

  return (
    <AdminModalShell
      badge={isTeacher ? 'Teacher Assessment Desk' : 'Examination Controller'}
      icon={Award}
      title="Create Examination Schedule"
      subtitle={
        isTeacher
          ? 'Schedule an exam date sheet strictly for your assigned classes.'
          : 'Publish exam dates and notify teachers, parents, and students automatically.'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelClass}>Exam Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Exam Type</label>
            <select
              value={examType}
              onChange={(e) => setExamType(e.target.value as ExamScheduleRecord['examType'])}
              className={inputClass}
            >
              <option value="Monthly Test">Monthly Test</option>
              <option value="Mid-Term">Mid-Term</option>
              <option value="Final Term">Final Term</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Selected Class Scope</label>
            <div className="flex h-[42px] items-center gap-2 rounded-xl border border-[#D8E0EC] bg-[#F8FAFC] px-3.5 text-xs font-semibold text-[#12151C]">
              {isTeacher && <Lock className="h-3.5 w-3.5 shrink-0 text-[#0077F5]" />}
              <span className="truncate">
                {resolvedClassName || 'Select at least one class below'}
              </span>
            </div>
          </div>

          <div className="sm:col-span-2 rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#12151C]">
                {isTeacher ? 'Your Assigned Classes (Restricted)' : 'Applicable Classes'}
              </p>
              {isTeacher && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#EBF4FF] px-2 py-0.5 text-[10px] font-bold text-[#0077F5]">
                  <Lock className="h-3 w-3" /> Teacher Scope Locked
                </span>
              )}
            </div>
            {allowedClasses.length === 0 && isTeacher ? (
              <p className="mt-2 text-xs text-rose-600 font-medium">
                No classes have been assigned to your teacher account yet. Ask your School Admin to assign classes first.
              </p>
            ) : (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {!isTeacher && (
                  <button
                    type="button"
                    onClick={() => {
                      setApplyAllGrades(true);
                      setSelectedClasses([]);
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      applyAllGrades
                        ? 'border-[#12151C] bg-[#12151C] text-white'
                        : 'border-[#D8E0EC] bg-white text-[#475569] hover:border-[#0077F5]'
                    }`}
                  >
                    All Classes
                  </button>
                )}
                {allowedClasses.map((cls) => {
                  const active = !applyAllGrades && selectedClasses.includes(cls);
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => toggleExamClass(cls)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0077F5] bg-[#0077F5] text-white'
                          : 'border-[#D8E0EC] bg-white text-[#475569] hover:border-[#0077F5]'
                      }`}
                    >
                      {cls}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className={labelClass}>Exam Start Date *</label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => {
                const next = e.target.value;
                setStartDate(next);
                if (endDate < next) setEndDate(next);
              }}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Exam End Date *</label>
            <input
              type="date"
              required
              min={startDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Total Marks / Subject</label>
            <input
              type="number"
              value={totalMarksPerSubject}
              onChange={(e) => setTotalMarks(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Passing Marks / Subject</label>
            <input
              type="number"
              value={passingMarksPerSubject}
              onChange={(e) => setPassingMarks(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
        </div>
        <div className="rounded-xl border border-[#0077F5]/20 bg-[#F0F7FF] px-3.5 py-2.5 text-[11px] font-medium text-[#1E3A5F]">
          Publishing this exam schedule automatically dispatches in-app bell alerts and Gmail email notifications to affected teachers, parents, and students.
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            Publish Exam Schedule
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 8. DAILY PERIOD TIMETABLE SLOT MODAL (Supports Periods, Breaks & Editing) */
export const TimetableSlotModal: React.FC<{
  schoolId: string;
  teachers: TeacherRecord[];
  existingSlots: TimetableSlot[];
  availableClasses?: string[];
  existingSlot?: TimetableSlot | null;
  onClose: () => void;
  onSave: (slot: Omit<TimetableSlot, 'id'>, existingId?: string) => void;
}> = ({
  schoolId,
  teachers,
  existingSlots,
  availableClasses = [],
  existingSlot,
  onClose,
  onSave,
}) => {
  const initialTimes = parseTimeRangeParts(existingSlot?.timeRange);
  const [slotType, setSlotType] = useState<'Period' | 'Break'>(existingSlot?.slotType || 'Period');
  const [className, setClassName] = useState(
    existingSlot?.className || availableClasses[0] || 'All Classes'
  );
  const [section, setSection] = useState(existingSlot?.section || 'A');
  const [period, setPeriod] = useState(
    existingSlot?.period ||
      Math.min(12, Math.max(1, existingSlots.filter((s) => s.slotType !== 'Break').length + 1))
  );
  const [startTime, setStartTime] = useState(initialTimes.start);
  const [endTime, setEndTime] = useState(initialTimes.end);
  const [subject, setSubject] = useState(existingSlot?.subject || 'Mathematics');
  const [teacherName, setTeacherName] = useState(
    existingSlot?.teacherName || teachers[0]?.name || 'Assigned Teacher'
  );
  const [room, setRoom] = useState(existingSlot?.room || 'Room 101');

  const teacherConflict =
    slotType === 'Period'
      ? existingSlots.find(
          (s) =>
            s.id !== existingSlot?.id &&
            s.slotType !== 'Break' &&
            s.period === period &&
            s.teacherName === teacherName
        )
      : undefined;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    onSave(
      {
        schoolId,
        className: slotType === 'Break' ? className || 'All Classes' : className,
        section: slotType === 'Break' ? 'All' : section,
        day: 'Daily',
        period,
        slotType,
        timeRange: `${startTime} – ${endTime}`,
        subject: subject.trim(),
        teacherName: slotType === 'Break' ? 'Campus Break' : teacherName,
        room: slotType === 'Break' ? 'Campus Yard' : room.trim() || 'Room 101',
      },
      existingSlot?.id
    );
  };

  return (
    <AdminModalShell
      badge="Daily Period Schedule"
      icon={Calendar}
      title={existingSlot ? `Edit Daily Period · P${existingSlot.period}` : 'Schedule Daily Period or Break'}
      subtitle="Define period number, exact start & end times, subject or break slot, and teacher assignment."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] p-1">
          {(['Period', 'Break'] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => {
                setSlotType(type);
                if (type === 'Break' && subject === 'Mathematics') {
                  setSubject('Morning Break / Recess');
                } else if (type === 'Period' && subject === 'Morning Break / Recess') {
                  setSubject('Mathematics');
                }
              }}
              className={`rounded-lg py-2 text-xs font-bold cursor-pointer ${
                slotType === type ? 'bg-[#12151C] text-white' : 'text-[#475569]'
              }`}
            >
              {type === 'Period' ? 'Teaching Period' : 'Recess / Break Time'}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Class Scope</label>
            {availableClasses.length > 0 ? (
              <select
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className={inputClass}
              >
                {slotType === 'Break' && <option value="All Classes">All Classes</option>}
                {availableClasses.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            ) : (
              <input
                required
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="Class Name"
                className={inputClass}
              />
            )}
          </div>
          {slotType === 'Period' && (
            <div>
              <label className={labelClass}>Section</label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className={inputClass}
              >
                {['A', 'B', 'C'].map((s) => (
                  <option key={s} value={s}>
                    Section {s}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className={labelClass}>Period Order Number</label>
            <input
              type="number"
              min={1}
              max={15}
              required
              value={period}
              onChange={(e) => setPeriod(Math.max(1, Number(e.target.value) || 1))}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelClass}>Start Time</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClass}>End Time</label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>
          <div>
            <label className={labelClass}>
              {slotType === 'Break' ? 'Break / Recess Label *' : 'Subject *'}
            </label>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={slotType === 'Break' ? 'e.g., Morning Break' : 'e.g., Mathematics'}
              className={inputClass}
            />
          </div>
          {slotType === 'Period' && (
            <>
              <div>
                <label className={labelClass}>Teacher</label>
                {teachers.length > 0 ? (
                  <select
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    className={inputClass}
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.name}>
                        {t.name} ({t.subject})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    className={inputClass}
                  />
                )}
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Classroom / Lab</label>
                <input
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  className={inputClass}
                />
              </div>
            </>
          )}
        </div>

        {teacherConflict && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p>
              <strong>Schedule Conflict:</strong> {teacherName} is already assigned to Period{' '}
              {teacherConflict.period} for {teacherConflict.className} - {teacherConflict.section} (
              {teacherConflict.subject}).
            </p>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
          >
            {existingSlot ? 'Update Timetable Slot' : 'Save Daily Period'}
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 9. ANNOUNCEMENT MODAL (With Multi-Channel Delivery Selector) */
export const AnnouncementFormModal: React.FC<{
  schoolId: string;
  authorName: string;
  onClose: () => void;
  onSave: (notice: Omit<SchoolAnnouncement, 'id'>) => void;
}> = ({ schoolId, authorName, onClose, onSave }) => {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState<AnnouncementAudience>('Everyone');
  const [priority, setPriority] = useState<AnnouncementPriority>('Important');
  const [channel, setChannel] =
    useState<NonNullable<SchoolAnnouncement['channel']>>('Notice + SMS / WhatsApp');
  const [expiryDate, setExpiryDate] = useState('2026-12-20');
  const [pinned, setPinned] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    onSave({
      schoolId,
      title: title.trim(),
      message: message.trim(),
      audience,
      priority,
      channel,
      authorName,
      publishedDate: getTodayISO(),
      expiryDate,
      pinned,
    });
  };

  return (
    <AdminModalShell
      badge="Campus Broadcast Center"
      icon={Megaphone}
      title="Publish School Announcement"
      subtitle="Distribute circulars across Notice Board, Parent/Student Portals, Email & SMS/WhatsApp."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelClass}>Announcement Title *</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Winter Break & Result Card Distribution Dates"
            className={inputClass}
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Target Audience</label>
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value as AnnouncementAudience)}
              className={inputClass}
            >
              <option value="Everyone">Everyone</option>
              <option value="Teachers Only">Teachers Only</option>
              <option value="Administration">Administration</option>
              <option value="Parents & Students">Parents & Students</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Delivery Channel</label>
            <select
              value={channel}
              onChange={(e) =>
                setChannel(e.target.value as NonNullable<SchoolAnnouncement['channel']>)
              }
              className={inputClass}
            >
              <option value="Notice Board">School Notice Board</option>
              <option value="Notice + Email">Notice Board + Email Alert</option>
              <option value="Notice + SMS / WhatsApp">Notice Board + SMS / WhatsApp</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
              className={inputClass}
            >
              <option value="Normal">Normal</option>
              <option value="Important">Important</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Display Until</label>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
        </div>
        <div>
          <label className={labelClass}>Notice Message *</label>
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write the full circular or notice details..."
            className={inputClass}
          />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-[#12151C] cursor-pointer">
          <input
            type="checkbox"
            checked={pinned}
            onChange={(e) => setPinned(e.target.checked)}
            className="h-4 w-4 accent-[#0077F5]"
          />
          <span>Pin notice to top of school board</span>
        </label>
        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
          >
            Publish Announcement
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 10. SCHOOL OWNER / PARTNER & ADMIN ACCESS PROVISIONING MODAL (Enforces Additional Owner Seat Limit) */
type SchoolAssignableRole =
  | 'School Partner'
  | 'School Owner'
  | 'School Admin'
  | 'Accountant'
  | 'Receptionist';

const STAFF_ASSIGNABLE_PERMISSIONS: SchoolPermissionKey[] = [
  'academics',
  'students',
  'teachers',
  'attendance',
  'exams',
  'timetable',
  'fees',
  'expenses',
  'documents',
  'announcements',
  'reports',
  'branding',
  'staff-access',
];

const OWNER_PARTNER_ASSIGNABLE_ROLES: SchoolAssignableRole[] = [
  'School Partner',
  'School Owner',
  'School Admin',
  'Accountant',
  'Receptionist',
];

const ROLE_DEFAULT_PERMS: Record<SchoolAssignableRole, SchoolPermissionKey[]> = {
  'School Owner': [...STAFF_ASSIGNABLE_PERMISSIONS],
  'School Partner': [
    'academics',
    'students',
    'teachers',
    'attendance',
    'exams',
    'timetable',
    'fees',
    'expenses',
    'documents',
    'announcements',
    'reports',
    'branding',
  ],
  'School Admin': [...STAFF_ASSIGNABLE_PERMISSIONS],
  Accountant: ['fees', 'expenses', 'reports', 'documents', 'announcements'],
  Receptionist: ['students', 'documents', 'announcements', 'timetable'],
};

const ROLE_DEFAULT_DESIGNATION: Record<SchoolAssignableRole, string> = {
  'School Owner': 'Co-Owner / Managing Director',
  'School Partner': 'School Partner / Director',
  'School Admin': 'Campus Operations Admin',
  Accountant: 'Finance Admin / Senior Accountant',
  Receptionist: 'Admissions & Front Desk Officer',
};

export const StaffAccessModal: React.FC<{
  schoolId: string;
  schoolName?: string;
  students?: StudentRecord[];
  availableClasses?: string[];
  staffSeatsUsed?: number;
  maxStaffSeats?: number;
  existing?: PortalAccount | null;
  onClose: () => void;
  onSave: (
    data: Omit<PortalAccount, 'id' | 'createdAt' | 'lastLogin'> & {
      sendCredentialsEmail?: boolean;
    }
  ) => Promise<void> | void;
}> = ({
  schoolId,
  schoolName,
  staffSeatsUsed = 0,
  maxStaffSeats = 5,
  existing,
  onClose,
  onSave,
}) => {
  const initialRole: SchoolAssignableRole =
    existing &&
    OWNER_PARTNER_ASSIGNABLE_ROLES.includes(existing.role as SchoolAssignableRole)
      ? (existing.role as SchoolAssignableRole)
      : 'School Partner';

  const [role, setRole] = useState<SchoolAssignableRole>(initialRole);
  const [ownerAccessLevel, setOwnerAccessLevel] = useState<string>(
    existing?.ownerAccessLevel || (initialRole === 'School Owner' ? 'Co-Owner' : 'Partner')
  );
  const [fullName, setFullName] = useState(existing?.fullName ?? '');
  const [designation, setDesignation] = useState(
    existing?.designation ?? ROLE_DEFAULT_DESIGNATION[initialRole]
  );
  const [email, setEmail] = useState(existing?.email ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [password, setPassword] = useState(
    existing ? existing.password || '' : generateSecurePassword('OWN')
  );
  const [status, setStatus] = useState<'Active' | 'Suspended'>(existing?.status ?? 'Active');
  const [permissions, setPermissions] = useState<SchoolPermissionKey[]>(
    (existing?.permissions ?? ROLE_DEFAULT_PERMS[initialRole]).filter(
      (p) => (p as string) !== 'security'
    )
  );
  const [sendCredentialsEmail, setSendCredentialsEmail] = useState<boolean>(!existing);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const isStaffSeatLimitReached = !existing && staffSeatsUsed >= maxStaffSeats;

  const handleRoleSwitch = (nextRole: SchoolAssignableRole) => {
    setRole(nextRole);
    if (!existing) {
      setDesignation(ROLE_DEFAULT_DESIGNATION[nextRole]);
      setPermissions(ROLE_DEFAULT_PERMS[nextRole]);
      setOwnerAccessLevel(
        nextRole === 'School Owner'
          ? 'Co-Owner'
          : nextRole === 'School Partner'
          ? 'Partner'
          : nextRole === 'Accountant'
          ? 'Finance Admin'
          : 'Operations Admin'
      );
      setPassword(generateSecurePassword(nextRole.replace(/\s+/g, '').slice(0, 3).toUpperCase()));
    }
  };

  const togglePerm = (perm: SchoolPermissionKey) => {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleCopyCreds = () => {
    navigator.clipboard?.writeText(
      `DevNixEdu School Management Access (${role})\n${schoolName ? `School: ${schoolName}\n` : ''}Email: ${email}\nPassword: ${password || '(unchanged)'}`
    );
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('');
    if (isStaffSeatLimitReached) {
      setSaveError(
        `Additional School Owner / Partner limit reached (${staffSeatsUsed}/${maxStaffSeats} seats used). Suspend or remove an existing seat first.`
      );
      return;
    }
    if (!fullName.trim() || !email.trim()) {
      setSaveError('Full name and login email address are required.');
      return;
    }
    if (!existing && password.trim().length < 8) {
      setSaveError('Portal password must be at least 8 characters.');
      return;
    }
    if (existing && password.trim().length > 0 && password.trim().length < 8) {
      setSaveError('New password must be at least 8 characters, or leave blank to keep current password.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password: password.trim(),
        phone: phone.trim(),
        role,
        ownerAccessLevel,
        designation: designation.trim() || ROLE_DEFAULT_DESIGNATION[role],
        schoolId,
        status,
        permissions,
        assignedClasses: [],
        sendCredentialsEmail,
      });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save owner/partner account.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminModalShell
      badge="School Owner & Partner Access Control"
      icon={KeyRound}
      title={existing ? `Edit Owner / Admin Access · ${existing.fullName}` : 'Add School Owner / Partner'}
      subtitle={
        schoolName
          ? `Authorize additional School Owner/Partner/Admin access for ${schoolName} (${staffSeatsUsed}/${maxStaffSeats} additional seats used beyond Primary Owner).`
          : 'Authorize additional School Owners, Partners, or Administrative Staff.'
      }
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {saveError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        <div className="rounded-xl border border-[#DCE7F9] bg-[#F4F8FF] px-3.5 py-2.5 text-[11px] font-medium text-[#1E3A5F]">
          This section manages <strong>School Owner, Partner &amp; Admin</strong> seats (up to {maxStaffSeats} additional seats beyond the Primary Owner). Teachers are provisioned in <strong>Teachers &amp; Staff</strong>, and Students/Parents are managed in <strong>Students &amp; Admissions</strong>.
        </div>

        {isStaffSeatLimitReached && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Maximum of <strong>{maxStaffSeats}</strong> additional owner/partner seats reached ({staffSeatsUsed}/{maxStaffSeats} used). Suspend or remove an existing seat before adding another.
            </span>
          </div>
        )}

        {/* School Owner / Partner / Admin Roles Selector */}
        <div>
          <label className={labelClass}>Management Role</label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {OWNER_PARTNER_ASSIGNABLE_ROLES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleRoleSwitch(r)}
                className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                  role === r
                    ? 'border-[#0077F5] bg-[#0077F5]/10 text-[#0077F5]'
                    : 'border-[#D8E0EC] text-[#475569] hover:border-[#0077F5]/50'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Full Name *</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Bilal Ahmed"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Access Level</label>
            <select
              value={ownerAccessLevel}
              onChange={(e) => setOwnerAccessLevel(e.target.value)}
              className={inputClass}
            >
              <option value="Co-Owner">Co-Owner (Full School Access)</option>
              <option value="Partner">Partner (Executive Operations)</option>
              <option value="Operations Admin">Operations Admin</option>
              <option value="Finance Admin">Finance Admin</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Designation</label>
            <input
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Login Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@school.edu.pk"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Phone Number</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>
              {existing ? 'Reset Portal Password (optional)' : 'Portal Password *'}
            </label>
            <div className="flex gap-2">
              <input
                required={!existing}
                minLength={existing ? undefined : 8}
                placeholder={existing ? 'Leave blank to keep current password' : 'Minimum 8 characters'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (existing && e.target.value.trim().length >= 8) {
                    setSendCredentialsEmail(true);
                  }
                }}
                className={`${inputClass} font-mono`}
              />
              <button
                type="button"
                onClick={() => {
                  setPassword(generateSecurePassword(role.slice(0, 3).toUpperCase()));
                  setSendCredentialsEmail(true);
                }}
                className="shrink-0 rounded-xl border border-[#D8E0EC] px-3 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] cursor-pointer"
              >
                Generate
              </button>
            </div>
          </div>
          <div>
            <label className={labelClass}>Account Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'Active' | 'Suspended')}
              className={inputClass}
            >
              <option value="Active">Active (Login Enabled)</option>
              <option value="Suspended">Suspended (Access Blocked)</option>
            </select>
          </div>
        </div>

        {/* Module-Wise Permissions Matrix */}
        <div className="rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] p-3.5">
          <p className="text-xs font-bold text-[#12151C]">Module-Wise Access Control</p>
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STAFF_ASSIGNABLE_PERMISSIONS.map((perm) => (
              <label
                key={perm}
                className="flex items-center gap-2 text-xs font-medium text-[#12151C] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={permissions.includes(perm)}
                  onChange={() => togglePerm(perm)}
                  className="h-3.5 w-3.5 accent-[#0077F5]"
                />
                <span className="truncate">{PERMISSION_LABELS[perm]?.label || perm}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#0077F5]/25 bg-[#F0F7FF] px-4 py-3">
          <label className="flex items-start gap-2.5 text-xs text-[#12151C] cursor-pointer">
            <input
              type="checkbox"
              checked={sendCredentialsEmail}
              onChange={(e) => setSendCredentialsEmail(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[#0077F5]"
            />
            <div>
              <span className="inline-flex items-center gap-1.5 font-bold">
                <Mail className="h-3.5 w-3.5 text-[#0077F5]" />
                Send school portal login details via Gmail SMTP
              </span>
              <p className="mt-0.5 text-[11px] text-[#475569]">
                Emails {email.trim() || 'the user'} their school name ({schoolName || 'this school'}),
                assigned <span className="font-semibold">{role}</span> portal role, email, and{' '}
                {password.trim() ? 'password' : 'login link'}.
              </p>
            </div>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            onClick={handleCopyCreds}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E0EC] px-3.5 py-2 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied Credentials' : 'Copy Login Details'}</span>
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || isStaffSeatLimitReached}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" />
              <span>
                {saving
                  ? 'Saving & Sending Email…'
                  : existing
                  ? 'Update Access'
                  : `Create ${role} & Email Login`}
              </span>
            </button>
          </div>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 11. SCHOOL ADMIN TEACHER CLASS ACCESS & DAILY PERIOD TIMETABLE MANAGER MODAL */
export interface TeacherScheduleTarget {
  teacherName: string;
  teacherEmail?: string;
  teacherPhone?: string;
  subject?: string;
  accountId?: string;
  teacherRecordId?: string;
  initialAssignedClasses: string[];
}

export const TeacherScheduleAccessModal: React.FC<{
  schoolId: string;
  target: TeacherScheduleTarget;
  availableClasses: string[];
  allSchoolSlots: TimetableSlot[];
  onClose: () => void;
  onSave: (payload: {
    assignedClasses: string[];
    slots: Omit<TimetableSlot, 'id'>[];
  }) => void;
}> = ({ schoolId, target, availableClasses, allSchoolSlots, onClose, onSave }) => {
  const normalizedTargetName = target.teacherName.trim().toLowerCase();

  const [assignedClasses, setAssignedClasses] = useState<string[]>(target.initialAssignedClasses);
  const [slots, setSlots] = useState<Omit<TimetableSlot, 'id'>[]>(() =>
    allSchoolSlots
      .filter((s) => s.teacherName.trim().toLowerCase() === normalizedTargetName)
      .map(({ id: _id, ...rest }) => ({ ...rest, day: 'Daily', slotType: rest.slotType || 'Period' }))
  );

  const [period, setPeriod] = useState<number>(Math.max(1, slots.length + 1));
  const [startTime, setStartTime] = useState<string>('08:00');
  const [endTime, setEndTime] = useState<string>('08:45');
  const [className, setClassName] = useState<string>(
    target.initialAssignedClasses[0] || availableClasses[0] || ''
  );
  const [section, setSection] = useState<string>('A');
  const [subject, setSubject] = useState<string>(target.subject || 'Mathematics');
  const [room, setRoom] = useState<string>('Room 101');
  const [slotError, setSlotError] = useState<string | null>(null);

  const toggleClassAccess = (cls: string) => {
    setAssignedClasses((prev) => {
      const next = prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls];
      if (!prev.includes(cls) && !className) {
        setClassName(cls);
      }
      return next;
    });
  };

  const handleAddSlot = () => {
    setSlotError(null);
    if (!className || !subject.trim()) {
      setSlotError('Select a class and enter subject name before adding a period.');
      return;
    }

    const teacherSelfConflict = slots.find((s) => s.period === period);
    if (teacherSelfConflict) {
      setSlotError(
        `${target.teacherName} is already scheduled in Period ${period} (${teacherSelfConflict.className}-${teacherSelfConflict.section}).`
      );
      return;
    }

    const classConflict = allSchoolSlots.find(
      (s) =>
        s.teacherName.trim().toLowerCase() !== normalizedTargetName &&
        s.slotType !== 'Break' &&
        s.period === period &&
        s.className === className &&
        s.section === section
    );
    if (classConflict) {
      setSlotError(
        `${className}-${section} already has ${classConflict.subject} with ${classConflict.teacherName} in Period ${period}.`
      );
      return;
    }

    if (!assignedClasses.includes(className)) {
      setAssignedClasses((prev) => [...prev, className]);
    }

    setSlots((prev) => [
      ...prev,
      {
        schoolId,
        className,
        section,
        day: 'Daily',
        period,
        slotType: 'Period',
        timeRange: `${startTime} – ${endTime}`,
        subject: subject.trim(),
        teacherName: target.teacherName,
        room: room.trim() || 'Room 101',
      },
    ]);
    setPeriod((p) => Math.min(15, p + 1));
  };

  const handleRemoveSlot = (index: number) => {
    setSlots((prev) => prev.filter((_, i) => i !== index));
  };

  const sortedSlots = [...slots].sort((a, b) => a.period - b.period);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ assignedClasses, slots });
  };

  return (
    <AdminModalShell
      badge="School Admin · Faculty Assignment"
      icon={Clock}
      title={`Classes & Daily Schedule — ${target.teacherName}`}
      subtitle="Assign which classes this teacher manages and build their daily period timetable."
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <ModalSectionCard title="1. Teacher Class Access Scope" icon={BookOpen}>
          <p className="mb-3 text-xs text-[#64748B]">
            This teacher will ONLY view and manage Attendance, Students, Exams &amp; Report Cards for the classes selected below.
          </p>
          {availableClasses.length === 0 ? (
            <p className="text-xs font-medium text-amber-700">
              No school classes defined yet. Add classes under &ldquo;Classes, Subjects &amp; Promo&rdquo; first.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {availableClasses.map((cls) => {
                const active = assignedClasses.includes(cls);
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => toggleClassAccess(cls)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0077F5] bg-[#0077F5] text-white shadow-sm'
                        : 'border-[#D8E0EC] bg-white text-[#475569] hover:border-[#0077F5]'
                    }`}
                  >
                    {active && <Check className="h-3.5 w-3.5" />}
                    <span>{cls}</span>
                  </button>
                );
              })}
            </div>
          )}
          <p className="mt-2.5 text-[11px] text-[#64748B]">
            Selected Access:{' '}
            <span className="font-bold text-[#12151C]">
              {assignedClasses.length > 0 ? assignedClasses.join(', ') : 'None (0 classes)'}
            </span>
          </p>
        </ModalSectionCard>

        <ModalSectionCard title="2. Daily Class Periods (Period, Time & Room)" icon={Calendar}>
          <p className="mb-3 text-xs text-[#64748B]">
            Add daily periods for this teacher. Scheduling a period automatically grants access to that class.
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <label className={labelClass}>Period #</label>
              <input
                type="number"
                min={1}
                max={15}
                value={period}
                onChange={(e) => setPeriod(Math.max(1, Number(e.target.value) || 1))}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClass}>Start Time</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClass}>End Time</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClass}>Class</label>
              <select
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className={inputClass}
              >
                {availableClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Section</label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className={inputClass}
              >
                {['A', 'B', 'C'].map((s) => (
                  <option key={s} value={s}>
                    Sec {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Room</label>
              <input
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="Room 101"
                className={inputClass}
              />
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-end gap-2.5">
            <div className="min-w-[200px] flex-1">
              <label className={labelClass}>Subject Name</label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Mathematics"
                className={inputClass}
              />
            </div>
            <button
              type="button"
              onClick={handleAddSlot}
              className="inline-flex h-[42px] items-center gap-1.5 rounded-xl bg-[#12151C] px-4 text-xs font-semibold text-white hover:bg-[#1E2430] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add Daily Period</span>
            </button>
          </div>

          {slotError && (
            <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{slotError}</span>
            </div>
          )}

          {/* Teacher's Scheduled Slots Table */}
          <div className="mt-3.5 overflow-x-auto rounded-xl border border-[#E2E8F2] bg-white">
            <table className="w-full min-w-[500px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5EAF2] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  <th className="px-3 py-2">Period</th>
                  <th className="px-3 py-2">Timing</th>
                  <th className="px-3 py-2">Class</th>
                  <th className="px-3 py-2">Subject</th>
                  <th className="px-3 py-2">Room</th>
                  <th className="px-3 py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7]">
                {sortedSlots.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-xs text-[#64748B]">
                      No daily periods scheduled yet for {target.teacherName}. Add a slot above.
                    </td>
                  </tr>
                ) : (
                  sortedSlots.map((slot, idx) => {
                    const realIdx = slots.findIndex(
                      (s) =>
                        s.period === slot.period &&
                        s.className === slot.className &&
                        s.section === slot.section
                    );
                    return (
                      <tr key={`${slot.period}-${slot.className}-${idx}`} className="hover:bg-[#F8FAFC]">
                        <td className="px-3 py-2 font-bold text-[#0077F5] tabular-nums">
                          Period {slot.period}
                        </td>
                        <td className="px-3 py-2 tabular-nums text-[#334155]">
                          {slot.timeRange}
                        </td>
                        <td className="px-3 py-2 font-semibold text-[#12151C]">
                          {slot.className} - {slot.section}
                        </td>
                        <td className="px-3 py-2 text-[#475569]">{slot.subject}</td>
                        <td className="px-3 py-2 text-[#64748B]">{slot.room}</td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveSlot(realIdx)}
                            className="rounded-lg p-1 text-rose-500 hover:bg-rose-50 cursor-pointer"
                            title="Remove draft slot"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </ModalSectionCard>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5EAF2] pt-4">
          <p className="text-xs text-[#64748B]">
            Syncs live with <span className="font-semibold text-[#12151C]">{target.teacherName}</span>&apos;s Teacher Portal &amp; Daily Timetable.
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>Save Class Access &amp; Schedule</span>
            </button>
          </div>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 12. PARTIAL / MULTIPLE FEE PAYMENT & INSTALLMENT HISTORY MODAL */
export const RecordFeePaymentModal: React.FC<{
  fee: FeeRecord;
  fetchPayments: (feeId: string) => Promise<FeePaymentEntry[]>;
  onRecordPayment: (
    feeId: string,
    payload: {
      amountPKR: number;
      paymentMethod: 'Cash' | 'Bank Transfer' | 'Online';
      referenceNo?: string;
      notes?: string;
      paymentDate?: string;
      idempotencyKey: string;
    }
  ) => Promise<void>;
  onClose: () => void;
}> = ({ fee, fetchPayments, onRecordPayment, onClose }) => {
  const netPayable = Math.max(
    0,
    fee.totalFee - (fee.discountPKR || 0) + (fee.lateFinePKR || 0)
  );
  const remaining = Math.max(0, fee.dueAmount);

  const [amountPKR, setAmountPKR] = useState(String(remaining > 0 ? remaining : 0));
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Bank Transfer' | 'Online'>(
    fee.paymentMethod || 'Cash'
  );
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayISO());
  const [history, setHistory] = useState<FeePaymentEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoadingHistory(true);
    fetchPayments(fee.id)
      .then((rows) => {
        if (active) setHistory(rows);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, [fee.id, fetchPayments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const amt = Number(amountPKR);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Enter a valid payment amount greater than 0.');
      return;
    }
    if (amt > remaining) {
      setError(`Overpayment is not allowed. Maximum remaining balance is ${formatPKR(remaining)}.`);
      return;
    }
    setSaving(true);
    try {
      const idempotencyKey = `pay-${fee.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      await onRecordPayment(fee.id, {
        amountPKR: amt,
        paymentMethod,
        referenceNo: referenceNo.trim() || undefined,
        notes: notes.trim() || undefined,
        paymentDate,
        idempotencyKey,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record fee payment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminModalShell
      badge="Fee Installments & Payment History"
      icon={CreditCard}
      title={`Fee Payment · ${fee.studentName}`}
      subtitle={`${fee.receiptNo} · ${fee.className} · ${fee.month}`}
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-3.5 text-center">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Net Total</p>
            <p className="mt-1 text-sm font-bold text-[#12151C] tabular-nums">{formatPKR(netPayable)}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Paid So Far</p>
            <p className="mt-1 text-sm font-bold text-emerald-700 tabular-nums">{formatPKR(fee.paidAmount)}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">Remaining</p>
            <p className="mt-1 text-sm font-bold text-rose-700 tabular-nums">{formatPKR(remaining)}</p>
          </div>
        </div>

        {remaining > 0 ? (
          <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-[#E2E8F2] bg-white p-4">
            <p className="text-xs font-bold text-[#12151C]">Record Full or Partial Installment</p>
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Amount Received (PKR) *</label>
                <input
                  type="number"
                  min={1}
                  max={remaining}
                  step="any"
                  required
                  value={amountPKR}
                  onChange={(e) => setAmountPKR(e.target.value)}
                  className={`${inputClass} tabular-nums font-semibold`}
                />
              </div>
              <div>
                <label className={labelClass}>Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as 'Cash' | 'Bank Transfer' | 'Online')
                  }
                  className={inputClass}
                >
                  <option value="Cash">Cash Counter</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Online">Online / Mobile Banking</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Payment Date</label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClass}>Reference / Slip No</label>
                <input
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="Optional bank/receipt ref"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Notes (Optional)</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., First installment paid by father"
                  className={inputClass}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="rounded-xl border border-[#D8E0EC] px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#0077F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0065D1] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Recording...' : `Record ${formatPKR(Number(amountPKR) || 0)}`}
              </button>
            </div>
          </form>
        ) : (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            This invoice is completely settled (PKR 0 remaining).
          </div>
        )}

        <div className="rounded-xl border border-[#E2E8F2] bg-white p-4">
          <p className="mb-2 text-xs font-bold text-[#12151C]">
            Payment History ({history.length})
          </p>
          {loadingHistory ? (
            <p className="text-xs text-[#64748B]">Loading payment ledger...</p>
          ) : history.length === 0 ? (
            <p className="text-xs text-[#64748B]">No installment transactions recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#F1F5F9] text-xs">
              {history.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-semibold text-[#12151C] tabular-nums">
                      {formatPKR(p.amountPKR)} · {p.paymentMethod}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {p.paymentDate}
                      {p.referenceNo ? ` · Ref: ${p.referenceNo}` : ''}
                      {p.recordedByName ? ` · By ${p.recordedByName}` : ''}
                    </p>
                  </div>
                  {p.notes && (
                    <span className="max-w-[160px] truncate text-[11px] text-[#475569]">
                      {p.notes}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminModalShell>
  );
};
