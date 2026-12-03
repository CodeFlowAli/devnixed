import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  FileText,
  History,
  IdCard,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  formatPKR,
  getTodayISO,
  usePlatformStore,
} from '../../context/PlatformStoreContext';
import { BreakScheduleEntry, SchoolBranding } from '../../types';
import { downloadSchoolProfileCardPng } from '../../utils/pvcCardExporter';
import {
  buildStaffIdCardItem,
  buildStudentIdCardItem,
  buildTeacherIdCardItem,
  CertificateType,
  PrintableDocPayload,
} from './PrintableDocumentModal';

const inputClass =
  'w-full rounded-xl border border-[#D8E0EC] bg-white px-3.5 py-2.5 text-sm text-[#12151C] placeholder:text-slate-400 focus:border-[#0077F5] focus:outline-none focus:ring-2 focus:ring-[#0077F5]/15';
const labelClass = 'mb-1.5 block text-xs font-semibold text-[#12151C]';

/* ============================================================================
   1. SCHOOL PROFILE & DOCUMENT BRANDING SETTINGS (Sections 3 & 20)
   ============================================================================ */
export const SchoolBrandingSettingsView: React.FC<{
  schoolId: string;
  onToast: (msg: string) => void;
}> = ({ schoolId, onToast }) => {
  const store = usePlatformStore();
  const initial = store.getSchoolBranding(schoolId);
  const [form, setForm] = useState<SchoolBranding>(initial);

  const [downloadingCard, setDownloadingCard] = useState(false);

  useEffect(() => {
    setForm(store.getSchoolBranding(schoolId));
  }, [schoolId, store.brandings]);

  const resizeImageAsPng = (
    file: File,
    maxSide: number,
    onDone: (dataUrl: string) => void
  ) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          onDone(canvas.toDataURL('image/png'));
        } else {
          onDone(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    resizeImageAsPng(file, 280, (dataUrl) => {
      setForm((prev) => ({ ...prev, logoUrl: dataUrl }));
    });
    e.target.value = '';
  };

  const handleStampFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    resizeImageAsPng(file, 260, (dataUrl) => {
      setForm((prev) => ({ ...prev, stampUrl: dataUrl }));
    });
    e.target.value = '';
  };

  const breakRows: BreakScheduleEntry[] = form.breakSchedule || [];

  const handleAddBreakRow = () => {
    setForm((prev) => ({
      ...prev,
      breakSchedule: [
        ...(prev.breakSchedule || []),
        { label: 'Recess Break', startTime: '10:30 AM', endTime: '10:55 AM' },
      ],
    }));
  };

  const handleUpdateBreakRow = (
    idx: number,
    field: keyof BreakScheduleEntry,
    value: string
  ) => {
    setForm((prev) => ({
      ...prev,
      breakSchedule: (prev.breakSchedule || []).map((row, i) =>
        i === idx ? { ...row, [field]: value } : row
      ),
    }));
  };

  const handleRemoveBreakRow = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      breakSchedule: (prev.breakSchedule || []).filter((_, i) => i !== idx),
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    store.updateSchoolBranding(schoolId, form);
    onToast('Saved school branding — updated across Report Cards, Receipts, ID Cards & Certificates');
  };

  const handleDownloadProfileCard = async () => {
    setDownloadingCard(true);
    try {
      await downloadSchoolProfileCardPng(form);
      onToast('Downloaded official School Profile Card (PNG)');
    } finally {
      setDownloadingCard(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0077F5]">School Identity & Document Engine</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
            School Profile & Document Branding
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Configure official school name, logo, principal signature, stamp seal, footer, timings,
            and grading rules. Automatically applied to every generated PDF and PVC ID card.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-2xl border border-[#E2E8F2] bg-white p-6 xl:col-span-8"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* School Logo Upload */}
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-4">
              <div className="flex items-center gap-3.5">
                {form.logoUrl ? (
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#D8E0EC] bg-white p-1">
                    <img
                      src={form.logoUrl}
                      alt={form.schoolName}
                      className="h-full w-full object-contain rounded-lg"
                    />
                  </div>
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#12151C] font-display text-sm font-extrabold text-white">
                    {form.logoText || 'SCH'}
                  </div>
                )}
                <div>
                  <p className="text-xs font-bold text-[#12151C]">Official School Logo Image</p>
                  <p className="text-[11px] text-[#64748B]">
                    Displayed on all PVC Student/Teacher ID Cards, Report Cards, Receipts &amp; PDFs.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{form.logoUrl ? 'Change Logo' : 'Upload Logo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoFileChange}
                    className="hidden"
                  />
                </label>
                {form.logoUrl && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, logoUrl: undefined })}
                    className="rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            {/* Official School Stamp Upload */}
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-4">
              <div className="flex items-center gap-3.5">
                {form.stampUrl ? (
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#D8E0EC] bg-white p-1">
                    <img
                      src={form.stampUrl}
                      alt="Official School Stamp"
                      className="h-full w-full object-contain rounded-lg"
                    />
                  </div>
                ) : (
                  <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full border-2 border-dashed border-[#0077F5]/60 bg-white text-center">
                    <ShieldCheck className="h-4 w-4 text-[#0077F5]" />
                    <span className="text-[7px] font-bold uppercase text-[#64748B]">Stamp</span>
                  </div>
                )}
                <div>
                  <p className="text-xs font-bold text-[#12151C]">Official School Stamp Image</p>
                  <p className="text-[11px] text-[#64748B]">
                    Transparent PNG recommended. Stamped onto Certificates, Report Cards, Receipts &amp; PVC ID Cards.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#12151C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E2432] cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{form.stampUrl ? 'Change Stamp' : 'Upload Stamp'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleStampFileChange}
                    className="hidden"
                  />
                </label>
                {form.stampUrl && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, stampUrl: undefined })}
                    className="rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>Official School Name</label>
              <input
                required
                value={form.schoolName}
                onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>School Tagline / Motto</label>
              <input
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Logo Monogram (2–4 chars)</label>
              <input
                maxLength={4}
                value={form.logoText}
                onChange={(e) => setForm({ ...form, logoText: e.target.value.toUpperCase() })}
                className={`${inputClass} font-display font-bold uppercase`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Campus Address</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Contact Number</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Official Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>School Website URL</label>
              <input
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Registration / Board Number</label>
              <input
                value={form.registrationNo}
                onChange={(e) => setForm({ ...form, registrationNo: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass}>Principal Full Name</label>
              <input
                value={form.principalName}
                onChange={(e) => setForm({ ...form, principalName: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Principal Signature Text</label>
              <input
                value={form.principalSignature}
                onChange={(e) => setForm({ ...form, principalSignature: e.target.value })}
                className={`${inputClass} italic`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Official School Stamp Label</label>
              <input
                value={form.stampLabel}
                onChange={(e) => setForm({ ...form, stampLabel: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>PDF Document Footer Notice</label>
              <input
                value={form.footerNote || ''}
                onChange={(e) => setForm({ ...form, footerNote: e.target.value })}
                placeholder={`Official verified institutional document issued by ${form.schoolName}.`}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Active Academic Session</label>
              <input
                value={form.academicSession}
                onChange={(e) => setForm({ ...form, academicSession: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>School Timings</label>
              <input
                value={form.schoolTimings}
                onChange={(e) => setForm({ ...form, schoolTimings: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Working Days</label>
              <input
                value={form.workingDays}
                onChange={(e) => setForm({ ...form, workingDays: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Campus Dismissal / Off-Time</label>
              <input
                value={form.dismissalTime || '01:45 PM'}
                onChange={(e) => setForm({ ...form, dismissalTime: e.target.value })}
                placeholder="e.g., 01:45 PM"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Minimum Passing Percentage (%)</label>
              <input
                type="number"
                min={25}
                max={60}
                value={form.passingPercentage}
                onChange={(e) =>
                  setForm({ ...form, passingPercentage: Math.max(25, Number(e.target.value) || 40) })
                }
                className={`${inputClass} tabular-nums`}
              />
            </div>

            {/* Break Schedule Editor */}
            <div className="sm:col-span-2 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#12151C]">Daily Break Schedule</p>
                  <p className="text-[11px] text-[#64748B]">
                    Displayed on Daily Period Timetables across Admin, Teacher, Parent &amp; Student portals.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddBreakRow}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8E0EC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Break</span>
                </button>
              </div>
              {breakRows.length === 0 ? (
                <p className="text-xs text-[#64748B]">No break intervals configured.</p>
              ) : (
                <div className="space-y-2">
                  {breakRows.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-center">
                      <input
                        value={row.label}
                        onChange={(e) => handleUpdateBreakRow(idx, 'label', e.target.value)}
                        placeholder="Break Label (e.g., Morning Break)"
                        className={`${inputClass} sm:col-span-5`}
                      />
                      <input
                        value={row.startTime}
                        onChange={(e) => handleUpdateBreakRow(idx, 'startTime', e.target.value)}
                        placeholder="Start (10:30 AM)"
                        className={`${inputClass} sm:col-span-3`}
                      />
                      <input
                        value={row.endTime}
                        onChange={(e) => handleUpdateBreakRow(idx, 'endTime', e.target.value)}
                        placeholder="End (10:55 AM)"
                        className={`${inputClass} sm:col-span-3`}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveBreakRow(idx)}
                        className="rounded-lg border border-rose-200 bg-white px-2.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer sm:col-span-1"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end border-t border-[#E5EAF2] pt-4">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>Save Branding & Settings</span>
            </button>
          </div>
        </form>

        {/* Live Document Letterhead, Stamp & Footer Preview */}
        <div className="space-y-4 xl:col-span-4">
          <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0077F5]">
              Live PDF Header, Stamp &amp; Footer Preview
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Appears automatically on all Report Cards, Receipts, PVC ID Cards &amp; Certificates
            </p>

            <div className="mt-4 overflow-hidden rounded-xl border border-[#D8E0EC] bg-white">
              <div className="bg-[#12151C] p-3.5 text-white">
                <div className="flex items-center gap-3">
                  {form.logoUrl ? (
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-white p-1">
                      <img
                        src={form.logoUrl}
                        alt={form.schoolName}
                        className="h-full w-full object-contain rounded"
                      />
                    </div>
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0077F5] font-display text-xs font-extrabold text-white">
                      {form.logoText || 'SCH'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-extrabold text-white">
                      {form.schoolName}
                    </p>
                    <p className="truncate text-[10px] text-[#93C5FD]">{form.tagline}</p>
                    <p className="truncate text-[9.5px] text-white/75">{form.address}</p>
                  </div>
                </div>
              </div>
              <div className="h-1 bg-[#0077F5]" />
              <div className="p-3.5">
                <div className="flex items-center justify-between text-[10px] text-[#64748B]">
                  <span>Reg: {form.registrationNo}</span>
                  <span>Session: {form.academicSession}</span>
                </div>
                <div className="mt-4 flex items-end justify-between border-t border-[#E2E8F2] pt-3">
                  {form.stampUrl ? (
                    <img
                      src={form.stampUrl}
                      alt="Official School Stamp"
                      className="h-14 w-14 object-contain -rotate-6"
                    />
                  ) : (
                    <div className="flex h-13 w-13 flex-col items-center justify-center rounded-full border-2 border-dashed border-[#0077F5]/70 bg-[#0077F5]/[0.05] p-1 text-center -rotate-6">
                      <ShieldCheck className="h-3 w-3 text-[#0077F5]" />
                      <span className="line-clamp-2 text-[5px] font-extrabold uppercase leading-tight text-[#12151C]">
                        {form.schoolName}
                      </span>
                    </div>
                  )}
                  <div className="text-right">
                    <p className="font-display text-sm italic font-bold text-[#12151C]">
                      {form.principalSignature}
                    </p>
                    <p className="text-[10px] font-semibold text-[#475569]">{form.principalName}</p>
                  </div>
                </div>
              </div>
              <div className="border-t border-[#E2E8F2] bg-[#F6F8FC] px-3.5 py-2 text-[9px] text-[#64748B]">
                <p className="truncate font-semibold text-[#12151C]">
                  {form.schoolName} · {form.phone}
                </p>
                <p className="truncate">
                  {form.footerNote || `Official document issued by ${form.schoolName}`}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 text-xs text-[#475569]">
              <div className="flex justify-between">
                <span>School Timings</span>
                <span className="font-semibold text-[#12151C]">{form.schoolTimings}</span>
              </div>
              <div className="flex justify-between">
                <span>Campus Dismissal</span>
                <span className="font-semibold text-[#12151C]">{form.dismissalTime || '01:45 PM'}</span>
              </div>
              <div className="flex justify-between">
                <span>Working Days</span>
                <span className="font-semibold text-[#12151C]">{form.workingDays}</span>
              </div>
              <div className="flex justify-between">
                <span>Passing Threshold</span>
                <span className="font-semibold tabular-nums text-[#0077F5]">
                  {form.passingPercentage}%
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={downloadingCard}
              onClick={handleDownloadProfileCard}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#12151C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E2432] disabled:opacity-60 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                {downloadingCard ? 'Generating PNG...' : 'Download School Profile Card (PNG)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. ACADEMIC MANAGEMENT (Section 4: Classes, Subjects, Sessions & Promotion)
   ============================================================================ */
export const AcademicsAdvancedView: React.FC<{
  schoolId: string;
  onOpenClassModal: () => void;
  onToast: (msg: string) => void;
}> = ({ schoolId, onOpenClassModal, onToast }) => {
  const store = usePlatformStore();
  const [tab, setTab] = useState<'classes' | 'subjects' | 'sessions' | 'promotion'>('classes');

  const schoolClasses = useMemo(
    () => store.classes.filter((c) => c.schoolId === schoolId),
    [store.classes, schoolId]
  );
  const schoolSubjects = useMemo(
    () => store.subjects.filter((s) => s.schoolId === schoolId),
    [store.subjects, schoolId]
  );
  const schoolSessions = useMemo(
    () => store.sessions.filter((s) => s.schoolId === schoolId),
    [store.sessions, schoolId]
  );
  const schoolTeachers = useMemo(
    () => store.teachers.filter((t) => t.schoolId === schoolId),
    [store.teachers, schoolId]
  );
  const schoolStudents = useMemo(
    () => store.students.filter((s) => s.schoolId === schoolId && (s.status ?? 'Active') === 'Active'),
    [store.students, schoolId]
  );

  const schoolClassNames = useMemo(
    () =>
      Array.from(new Set(schoolClasses.map((c) => c.className))).sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true })
      ),
    [schoolClasses]
  );

  // Add Subject form
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subType, setSubType] = useState<'Core' | 'Elective' | 'Lab'>('Core');
  const [subClass, setSubClass] = useState(schoolClassNames[0] || '');
  const [subTeacher, setSubTeacher] = useState(schoolTeachers[0]?.name || 'Assigned Faculty');

  // Add Session form
  const [sesName, setSesName] = useState('2027–2028');
  const [sesStart, setSesStart] = useState('2027-04-01');
  const [sesEnd, setSesEnd] = useState('2028-03-31');

  // Promotion form
  const [fromClass, setFromClass] = useState(schoolClassNames[0] || '');
  const [toClass, setToClass] = useState(schoolClassNames[1] || 'Graduated / Alumni');
  const [promoSession, setPromoSession] = useState(
    schoolSessions.find((s) => s.status === 'Upcoming')?.name || '2027–2028'
  );

  useEffect(() => {
    if (schoolClassNames.length > 0 && !schoolClassNames.includes(subClass)) {
      setSubClass(schoolClassNames[0]);
    }
    if (schoolClassNames.length > 0 && !schoolClassNames.includes(fromClass)) {
      setFromClass(schoolClassNames[0]);
    }
    if (
      schoolClassNames.length > 1 &&
      !schoolClassNames.includes(toClass) &&
      toClass !== 'Graduated / Alumni'
    ) {
      setToClass(schoolClassNames[1]);
    }
  }, [schoolClassNames, subClass, fromClass, toClass]);

  const eligibleForPromotion = schoolStudents.filter((s) => s.className === fromClass);

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subCode.trim() || !subName.trim()) return;
    store.addSubject({
      schoolId,
      code: subCode.trim().toUpperCase(),
      name: subName.trim(),
      type: subType,
      className: subClass,
      teacherName: subTeacher,
    });
    setSubCode('');
    setSubName('');
    onToast(`Added subject ${subName.trim()} to ${subClass}`);
  };

  const handleAddSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesName.trim()) return;
    store.addSession({
      schoolId,
      name: sesName.trim(),
      startDate: sesStart,
      endDate: sesEnd,
      status: 'Upcoming',
    });
    onToast(`Created academic session ${sesName.trim()}`);
  };

  const handlePromote = () => {
    if (fromClass === toClass) {
      onToast('Select a different target class for student promotion');
      return;
    }
    const count = store.promoteClassStudents(schoolId, fromClass, toClass, promoSession);
    if (count === 0) {
      onToast(`No active students currently enrolled in ${fromClass}`);
    } else {
      onToast(`Promoted ${count} students from ${fromClass} to ${toClass} (${promoSession}) — prior records preserved`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0077F5]">Academic Structure & Progression</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
            Classes, Subjects, Sessions & Promotion
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Manage classes, sections, subject allocations, academic years, and annual student
            promotion with complete historical continuity.
          </p>
        </div>
        {tab === 'classes' && (
          <button
            type="button"
            onClick={onOpenClassModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Class & Section</span>
          </button>
        )}
      </div>

      {/* Module Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1 w-fit">
        {(
          [
            { id: 'classes', label: `Classes & Sections (${schoolClasses.length})` },
            { id: 'subjects', label: `Subjects Catalog (${schoolSubjects.length})` },
            { id: 'sessions', label: `Academic Sessions (${schoolSessions.length})` },
            { id: 'promotion', label: 'Student Promotion' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === t.id ? 'bg-[#12151C] text-white' : 'text-[#475569] hover:text-[#12151C]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: CLASSES & SECTIONS */}
      {tab === 'classes' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {schoolClasses.map((cls) => (
            <div
              key={cls.id}
              className="rounded-2xl border border-[#E2E8F2] bg-white p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#12151C]">
                      {cls.className} · Section {cls.section}
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      {cls.room} · Teacher: {cls.classTeacher}
                    </p>
                  </div>
                  <span className="font-display text-sm font-bold text-[#0077F5] tabular-nums">
                    {cls.studentCount} students
                  </span>
                </div>
                {cls.description && (
                  <p className="mt-2 text-xs text-[#475569]">{cls.description}</p>
                )}
                <div className="mt-3.5 border-t border-[#F1F5F9] pt-3">
                  <p className="text-[11px] font-semibold text-[#64748B]">Assigned Subjects</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#12151C]">
                    {cls.subjects.join(' · ')}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: SUBJECTS CATALOG */}
      {tab === 'subjects' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddSubject}
            className="space-y-4 rounded-2xl border border-[#E2E8F2] bg-white p-5 lg:col-span-4 h-fit"
          >
            <h3 className="font-display text-base font-bold text-[#12151C]">Add New Subject</h3>
            <div>
              <label className={labelClass}>Subject Code *</label>
              <input
                required
                value={subCode}
                onChange={(e) => setSubCode(e.target.value)}
                placeholder="e.g., PHY-10"
                className={`${inputClass} font-mono uppercase`}
              />
            </div>
            <div>
              <label className={labelClass}>Subject Name *</label>
              <input
                required
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="e.g., Physics"
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Type</label>
                <select
                  value={subType}
                  onChange={(e) => setSubType(e.target.value as 'Core' | 'Elective' | 'Lab')}
                  className={inputClass}
                >
                  <option value="Core">Core</option>
                  <option value="Elective">Elective</option>
                  <option value="Lab">Lab</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Class</label>
                <select
                  value={subClass}
                  onChange={(e) => setSubClass(e.target.value)}
                  className={inputClass}
                >
                  {schoolClassNames.length === 0 ? (
                    <option value="">Add a class first</option>
                  ) : (
                    schoolClassNames.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>
            <div>
              <label className={labelClass}>Assigned Teacher</label>
              <select
                value={subTeacher}
                onChange={(e) => setSubTeacher(e.target.value)}
                className={inputClass}
              >
                {schoolTeachers.map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name} ({t.subject})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={!subClass}
              className="w-full rounded-xl bg-[#0077F5] py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] disabled:opacity-50 cursor-pointer"
            >
              Add Subject to Curriculum
            </button>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white lg:col-span-8">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Subject Name</th>
                  <th className="px-4 py-3 font-semibold">Class</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Teacher</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {schoolSubjects.map((sub) => (
                  <tr key={sub.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0077F5]">
                      {sub.code}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#12151C]">{sub.name}</td>
                    <td className="px-4 py-3 text-xs text-[#475569]">{sub.className}</td>
                    <td className="px-4 py-3 text-xs font-medium text-[#12151C]">{sub.type}</td>
                    <td className="px-4 py-3 text-xs text-[#475569]">{sub.teacherName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ACADEMIC SESSIONS */}
      {tab === 'sessions' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddSession}
            className="space-y-4 rounded-2xl border border-[#E2E8F2] bg-white p-5 lg:col-span-4 h-fit"
          >
            <h3 className="font-display text-base font-bold text-[#12151C]">Create Academic Year</h3>
            <div>
              <label className={labelClass}>Session Name *</label>
              <input
                required
                value={sesName}
                onChange={(e) => setSesName(e.target.value)}
                placeholder="e.g., 2027–2028"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Start Date</label>
              <input
                type="date"
                value={sesStart}
                onChange={(e) => setSesStart(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClass}>End Date</label>
              <input
                type="date"
                value={sesEnd}
                onChange={(e) => setSesEnd(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0077F5] py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
            >
              Create Session
            </button>
          </form>

          <div className="space-y-3 lg:col-span-8">
            {schoolSessions.map((ses) => (
              <div
                key={ses.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8F2] bg-white p-5"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <h4 className="font-display text-base font-bold text-[#12151C]">
                      Academic Session {ses.name}
                    </h4>
                    <span
                      className={`text-xs font-bold ${
                        ses.status === 'Active'
                          ? 'text-[#16A34A]'
                          : ses.status === 'Upcoming'
                          ? 'text-[#0077F5]'
                          : 'text-[#64748B]'
                      }`}
                    >
                      · {ses.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                    Duration: {ses.startDate} to {ses.endDate}
                  </p>
                </div>
                {ses.status !== 'Active' ? (
                  <button
                    type="button"
                    onClick={() => {
                      store.activateSession(schoolId, ses.id);
                      onToast(`Activated Academic Session ${ses.name}`);
                    }}
                    className="rounded-xl bg-[#12151C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E2432] cursor-pointer"
                  >
                    Set as Active Session
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
                    <CheckCircle2 className="h-4 w-4" />
                    Current Active Year
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: STUDENT PROMOTION ENGINE */}
      {tab === 'promotion' && (
        <div className="rounded-2xl border border-[#E2E8F2] bg-white p-6 space-y-5">
          <div>
            <h3 className="font-display text-lg font-bold text-[#12151C]">
              Class-to-Class Student Promotion
            </h3>
            <p className="mt-1 text-xs text-[#475569]">
              Promote active students to the next class for the new academic session while
              automatically preserving their historical class and result records.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelClass}>Promote From Class</label>
              <select
                value={fromClass}
                onChange={(e) => setFromClass(e.target.value)}
                className={inputClass}
              >
                {schoolClassNames.length === 0 ? (
                  <option value="">No classes added yet</option>
                ) : (
                  schoolClassNames.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className={labelClass}>Promote To Class</label>
              <select
                value={toClass}
                onChange={(e) => setToClass(e.target.value)}
                className={inputClass}
              >
                {[...schoolClassNames, 'Graduated / Alumni'].map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Target Academic Session</label>
              <input
                value={promoSession}
                onChange={(e) => setPromoSession(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#12151C]">
                  Eligible Active Students in {fromClass}: {eligibleForPromotion.length}
                </p>
                <p className="text-[11px] text-[#64748B]">
                  {eligibleForPromotion.length > 0
                    ? eligibleForPromotion.map((s) => s.name).join(', ')
                    : 'No active students currently found in this grade.'}
                </p>
              </div>
              <button
                type="button"
                disabled={eligibleForPromotion.length === 0}
                onClick={handlePromote}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0077F5] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] disabled:opacity-50 cursor-pointer"
              >
                <span>
                  Promote {eligibleForPromotion.length} Student(s) to {toClass}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   3. ID CARDS STUDIO, CERTIFICATES GENERATOR & PDF CENTER (Sections 15, 16, 19)
   ============================================================================ */
const CERTIFICATE_TYPES: CertificateType[] = [
  'Bonafide Certificate',
  'School Leaving Certificate',
  'Transfer Certificate',
  'Character Certificate',
  'Study Certificate',
];

export const DocumentsAndCardsView: React.FC<{
  schoolId: string;
  onOpenDocument: (doc: PrintableDocPayload) => void;
  onToast: (msg: string) => void;
}> = ({ schoolId, onOpenDocument, onToast }) => {
  const store = usePlatformStore();
  const [tab, setTab] = useState<'id-cards' | 'certificates' | 'export-center'>('id-cards');
  const [cardCategory, setCardCategory] = useState<'Student' | 'Teacher' | 'Staff'>('Student');
  const [cardTemplate, setCardTemplate] = useState<'navy' | 'blue'>('navy');

  const [studentClassFilter, setStudentClassFilter] = useState<string>('All');
  const [certClassFilter, setCertClassFilter] = useState<string>('All');

  const branding = store.getSchoolBranding(schoolId);
  const schoolStudents = useMemo(
    () => store.students.filter((s) => s.schoolId === schoolId),
    [store.students, schoolId]
  );
  const schoolClassNames = useMemo(() => {
    const names = new Set<string>();
    store.classes
      .filter((c) => c.schoolId === schoolId)
      .forEach((c) => names.add(c.className));
    schoolStudents.forEach((s) => names.add(s.className));
    return Array.from(names).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [store.classes, schoolId, schoolStudents]);

  const schoolTeachers = useMemo(
    () => store.teachers.filter((t) => t.schoolId === schoolId),
    [store.teachers, schoolId]
  );
  const schoolStaff = useMemo(
    () => store.staffMembers.filter((s) => s.schoolId === schoolId),
    [store.staffMembers, schoolId]
  );
  const schoolFees = useMemo(
    () => store.fees.filter((f) => f.schoolId === schoolId),
    [store.fees, schoolId]
  );
  const schoolExams = useMemo(
    () => store.exams.filter((e) => e.schoolId === schoolId),
    [store.exams, schoolId]
  );
  const schoolIncomes = useMemo(
    () => store.incomes.filter((i) => i.schoolId === schoolId),
    [store.incomes, schoolId]
  );
  const schoolExpenses = useMemo(
    () => store.expenses.filter((e) => e.schoolId === schoolId),
    [store.expenses, schoolId]
  );

  const filteredCertStudents = useMemo(
    () =>
      certClassFilter === 'All'
        ? schoolStudents
        : schoolStudents.filter((s) => s.className === certClassFilter),
    [schoolStudents, certClassFilter]
  );

  const [certStudentId, setCertStudentId] = useState(schoolStudents[0]?.id || '');
  const [certType, setCertType] = useState<CertificateType>('Bonafide Certificate');
  const [certRemarks, setCertRemarks] = useState(
    'Recommended for academic excellence and exemplary campus conduct.'
  );

  const selectedCertStudent =
    filteredCertStudents.find((s) => s.id === certStudentId) || filteredCertStudents[0];

  const cardItems = useMemo(() => {
    if (cardCategory === 'Student') {
      const list =
        studentClassFilter === 'All'
          ? schoolStudents
          : schoolStudents.filter((s) => s.className === studentClassFilter);
      return list.map(buildStudentIdCardItem);
    }
    if (cardCategory === 'Teacher') return schoolTeachers.map(buildTeacherIdCardItem);
    return schoolStaff.map(buildStaffIdCardItem);
  }, [cardCategory, studentClassFilter, schoolStudents, schoolTeachers, schoolStaff]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#0077F5]">Official Branded Print & PDF Engine</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
            ID Cards, Certificates & PDF Center
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Generate single or bulk QR ID cards, auto-filled school certificates, report cards, fee
            vouchers, and financial statements branded with your school letterhead.
          </p>
        </div>
        {branding.stampUrl && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            <span>Official School Stamp Active</span>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1 w-fit">
        {(
          [
            { id: 'id-cards', label: 'ID Cards Studio' },
            { id: 'certificates', label: 'Certificates Generator (5 Types)' },
            { id: 'export-center', label: 'PDF & Document Center' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === t.id ? 'bg-[#12151C] text-white' : 'text-[#475569] hover:text-[#12151C]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ID CARDS STUDIO */}
      {tab === 'id-cards' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F2] bg-white p-4">
            <div className="flex flex-wrap items-center gap-2">
              {(['Student', 'Teacher', 'Staff'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCardCategory(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    cardCategory === cat
                      ? 'bg-[#0077F5] text-white'
                      : 'bg-[#F6F8FC] text-[#475569] hover:text-[#12151C]'
                  }`}
                >
                  {cat} ID Cards
                </button>
              ))}
              {cardCategory === 'Student' && schoolClassNames.length > 0 && (
                <>
                  <div className="mx-1 h-5 w-px bg-[#E2E8F2]" />
                  <select
                    value={studentClassFilter}
                    onChange={(e) => setStudentClassFilter(e.target.value)}
                    className="rounded-lg border border-[#D8E0EC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#12151C] focus:border-[#0077F5] focus:outline-none"
                    aria-label="Filter student ID cards by class"
                  >
                    <option value="All">All Classes ({schoolStudents.length})</option>
                    {schoolClassNames.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls} ({schoolStudents.filter((s) => s.className === cls).length})
                      </option>
                    ))}
                  </select>
                </>
              )}
              <div className="mx-1 h-5 w-px bg-[#E2E8F2]" />
              <button
                type="button"
                onClick={() => setCardTemplate('navy')}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  cardTemplate === 'navy'
                    ? 'border-[#12151C] bg-[#12151C] text-white'
                    : 'border-[#D8E0EC] text-[#475569]'
                }`}
              >
                Executive Navy
              </button>
              <button
                type="button"
                onClick={() => setCardTemplate('blue')}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  cardTemplate === 'blue'
                    ? 'border-[#0077F5] bg-[#0077F5] text-white'
                    : 'border-[#D8E0EC] text-[#475569]'
                }`}
              >
                Brand Blue
              </button>
            </div>
            <button
              type="button"
              disabled={cardItems.length === 0}
              onClick={() =>
                onOpenDocument({
                  kind: 'id-card',
                  template: cardTemplate,
                  category: cardCategory,
                  items: cardItems,
                })
              }
              className="inline-flex items-center gap-2 rounded-xl bg-[#12151C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E2432] disabled:opacity-50 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Bulk Print All ({cardItems.length})</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cardItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E2E8F2] bg-white p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      {item.photoUrl ? (
                        <img
                          src={item.photoUrl}
                          alt={item.name}
                          className="h-11 w-10 shrink-0 rounded-lg border border-[#D8E0EC] object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-11 w-10 shrink-0 items-center justify-center rounded-lg border border-[#0077F5]/25 bg-[#EBF4FF] font-display text-xs font-extrabold text-[#12151C]">
                          {item.name
                            .split(/\s+/)
                            .map((w) => w[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] font-bold text-[#0077F5]">
                          {item.code}
                        </span>
                        <p className="truncate font-display text-sm font-bold text-[#12151C]">
                          {item.name}
                        </p>
                        <p className="truncate text-xs text-[#475569]">{item.subtitle}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded bg-[#F6F8FC] px-2 py-0.5 text-[10px] font-semibold text-[#64748B]">
                      {cardCategory}
                    </span>
                  </div>
                  <div className="mt-3 space-y-1 border-t border-[#F1F5F9] pt-2.5 text-[11px] text-[#64748B]">
                    <p className="truncate">
                      Number: <strong className="font-mono text-[#12151C]">{item.phone}</strong>
                    </p>
                    <p className="truncate">
                      {item.meta1Label}: <strong className="text-[#12151C]">{item.meta1Value}</strong>
                    </p>
                    <p className="truncate">
                      Location: <strong className="text-[#12151C]">{item.location}</strong>
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex justify-end border-t border-[#F1F5F9] pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenDocument({
                        kind: 'id-card',
                        template: cardTemplate,
                        category: cardCategory,
                        items: [item],
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E0EC] px-3 py-1.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                  >
                    <IdCard className="h-3.5 w-3.5" />
                    <span>Print / Download PVC Card</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: CERTIFICATES GENERATOR */}
      {tab === 'certificates' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E2E8F2] bg-white p-6 lg:col-span-5">
            <h3 className="font-display text-base font-bold text-[#12151C]">
              Auto-Filled Certificate Builder
            </h3>
            {schoolClassNames.length > 0 && (
              <div>
                <label className={labelClass}>Filter by Class</label>
                <select
                  value={certClassFilter}
                  onChange={(e) => setCertClassFilter(e.target.value)}
                  className={inputClass}
                >
                  <option value="All">All Classes ({schoolStudents.length})</option>
                  {schoolClassNames.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className={labelClass}>Select Student</label>
              <select
                value={selectedCertStudent?.id || ''}
                onChange={(e) => setCertStudentId(e.target.value)}
                className={inputClass}
              >
                {filteredCertStudents.length === 0 ? (
                  <option value="">No students found in this class</option>
                ) : (
                  filteredCertStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.className} - {s.section}) · {s.admissionNo}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className={labelClass}>Certificate Type</label>
              <select
                value={certType}
                onChange={(e) => setCertType(e.target.value as CertificateType)}
                className={inputClass}
              >
                {CERTIFICATE_TYPES.map((ct) => (
                  <option key={ct} value={ct}>
                    {ct}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Principal Remarks (Optional)</label>
              <textarea
                rows={3}
                value={certRemarks}
                onChange={(e) => setCertRemarks(e.target.value)}
                className={inputClass}
              />
            </div>
            <button
              type="button"
              disabled={!selectedCertStudent}
              onClick={() => {
                if (!selectedCertStudent) return;
                onOpenDocument({
                  kind: 'certificate',
                  certificateType: certType,
                  student: selectedCertStudent,
                  remarks: certRemarks.trim() || undefined,
                });
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0077F5] py-3 text-xs font-semibold text-white hover:bg-[#0065D1] disabled:opacity-50 cursor-pointer"
            >
              <Award className="h-4 w-4" />
              <span>Generate & Print Branded Certificate</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7 content-start">
            {CERTIFICATE_TYPES.map((ct) => (
              <button
                key={ct}
                type="button"
                onClick={() => {
                  setCertType(ct);
                  if (selectedCertStudent) {
                    onOpenDocument({
                      kind: 'certificate',
                      certificateType: ct,
                      student: selectedCertStudent,
                      remarks: certRemarks.trim() || undefined,
                    });
                  }
                }}
                className={`rounded-2xl border p-5 text-left transition-colors cursor-pointer ${
                  certType === ct
                    ? 'border-[#0077F5] bg-[#0077F5]/[0.04]'
                    : 'border-[#E2E8F2] bg-white hover:border-[#0077F5]/60'
                }`}
              >
                <Award className="h-5 w-5 text-[#0077F5]" />
                <h4 className="mt-3 font-display text-sm font-bold text-[#12151C]">{ct}</h4>
                <p className="mt-1 text-xs text-[#64748B]">
                  Auto-fills student name, guardian, admission no, session, principal signature &
                  official stamp.
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: CENTRAL PDF & EXPORT CENTER */}
      {tab === 'export-center' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: 'Student Report Cards (PDF)',
              desc: 'Generate branded subject-wise marksheets with class position, grade & seal.',
              icon: Award,
              action: () => {
                const firstExam = schoolExams[0];
                if (!firstExam) return onToast('No exam records available yet');
                onOpenDocument({
                  kind: 'report-card',
                  exam: firstExam,
                  student: schoolStudents.find((s) => s.id === firstExam.studentId),
                  rank: 1,
                  totalInClass: schoolExams.length,
                });
              },
            },
            {
              title: 'Fee Vouchers & Receipts (PDF)',
              desc: 'Print itemized tuition fee challans with discount, fine & payment mode.',
              icon: CreditCard,
              action: () => {
                const firstFee = schoolFees[0];
                if (!firstFee) return onToast('No fee records available yet');
                onOpenDocument({
                  kind: 'fee-voucher',
                  fee: firstFee,
                  student: schoolStudents.find((s) => s.id === firstFee.studentId),
                });
              },
            },
            {
              title: 'Monthly Financial Statement',
              desc: 'Consolidated school income vs expense report with net cashflow summary.',
              icon: FileText,
              action: () => {
                onOpenDocument({
                  kind: 'financial-statement',
                  periodLabel: `Academic Session ${store.getSchoolBranding(schoolId).academicSession}`,
                  feeCollected: schoolFees.reduce((s, f) => s + f.paidAmount, 0),
                  otherIncome: schoolIncomes.reduce((s, i) => s + i.amountPKR, 0),
                  incomes: schoolIncomes,
                  expenses: schoolExpenses,
                });
              },
            },
            {
              title: 'Student Admission Form',
              desc: 'Official student admission profile sheet with guardian & emergency contacts.',
              icon: BookOpen,
              action: () => {
                const firstStu = schoolStudents[0];
                if (!firstStu) return onToast('No students enrolled yet');
                onOpenDocument({ kind: 'admission-form', student: firstStu });
              },
            },
            {
              title: 'Daily Attendance Sheet',
              desc: 'Printable classroom attendance register with Present, Absent, Late & Leave.',
              icon: Building2,
              action: () => {
                onOpenDocument({
                  kind: 'attendance-sheet',
                  date: getTodayISO(),
                  classLabel: 'All Classes',
                  rows: schoolStudents.map((stu) => ({
                    student: stu,
                    status: store.attendance[stu.id] || 'Present',
                  })),
                });
              },
            },
            {
              title: 'Faculty Salary Slip',
              desc: 'Official monthly payroll slip showing basic pay, allowances & net payable.',
              icon: Printer,
              action: () => {
                const t = schoolTeachers[0];
                if (!t) return onToast('No faculty records available yet');
                onOpenDocument({
                  kind: 'salary-slip',
                  month: 'November 2026',
                  memberName: t.name,
                  employeeId: t.employeeId,
                  designation: `${t.subject} Teacher`,
                  department: 'Faculty',
                  basicSalary: t.salaryPKR || 55000,
                  allowances: 5000,
                  deductions: 0,
                  attendanceDays: 26,
                });
              },
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="flex flex-col justify-between rounded-2xl border border-[#E2E8F2] bg-white p-5"
              >
                <div>
                  <Icon className="h-5 w-5 text-[#0077F5]" />
                  <h4 className="mt-3 font-display text-base font-bold text-[#12151C]">
                    {card.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#475569]">{card.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={card.action}
                  className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#12151C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E2432] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Open Branded Preview</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   4. SECURITY, ACTIVITY LOGS, LOGIN HISTORY & BACKUP/RESTORE (Section 21)
   ============================================================================ */
export const SecurityAuditBackupView: React.FC<{
  schoolId: string | null; // null = Super Admin platform-wide view
  onToast: (msg: string) => void;
}> = ({ schoolId, onToast }) => {
  const store = usePlatformStore();
  const [tab, setTab] = useState<'activity' | 'logins' | 'backups'>('activity');
  const [logQuery, setLogQuery] = useState('');
  const [backupLabel, setBackupLabel] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const visibleLogs = useMemo(() => {
    const q = logQuery.trim().toLowerCase();
    return store.activityLogs.filter((l) => {
      const scopeOk = schoolId === null || l.schoolId === schoolId || l.schoolId === null;
      const matchQ =
        !q ||
        l.actorName.toLowerCase().includes(q) ||
        l.module.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q);
      return scopeOk && matchQ;
    });
  }, [store.activityLogs, schoolId, logQuery]);

  const handleDownloadJsonBackup = () => {
    const json = store.exportFullBackupJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devnixedu-backup-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    store.createBackupSnapshot(`Exported JSON Backup (${getTodayISO()})`);
    onToast('Downloaded full DevNixEdu JSON backup & logged snapshot');
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = store.restoreFromBackupJSON(String(reader.result || ''));
      if (ok) {
        onToast(`Successfully restored platform data from ${file.name}`);
      } else {
        onToast('Invalid backup JSON file — please upload a valid DevNixEdu backup');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0077F5]">
            {schoolId === null ? 'Platform Security & Governance' : 'School Audit & Data Safety'}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
            Security, Audit Logs & Backup Center
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Review real-time user activity logs, portal login history, and create or restore full
            JSON database backups.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadJsonBackup}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>Download JSON Backup</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1 w-fit">
        {(
          [
            { id: 'activity', label: `Activity Audit Logs (${visibleLogs.length})` },
            { id: 'logins', label: `Login History (${store.loginHistory.length})` },
            { id: 'backups', label: `Backup & Restore (${store.backups.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === t.id ? 'bg-[#12151C] text-white' : 'text-[#475569] hover:text-[#12151C]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ACTIVITY AUDIT LOGS */}
      {tab === 'activity' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E2E8F2] bg-white p-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={logQuery}
                onChange={(e) => setLogQuery(e.target.value)}
                placeholder="Filter logs by actor, module, or action..."
                className="w-full rounded-xl border border-[#D8E0EC] py-2 pl-10 pr-3.5 text-sm text-[#12151C] focus:border-[#0077F5] focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Timestamp</th>
                  <th className="px-4 py-3 font-semibold">Actor & Role</th>
                  <th className="px-4 py-3 font-semibold">Module</th>
                  <th className="px-5 py-3 font-semibold">Recorded Activity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {visibleLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3 font-mono text-xs tabular-nums text-[#64748B] whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-bold text-[#12151C]">{log.actorName}</p>
                      <p className="text-[11px] text-[#0077F5]">{log.actorRole}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-[#475569]">{log.module}</td>
                    <td className="px-5 py-3 text-xs text-[#12151C]">{log.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: LOGIN HISTORY */}
      {tab === 'logins' && (
        <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
              <tr>
                <th className="px-5 py-3 font-semibold">Timestamp</th>
                <th className="px-4 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Portal Role</th>
                <th className="px-5 py-3 text-right font-semibold">Auth Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {store.loginHistory.map((entry) => (
                <tr key={entry.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-5 py-3 font-mono text-xs tabular-nums text-[#64748B]">
                    {entry.timestamp}
                  </td>
                  <td className="px-4 py-3 text-xs font-bold text-[#12151C]">{entry.fullName}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[#475569]">{entry.email}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#0077F5]">{entry.role}</td>
                  <td className="px-5 py-3 text-right text-xs font-bold">
                    <span
                      className={
                        entry.status === 'Success' ? 'text-[#16A34A]' : 'text-[#DC2626]'
                      }
                    >
                      {entry.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: BACKUP & RESTORE */}
      {tab === 'backups' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E2E8F2] bg-white p-5 lg:col-span-5">
            <div className="flex items-center gap-2 text-[#12151C]">
              <Database className="h-5 w-5 text-[#0077F5]" />
              <h3 className="font-display text-base font-bold">Snapshot & Restore Controls</h3>
            </div>
            <div>
              <label className={labelClass}>Manual Snapshot Label</label>
              <input
                value={backupLabel}
                onChange={(e) => setBackupLabel(e.target.value)}
                placeholder="e.g., Pre-Exam Result Backup"
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const snap = store.createBackupSnapshot(backupLabel.trim() || undefined);
                  setBackupLabel('');
                  onToast(`Created backup snapshot "${snap.label}" (${snap.recordsCount} records)`);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0077F5] py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
              >
                <History className="h-4 w-4" />
                <span>Create Manual Backup Snapshot</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadJsonBackup}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#12151C] py-2.5 text-xs font-semibold text-white hover:bg-[#1E2432] cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>Export Full Database (.JSON)</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleRestoreFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8E0EC] bg-white py-2.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                <span>Restore From Backup (.JSON)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void store.refreshWorkspace();
                  onToast('Synchronized latest records from DevNixEdu cloud database');
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8E0EC] bg-[#F8FAFD] py-2.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Sync Latest Cloud Data</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white lg:col-span-7">
            <div className="border-b border-[#E5EAF2] px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-[#12151C]">
                  Backup Snapshot History
                </h3>
                <p className="text-xs text-[#64748B]">
                  Automated & manual local recovery checkpoints
                </p>
              </div>
              <ShieldAlert className="h-4 w-4 text-[#0077F5]" />
            </div>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Snapshot Label</th>
                  <th className="px-4 py-3 font-semibold">Created At</th>
                  <th className="px-4 py-3 text-right font-semibold">Records</th>
                  <th className="px-5 py-3 text-right font-semibold">Size</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {store.backups.map((b) => (
                  <tr key={b.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3 text-xs font-bold text-[#12151C]">{b.label}</td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#64748B]">
                      {b.createdAt}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-[#12151C]">
                      {b.recordsCount}
                    </td>
                    <td className="px-5 py-3 text-right text-xs tabular-nums text-[#475569]">
                      {b.sizeKB} KB
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
