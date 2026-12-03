import React, { useState } from 'react';
import {
  Award,
  BadgeCheck,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileBarChart2,
  FileSpreadsheet,
  FileText,
  Globe,
  GraduationCap,
  IdCard,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Printer,
  QrCode,
  Receipt,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { formatPKR, getTodayISO } from '../../context/PlatformStoreContext';
import {
  AttendanceStatus,
  ExamResultRecord,
  ExpenseRecord,
  FeeRecord,
  IncomeRecord,
  SchoolBranding,
  StaffMemberRecord,
  StudentRecord,
  TeacherRecord,
} from '../../types';
import { downloadPvcIdCardPng, IdCardItemData } from '../../utils/pvcCardExporter';

export type CertificateType =
  | 'Bonafide Certificate'
  | 'School Leaving Certificate'
  | 'Transfer Certificate'
  | 'Character Certificate'
  | 'Study Certificate';

export type PrintableDocPayload =
  | {
      kind: 'report-card';
      exam: ExamResultRecord;
      student?: StudentRecord;
      rank?: number;
      totalInClass?: number;
    }
  | {
      kind: 'fee-receipt' | 'fee-voucher';
      fee: FeeRecord;
      student?: StudentRecord;
    }
  | {
      kind: 'id-card';
      template: 'navy' | 'blue';
      category: 'Student' | 'Teacher' | 'Staff';
      items: IdCardItemData[];
    }
  | {
      kind: 'certificate';
      certificateType: CertificateType;
      student: StudentRecord;
      remarks?: string;
    }
  | {
      kind: 'salary-slip';
      month: string;
      memberName: string;
      employeeId: string;
      designation: string;
      department: string;
      basicSalary: number;
      allowances: number;
      deductions: number;
      attendanceDays: number;
    }
  | {
      kind: 'admission-form';
      student: StudentRecord;
    }
  | {
      kind: 'financial-statement';
      periodLabel: string;
      feeCollected: number;
      otherIncome: number;
      incomes: IncomeRecord[];
      expenses: ExpenseRecord[];
    }
  | {
      kind: 'attendance-sheet';
      date: string;
      classLabel: string;
      rows: { student: StudentRecord; status: AttendanceStatus }[];
    };

interface PrintableDocumentModalProps {
  branding: SchoolBranding;
  doc: PrintableDocPayload;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

function getGradeFromPct(pct: number, passingPct = 40): { grade: string; passed: boolean } {
  if (pct >= 90) return { grade: 'A+', passed: true };
  if (pct >= 80) return { grade: 'A', passed: true };
  if (pct >= 70) return { grade: 'B', passed: true };
  if (pct >= 60) return { grade: 'C', passed: true };
  if (pct >= passingPct) return { grade: 'D', passed: true };
  return { grade: 'F', passed: false };
}

/* Deterministic compact SVG QR visual using code hash */
const MiniQrMatrix: React.FC<{ value: string; light?: boolean; sizeClass?: string }> = ({
  value,
  light = false,
  sizeClass = 'h-12 w-12',
}) => {
  const cells = 7;
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) % 99991;
  }
  const fill = light ? '#FFFFFF' : '#12151C';
  return (
    <svg
      viewBox="0 0 28 28"
      className={`${sizeClass} shrink-0`}
      aria-label={`QR verification code for ${value}`}
    >
      <rect x="0" y="0" width="28" height="28" rx="3" fill={light ? '#12151C' : '#F6F8FC'} />
      {Array.from({ length: cells * cells }).map((_, idx) => {
        const r = Math.floor(idx / cells);
        const c = idx % cells;
        const corner =
          (r < 2 && c < 2) || (r < 2 && c >= cells - 2) || (r >= cells - 2 && c < 2);
        const bit = corner || ((hash >> ((r * 3 + c * 5) % 16)) & 1) === 1;
        if (!bit) return null;
        return (
          <rect
            key={idx}
            x={2 + c * 3.4}
            y={2 + r * 3.4}
            width="2.8"
            height="2.8"
            rx="0.4"
            fill={fill}
          />
        );
      })}
    </svg>
  );
};

/* Reusable School Logo Emblem (supports uploaded logoUrl image or crisp monogram fallback) */
const SchoolLogoBadge: React.FC<{
  branding: SchoolBranding;
  sizeClass?: string;
  invertOnBlue?: boolean;
}> = ({ branding, sizeClass = 'h-12 w-12', invertOnBlue = false }) => {
  if (branding.logoUrl) {
    return (
      <div
        className={`${sizeClass} shrink-0 overflow-hidden rounded-xl bg-white p-1 shadow-sm ring-1 ring-white/25 flex items-center justify-center`}
      >
        <img
          src={branding.logoUrl}
          alt={`${branding.schoolName} logo`}
          className="h-full w-full object-contain rounded-lg"
        />
      </div>
    );
  }
  return (
    <div
      className={`${sizeClass} shrink-0 flex items-center justify-center rounded-xl font-display text-xs font-extrabold tracking-tight shadow-sm ring-1 ring-white/20 ${
        invertOnBlue ? 'bg-white text-[#0077F5]' : 'bg-[#0077F5] text-white'
      }`}
    >
      {branding.logoText}
    </div>
  );
};

/* Reusable Passport Portrait Avatar (supports uploaded photoUrl or crisp studio portrait placeholder) */
const PortraitAvatar: React.FC<{
  photoUrl?: string;
  name: string;
  sizeClass?: string;
  ringColorClass?: string;
}> = ({ photoUrl, name, sizeClass = 'h-[82px] w-[72px]', ringColorClass = 'border-[#0077F5]' }) => {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`${sizeClass} shrink-0 overflow-hidden rounded-xl border-2 ${ringColorClass} bg-white p-0.5 shadow-sm`}
    >
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={name}
          className="h-full w-full rounded-[9px] object-cover object-top"
        />
      ) : (
        <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[9px] bg-gradient-to-b from-[#EBF4FF] to-[#D6E6FB]">
          <svg
            viewBox="0 0 64 72"
            className="absolute inset-0 h-full w-full text-[#B3CEF5]"
            aria-hidden="true"
          >
            <circle cx="32" cy="24" r="13" fill="currentColor" />
            <ellipse cx="32" cy="66" rx="24" ry="20" fill="currentColor" />
          </svg>
          <span className="relative z-10 font-display text-lg font-extrabold tracking-tight text-[#12151C]">
            {initials || 'ID'}
          </span>
          <span className="relative z-10 mt-0.5 rounded bg-white/85 px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-wider text-[#0077F5]">
            Photo
          </span>
        </div>
      )}
    </div>
  );
};

/* Realistic Double-Ring Official School Stamp Seal (renders uploaded stampUrl when provided) */
const OfficialStampSeal: React.FC<{
  branding: SchoolBranding;
  compact?: boolean;
}> = ({ branding, compact = false }) => {
  if (branding.stampUrl) {
    return (
      <div
        className={`relative flex items-center justify-center -rotate-6 ${
          compact ? 'h-14 w-14' : 'h-[78px] w-[78px]'
        }`}
      >
        <img
          src={branding.stampUrl}
          alt={`${branding.schoolName} official stamp`}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }
  return (
    <div
      className={`relative flex flex-col items-center justify-center rounded-full border-2 border-dashed border-[#0077F5]/75 bg-[#0077F5]/[0.05] text-center -rotate-6 ${
        compact ? 'h-14 w-14 p-1' : 'h-[76px] w-[76px] p-1.5'
      }`}
    >
      <div className="flex h-full w-full flex-col items-center justify-center rounded-full border border-[#0077F5]/55 px-1">
        <ShieldCheck className={compact ? 'h-2.5 w-2.5 text-[#0077F5]' : 'h-3.5 w-3.5 text-[#0077F5]'} />
        <span
          className={`mt-0.5 font-extrabold uppercase leading-tight text-[#0077F5] ${
            compact ? 'text-[5px]' : 'text-[6px]'
          }`}
        >
          OFFICIAL SEAL
        </span>
        <span
          className={`line-clamp-2 font-bold uppercase leading-[1.05] text-[#12151C] ${
            compact ? 'text-[5px]' : 'text-[6px]'
          }`}
        >
          {branding.schoolName}
        </span>
        {!compact && (
          <span className="mt-0.5 font-mono text-[5.5px] font-bold text-[#0077F5]">
            {branding.logoText}
          </span>
        )}
      </div>
    </div>
  );
};

/* Executive Deep Navy Branded School Letterhead */
const SchoolLetterhead: React.FC<{
  branding: SchoolBranding;
  docBadge: string;
  docRef?: string;
}> = ({ branding, docBadge, docRef }) => (
  <div className="overflow-hidden rounded-xl border border-[#12151C]/15">
    <div className="relative bg-[#12151C] px-5 py-4 text-white">
      <div className="pointer-events-none absolute inset-y-0 right-0 w-1/3 bg-[radial-gradient(circle_at_85%_20%,rgba(0,119,245,0.32),transparent_70%)]" />
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <SchoolLogoBadge branding={branding} sizeClass="h-13 w-13" />
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold tracking-tight text-white">
              {branding.schoolName}
            </h2>
            <p className="text-[11px] font-medium text-[#93C5FD]">{branding.tagline}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-white/80">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 shrink-0 text-[#60A5FA]" />
                {branding.address}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Phone className="h-3 w-3 shrink-0 text-[#60A5FA]" />
                {branding.phone}
              </span>
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3 w-3 shrink-0 text-[#60A5FA]" />
                {branding.email}
              </span>
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <span className="inline-block rounded-lg bg-[#0077F5] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
            {docBadge}
          </span>
          <p className="mt-1.5 text-[10px] font-semibold text-white/85 tabular-nums">
            Reg: {branding.registrationNo}
          </p>
          <p className="text-[10px] text-white/65 tabular-nums">
            Session: {branding.academicSession}
            {docRef ? ` · Ref: ${docRef}` : ''}
          </p>
        </div>
      </div>
    </div>
    <div className="h-1 w-full bg-gradient-to-r from-[#0077F5] via-[#38BDF8] to-[#12151C]" />
  </div>
);

/* Reusable Principal Signature + Official School Stamp + Full Per-School Branded PDF Footer Bar */
const SchoolSignatureFooter: React.FC<{
  branding: SchoolBranding;
  issueDate?: string;
  secondarySigner?: { title: string; subtitle: string };
}> = ({ branding, issueDate = getTodayISO(), secondarySigner }) => (
  <div className="print-avoid-break mt-7 space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-6 border-t-2 border-[#E2E8F2] pt-5">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 rounded-md bg-[#F6F8FC] px-2.5 py-1 text-[10px] font-semibold text-[#475569] border border-[#E2E8F2] tabular-nums">
          <Calendar className="h-3 w-3 text-[#0077F5]" />
          <span>Issued: {issueDate}</span>
        </div>
        <p className="text-[10px] font-semibold text-[#12151C]">{branding.schoolName}</p>
        <p className="text-[10px] text-[#64748B]">{branding.website}</p>
        <p className="text-[9px] text-[#94A3B8]">
          Reg. No: {branding.registrationNo} · Session {branding.academicSession}
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-7">
        {/* Official School Stamp Seal */}
        <OfficialStampSeal branding={branding} />

        {/* Optional Co-Signer (e.g. Accounts Officer / Bursar) */}
        {secondarySigner && (
          <div className="min-w-[130px] text-center">
            <div className="h-6" />
            <div className="mt-1 border-t border-[#12151C]/40 pt-1">
              <p className="text-[11px] font-bold text-[#12151C]">{secondarySigner.title}</p>
              <p className="text-[10px] text-[#64748B]">{secondarySigner.subtitle}</p>
            </div>
          </div>
        )}

        {/* Principal Signature */}
        <div className="min-w-[145px] text-center">
          <p className="font-display text-base italic font-bold text-[#12151C] tracking-tight">
            {branding.principalSignature}
          </p>
          <div className="mt-1 border-t border-[#12151C]/40 pt-1">
            <p className="text-[11px] font-bold text-[#12151C]">{branding.principalName}</p>
            <p className="text-[10px] text-[#64748B]">Principal · {branding.schoolName}</p>
          </div>
        </div>
      </div>
    </div>

    {/* Full-Width Branded Institutional PDF Footer Strip */}
    <div className="rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] px-4 py-2.5 text-[10px] text-[#475569]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-display font-bold text-[#12151C]">{branding.schoolName}</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3 text-[#0077F5]" />
            {branding.address}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Phone className="h-3 w-3 text-[#0077F5]" />
            {branding.phone}
          </span>
          <span className="inline-flex items-center gap-1">
            <Globe className="h-3 w-3 text-[#0077F5]" />
            {branding.website}
          </span>
        </div>
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F2] pt-1 text-[9px] text-[#64748B]">
        <span>
          {branding.footerNote ||
            `Official verified institutional document issued by ${branding.schoolName}.`}
        </span>
        <span className="font-mono font-semibold text-[#12151C]">
          {branding.stampLabel}
        </span>
      </div>
    </div>
  </div>
);

export const PrintableDocumentModal: React.FC<PrintableDocumentModalProps> = ({
  branding,
  doc,
  onClose,
  onToast,
}) => {
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [idCardTemplate, setIdCardTemplate] = useState<'navy' | 'blue'>(
    doc.kind === 'id-card' ? doc.template : 'navy'
  );
  const [showBackSide, setShowBackSide] = useState(true);
  const [downloadingPng, setDownloadingPng] = useState(false);

  const buildShareText = (): { subject: string; body: string } => {
    if (doc.kind === 'report-card') {
      const vals = Object.values(doc.exam.marks) as number[];
      const total = vals.reduce((a, b) => a + b, 0);
      const pct = Math.round((total / (vals.length * 100)) * 100);
      const { grade, passed } = getGradeFromPct(pct, branding.passingPercentage);
      return {
        subject: `${branding.schoolName} — Report Card (${doc.exam.studentName})`,
        body: `${branding.schoolName}\nOfficial Report Card — ${doc.exam.examTitle}\nStudent: ${doc.exam.studentName} (${doc.exam.className} - ${doc.exam.section})\nTotal: ${total}/${vals.length * 100} (${pct}%)\nGrade: ${grade} · Status: ${passed ? 'PASS' : 'FAIL'}${doc.rank ? ` · Class Position: #${doc.rank}` : ''}`,
      };
    }
    if (doc.kind === 'fee-receipt' || doc.kind === 'fee-voucher') {
      const statusText = doc.fee.status === 'Free' ? 'Free (Fee Waived)' : doc.fee.status;
      return {
        subject: `${branding.schoolName} — ${doc.kind === 'fee-receipt' ? 'Fee Receipt' : 'Fee Challan'} (${doc.fee.receiptNo})`,
        body: `${branding.schoolName}\n${doc.kind === 'fee-receipt' ? 'Fee Receipt' : 'Fee Voucher'}: ${doc.fee.receiptNo}\nStudent: ${doc.fee.studentName} (${doc.fee.className})\nMonth: ${doc.fee.month}\nTotal Fee: ${formatPKR(doc.fee.totalFee)}\nPaid: ${formatPKR(doc.fee.paidAmount)}\nBalance Due: ${formatPKR(doc.fee.dueAmount)}\nStatus: ${statusText}`,
      };
    }
    if (doc.kind === 'certificate') {
      return {
        subject: `${branding.schoolName} — ${doc.certificateType} (${doc.student.name})`,
        body: `${branding.schoolName} (${branding.registrationNo})\n${doc.certificateType} issued for ${doc.student.name} (${doc.student.admissionNo}), ${doc.student.className} Section ${doc.student.section}, Session ${branding.academicSession}.`,
      };
    }
    if (doc.kind === 'salary-slip') {
      const net = doc.basicSalary + doc.allowances - doc.deductions;
      return {
        subject: `${branding.schoolName} — Salary Slip (${doc.memberName} · ${doc.month})`,
        body: `${branding.schoolName}\nSalary Slip — ${doc.month}\nEmployee: ${doc.memberName} (${doc.employeeId})\nDesignation: ${doc.designation}\nNet Salary: ${formatPKR(net)}`,
      };
    }
    if (doc.kind === 'financial-statement') {
      const totalIncome = doc.feeCollected + doc.otherIncome;
      const totalExpenses = doc.expenses.reduce((s, e) => s + e.amountPKR, 0);
      const net = totalIncome - totalExpenses;
      return {
        subject: `${branding.schoolName} — Financial Statement (${doc.periodLabel})`,
        body: `${branding.schoolName}\nFinancial Statement (${doc.periodLabel})\nFee Collection: ${formatPKR(doc.feeCollected)}\nOther Income: ${formatPKR(doc.otherIncome)}\nTotal Income: ${formatPKR(totalIncome)}\nTotal Expenses: ${formatPKR(totalExpenses)}\nNet Balance: ${formatPKR(net)}`,
      };
    }
    return {
      subject: `${branding.schoolName} — Official Document`,
      body: `${branding.schoolName} (${branding.registrationNo}) official document generated on ${getTodayISO()}.`,
    };
  };

  const share = buildShareText();
  const mailtoHref = `mailto:?subject=${encodeURIComponent(share.subject)}&body=${encodeURIComponent(share.body)}`;

  const handleCopyWhatsApp = () => {
    navigator.clipboard?.writeText(share.body);
    setCopiedWhatsApp(true);
    onToast?.('Formatted WhatsApp message copied to clipboard');
    window.setTimeout(() => setCopiedWhatsApp(false), 2000);
  };

  const modalMeta = (() => {
    switch (doc.kind) {
      case 'report-card':
        return {
          title: `Report Card · ${doc.exam.studentName}`,
          icon: <GraduationCap className="h-5 w-5" />,
          badge: 'Academic Transcript',
        };
      case 'fee-receipt':
        return {
          title: `Fee Receipt · ${doc.fee.receiptNo}`,
          icon: <Receipt className="h-5 w-5" />,
          badge: 'Payment Receipt',
        };
      case 'fee-voucher':
        return {
          title: `Fee Challan / Voucher · ${doc.fee.receiptNo}`,
          icon: <Receipt className="h-5 w-5" />,
          badge: 'Fee Challan',
        };
      case 'id-card':
        return {
          title: `${doc.category} ID Cards (${doc.items.length})`,
          icon: <IdCard className="h-5 w-5" />,
          badge: 'Identity Cards',
        };
      case 'certificate':
        return {
          title: `${doc.certificateType} · ${doc.student.name}`,
          icon: <Award className="h-5 w-5" />,
          badge: 'Official Certificate',
        };
      case 'salary-slip':
        return {
          title: `Salary Slip · ${doc.memberName}`,
          icon: <Briefcase className="h-5 w-5" />,
          badge: 'Payroll Voucher',
        };
      case 'admission-form':
        return {
          title: `Admission Profile · ${doc.student.name}`,
          icon: <UserCheck className="h-5 w-5" />,
          badge: 'Student Dossier',
        };
      case 'financial-statement':
        return {
          title: `Financial Statement · ${doc.periodLabel}`,
          icon: <FileBarChart2 className="h-5 w-5" />,
          badge: 'Finance Audit PDF',
        };
      case 'attendance-sheet':
        return {
          title: `Daily Attendance Sheet · ${doc.date}`,
          icon: <ClipboardCheck className="h-5 w-5" />,
          badge: 'Attendance Register',
        };
    }
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#12151C]/75 p-3 sm:p-5 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#12151C]/20 bg-white shadow-2xl"
      >
        {/* Branded Deep Navy Top Action Toolbar (hidden when printing) */}
        <div className="no-print relative overflow-hidden bg-[#12151C] px-5 py-4 text-white">
          <div className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(circle_at_85%_20%,rgba(0,119,245,0.28),transparent_68%)]" />
          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0077F5] text-white shadow-sm ring-1 ring-white/15">
                {modalMeta.icon}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#0077F5]/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#93C5FD]">
                    {modalMeta.badge}
                  </span>
                  <span className="text-[11px] text-white/60">Print-Ready A4 PDF</span>
                </div>
                <h3 className="mt-0.5 truncate font-display text-base font-bold text-white">
                  {modalMeta.title}
                </h3>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {doc.kind === 'id-card' && doc.items.length > 0 && (
                <button
                  type="button"
                  disabled={downloadingPng}
                  onClick={async () => {
                    setDownloadingPng(true);
                    try {
                      for (const item of doc.items.slice(0, 5)) {
                        await downloadPvcIdCardPng(
                          item,
                          branding,
                          doc.category,
                          idCardTemplate,
                          showBackSide
                        );
                      }
                      onToast?.(
                        doc.items.length === 1
                          ? `Downloaded print-ready 300-DPI PVC ID Card PNG for ${doc.items[0].name}`
                          : `Downloaded ${Math.min(doc.items.length, 5)} print-ready PVC ID Card PNG files`
                      );
                    } finally {
                      setDownloadingPng(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {downloadingPng
                      ? 'Exporting...'
                      : doc.items.length === 1
                      ? 'Download PVC PNG (300 DPI)'
                      : 'Download PNGs'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#0065D1] cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print / Save PDF</span>
              </button>
              <a
                href={mailtoHref}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15"
              >
                <Mail className="h-3.5 w-3.5 text-[#93C5FD]" />
                <span>Email</span>
              </a>
              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
              >
                {copiedWhatsApp ? (
                  <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
                ) : (
                  <MessageSquare className="h-3.5 w-3.5 text-[#4ADE80]" />
                )}
                <span>{copiedWhatsApp ? 'Copied' : 'WhatsApp Copy'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/10 bg-white/5 p-2 text-white/75 hover:bg-white/15 hover:text-white cursor-pointer"
                aria-label="Close document preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Printable Paper Preview Stage */}
        <div className="flex-1 overflow-y-auto bg-[#E8EEF6] p-4 sm:p-6">
          <div
            id="printable-document-sheet"
            className="mx-auto rounded-2xl border border-[#D4DFEE] bg-white p-6 sm:p-8 shadow-sm"
          >
            {/* 1. REPORT CARD */}
            {doc.kind === 'report-card' && (() => {
              const entries = Object.entries(doc.exam.marks) as [string, number][];
              const totalObtained = entries.reduce((s, [, m]) => s + m, 0);
              const totalMax = entries.length * 100;
              const pct = doc.exam.absent ? 0 : Math.round((totalObtained / totalMax) * 100);
              const overall = getGradeFromPct(pct, branding.passingPercentage);
              return (
                <div>
                  <SchoolLetterhead
                    branding={branding}
                    docBadge="Official Report Card"
                    docRef={doc.student?.admissionNo || doc.exam.studentId}
                  />

                  {/* Structured Two-Column Student Info Card */}
                  <div className="mt-5 grid grid-cols-1 gap-4 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-4 text-xs sm:grid-cols-2">
                    <div className="space-y-2">
                      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#0077F5]">
                        <GraduationCap className="h-3.5 w-3.5" />
                        Student Profile
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <p className="text-[#64748B]">Student Name</p>
                          <p className="font-bold text-[#12151C]">{doc.exam.studentName}</p>
                        </div>
                        <div>
                          <p className="text-[#64748B]">Admission No</p>
                          <p className="font-mono font-bold text-[#0077F5]">
                            {doc.student?.admissionNo || doc.exam.studentId}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#64748B]">Guardian Name</p>
                          <p className="font-semibold text-[#12151C]">
                            {doc.student?.guardianName || 'On School Record'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#64748B]">Class & Section</p>
                          <p className="font-semibold text-[#12151C]">
                            {doc.exam.className} — Section {doc.exam.section}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start justify-between gap-3 border-t border-[#E2E8F2] pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
                      <div className="space-y-2 flex-1">
                        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#0077F5]">
                          <FileText className="h-3.5 w-3.5" />
                          Examination Details
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <p className="text-[#64748B]">Examination Term</p>
                            <p className="font-bold text-[#12151C]">{doc.exam.examTitle}</p>
                          </div>
                          <div>
                            <p className="text-[#64748B]">Academic Session</p>
                            <p className="font-semibold tabular-nums text-[#12151C]">
                              {branding.academicSession}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#64748B]">Passing Criteria</p>
                            <p className="font-semibold tabular-nums text-[#12151C]">
                              {branding.passingPercentage}% Minimum
                            </p>
                          </div>
                          <div>
                            <p className="text-[#64748B]">Result Status</p>
                            <p
                              className={`font-extrabold ${
                                doc.exam.absent || !overall.passed
                                  ? 'text-[#DC2626]'
                                  : 'text-[#16A34A]'
                              }`}
                            >
                              {doc.exam.absent ? 'ABSENT' : overall.passed ? 'PROMOTED / PASS' : 'NEEDS REVIEW'}
                            </p>
                          </div>
                        </div>
                      </div>
                      <MiniQrMatrix
                        value={`RC-${branding.registrationNo}-${doc.exam.studentId}-${doc.exam.examTitle}`}
                      />
                    </div>
                  </div>

                  {/* Subject-Wise Attainment Table */}
                  <div className="mt-5 overflow-hidden rounded-xl border border-[#E2E8F2]">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-[#12151C] text-white">
                          <th className="py-2.5 px-3.5 font-semibold">Subject</th>
                          <th className="py-2.5 px-3 text-right font-semibold">Max</th>
                          <th className="py-2.5 px-3 text-right font-semibold">Pass</th>
                          <th className="py-2.5 px-3 text-right font-semibold">Obtained</th>
                          <th className="py-2.5 px-3 font-semibold w-36">Attainment</th>
                          <th className="py-2.5 px-3 text-center font-semibold">Grade</th>
                          <th className="py-2.5 px-3.5 text-right font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5EAF2]">
                        {entries.map(([subject, mark]) => {
                          const subRes = getGradeFromPct(mark, branding.passingPercentage);
                          const barWidth = doc.exam.absent ? 0 : Math.min(100, Math.max(0, mark));
                          return (
                            <tr key={subject} className="hover:bg-[#F8FAFD]">
                              <td className="py-2.5 px-3.5 font-semibold text-[#12151C]">
                                {subject}
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums text-[#64748B]">
                                100
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums text-[#64748B]">
                                {branding.passingPercentage}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold tabular-nums text-[#12151C]">
                                {doc.exam.absent ? 'ABS' : mark}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-2">
                                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E2E8F2]">
                                    <div
                                      className={`h-full rounded-full ${
                                        doc.exam.absent || !subRes.passed
                                          ? 'bg-[#DC2626]'
                                          : mark >= 80
                                          ? 'bg-[#16A34A]'
                                          : 'bg-[#0077F5]'
                                      }`}
                                      style={{ width: `${barWidth}%` }}
                                    />
                                  </div>
                                  <span className="w-8 text-right text-[10px] font-semibold tabular-nums text-[#64748B]">
                                    {barWidth}%
                                  </span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-center font-bold text-[#0077F5]">
                                {doc.exam.absent ? '—' : subRes.grade}
                              </td>
                              <td className="py-2.5 px-3.5 text-right font-semibold">
                                <span
                                  className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                    doc.exam.absent || !subRes.passed
                                      ? 'bg-[#FEE2E2] text-[#DC2626]'
                                      : 'bg-[#DCFCE7] text-[#15803D]'
                                  }`}
                                >
                                  {doc.exam.absent ? 'Absent' : subRes.passed ? 'Pass' : 'Fail'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-[#12151C] bg-[#F6F8FC] font-bold">
                          <td className="py-3 px-3.5 text-[#12151C]">Grand Total</td>
                          <td className="py-3 px-3 text-right tabular-nums text-[#12151C]">
                            {totalMax}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums text-[#64748B]">
                            {entries.length * branding.passingPercentage}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums text-[#12151C]">
                            {doc.exam.absent ? 0 : totalObtained}
                          </td>
                          <td className="py-3 px-3 text-[11px] font-bold tabular-nums text-[#0077F5]">
                            {pct}% Aggregate
                          </td>
                          <td className="py-3 px-3 text-center text-[#0077F5]">
                            {doc.exam.absent ? 'F' : overall.grade}
                          </td>
                          <td className="py-3 px-3.5 text-right">
                            <span
                              className={
                                doc.exam.absent || !overall.passed
                                  ? 'text-[#DC2626]'
                                  : 'text-[#16A34A]'
                              }
                            >
                              {doc.exam.absent ? 'ABSENT' : overall.passed ? 'PASSED' : 'FAILED'}
                            </span>
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Executive Summary Cards */}
                  <div className="print-avoid-break mt-5 grid grid-cols-3 gap-3 text-center text-xs">
                    <div className="rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-3.5">
                      <p className="text-[11px] font-medium text-[#64748B]">Overall Percentage</p>
                      <p className="mt-1 font-display text-2xl font-extrabold text-[#12151C] tabular-nums">
                        {pct}%
                      </p>
                      <p className="text-[10px] font-semibold text-[#0077F5]">
                        Grade {doc.exam.absent ? 'F' : overall.grade}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#0077F5]/25 bg-[#0077F5]/[0.04] p-3.5">
                      <p className="text-[11px] font-medium text-[#475569]">Class Position / Rank</p>
                      <p className="mt-1 font-display text-2xl font-extrabold text-[#0077F5] tabular-nums">
                        {doc.rank ? `#${doc.rank}` : '—'}
                      </p>
                      <p className="text-[10px] font-medium text-[#64748B]">
                        {doc.totalInClass ? `Out of ${doc.totalInClass} students` : 'Class Merit List'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-3.5">
                      <p className="text-[11px] font-medium text-[#64748B]">Attendance Rate</p>
                      <p className="mt-1 font-display text-2xl font-extrabold text-[#12151C] tabular-nums">
                        {doc.student?.attendanceRate ?? 94}%
                      </p>
                      <p className="text-[10px] font-semibold text-[#16A34A]">Regular Standing</p>
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] px-4 py-3 text-xs text-[#475569]">
                    <span className="font-bold text-[#12151C]">Class Teacher Remarks: </span>
                    {doc.exam.absent
                      ? 'Student was marked absent for this assessment. Parents are requested to contact the examination office.'
                      : pct >= 85
                      ? 'Outstanding academic performance and consistent classroom engagement. Keep up the excellent standard!'
                      : pct >= 65
                      ? 'Commendable effort and steady academic progress across core subjects. Continued focus will yield top honors.'
                      : overall.passed
                      ? 'Satisfactory passing result. Additional guided practice in lower-scoring subjects is recommended.'
                      : 'Requires focused academic support and parent-teacher review to strengthen core subject mastery.'}
                  </div>

                  <SchoolSignatureFooter
                    branding={branding}
                    secondarySigner={{
                      title: 'Controller of Examinations',
                      subtitle: 'Academic Assessment Cell',
                    }}
                  />
                </div>
              );
            })()}

            {/* 2. FEE RECEIPT OR FEE VOUCHER / CHALLAN */}
            {(doc.kind === 'fee-receipt' || doc.kind === 'fee-voucher') && (() => {
              const discount = doc.fee.discountPKR || 0;
              const fine = doc.fee.lateFinePKR || 0;
              const isFree = doc.fee.status === 'Free';
              const netPayable = isFree ? 0 : Math.max(0, doc.fee.totalFee - discount + fine);
              const isPaid = doc.fee.status === 'Paid';
              const isPartial = doc.fee.status === 'Partial';
              return (
                <div>
                  <SchoolLetterhead
                    branding={branding}
                    docBadge={doc.kind === 'fee-voucher' ? 'Fee Challan / Voucher' : 'Official Fee Receipt'}
                    docRef={doc.fee.receiptNo}
                  />

                  <div className="mt-5 flex flex-wrap items-start justify-between gap-4 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-4 text-xs">
                    <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-3">
                      <div>
                        <p className="text-[#64748B]">Voucher / Receipt No</p>
                        <p className="font-mono font-bold text-[#0077F5]">{doc.fee.receiptNo}</p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Student Name</p>
                        <p className="font-bold text-[#12151C]">{doc.fee.studentName}</p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Class & Section</p>
                        <p className="font-semibold text-[#12151C]">{doc.fee.className}</p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Billing Month</p>
                        <p className="font-semibold text-[#12151C]">{doc.fee.month}</p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Payment Method</p>
                        <p className="font-semibold text-[#12151C]">
                          {isFree ? 'Scholarship / Fee Waived' : doc.fee.paymentMethod || 'Cash / Bank Counter'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Payment / Issue Date</p>
                        <p className="font-semibold tabular-nums text-[#12151C]">
                          {doc.fee.paymentDate}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg border-2 px-3 py-1 text-xs font-extrabold uppercase tracking-wider ${
                          isFree
                            ? 'border-[#0077F5] bg-[#EBF4FF] text-[#0077F5]'
                            : isPaid
                            ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                            : isPartial
                            ? 'border-[#D97706] bg-[#FEF3C7] text-[#B45309]'
                            : 'border-[#DC2626] bg-[#FEE2E2] text-[#B91C1C]'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {isFree ? 'FEE WAIVED (FREE)' : doc.fee.status}
                      </span>
                      <MiniQrMatrix value={`FEE-${branding.registrationNo}-${doc.fee.receiptNo}`} />
                    </div>
                  </div>

                  {/* Structured Fee Breakdown Table */}
                  <div className="mt-5 overflow-hidden rounded-xl border border-[#E2E8F2]">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-[#12151C] text-white">
                          <th className="py-2.5 px-4 font-semibold">Fee Head / Description</th>
                          <th className="py-2.5 px-4 text-right font-semibold">Amount (PKR)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5EAF2] text-sm">
                        <tr>
                          <td className="py-3 px-4 text-[#12151C] font-medium">
                            Monthly Tuition & Campus Academic Charges ({doc.fee.month})
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#12151C]">
                            {formatPKR(doc.fee.totalFee)}
                          </td>
                        </tr>
                        {discount > 0 && (
                          <tr className="bg-[#F0FDF4]/60">
                            <td className="py-2.5 px-4 text-[#15803D] font-medium">
                              Scholarship / Sibling Concession Discount
                            </td>
                            <td className="py-2.5 px-4 text-right font-semibold tabular-nums text-[#16A34A]">
                              - {formatPKR(discount)}
                            </td>
                          </tr>
                        )}
                        {fine > 0 && (
                          <tr className="bg-[#FFFBEB]/60">
                            <td className="py-2.5 px-4 text-[#B45309] font-medium">
                              Late Fee Surcharge / Fine
                            </td>
                            <td className="py-2.5 px-4 text-right font-semibold tabular-nums text-[#D97706]">
                              + {formatPKR(fine)}
                            </td>
                          </tr>
                        )}
                        <tr className="bg-[#F8FAFD]">
                          <td className="py-3 px-4 font-bold text-[#12151C]">Net Payable Amount</td>
                          <td className="py-3 px-4 text-right font-bold tabular-nums text-[#12151C]">
                            {formatPKR(netPayable)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-3 px-4 font-medium text-[#475569]">
                            Total Amount Received
                          </td>
                          <td className="py-3 px-4 text-right font-bold tabular-nums text-[#16A34A]">
                            {formatPKR(doc.fee.paidAmount)}
                          </td>
                        </tr>
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-[#12151C] bg-[#F6F8FC]">
                          <td className="py-3.5 px-4 font-bold text-[#12151C]">
                            Remaining Balance Due
                          </td>
                          <td
                            className={`py-3.5 px-4 text-right font-display text-base font-extrabold tabular-nums ${
                              isFree
                                ? 'text-[#0077F5]'
                                : doc.fee.dueAmount > 0
                                ? 'text-[#DC2626]'
                                : 'text-[#16A34A]'
                            }`}
                          >
                            {isFree
                              ? 'PKR 0 (FEE WAIVED / FREE)'
                              : `${formatPKR(doc.fee.dueAmount)} (${doc.fee.status.toUpperCase()})`}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {doc.kind === 'fee-voucher' && (
                    <div className="mt-4 rounded-xl border border-dashed border-[#0077F5]/40 bg-[#0077F5]/[0.03] px-4 py-2.5 text-[11px] text-[#475569]">
                      <strong>Payment Instructions:</strong> Please submit this challan at the
                      school accounts office or designated bank counter before the 10th of the
                      billing month to avoid late fee surcharges.
                    </div>
                  )}

                  <SchoolSignatureFooter
                    branding={branding}
                    secondarySigner={{
                      title: 'Accounts Officer / Cashier',
                      subtitle: 'Fee & Finance Desk',
                    }}
                  />
                </div>
              );
            })()}

            {/* 3. TRUE-TO-SIZE STANDARD CR80 PVC ID CARDS (54mm × 85.6mm FRONT + BACK + 300-DPI PNG EXPORT) */}
            {doc.kind === 'id-card' && (
              <div className="space-y-6">
                {/* Branded Sheet Header & Live Controls */}
                <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <SchoolLogoBadge branding={branding} sizeClass="h-10 w-10" />
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-sm font-bold text-[#12151C]">
                        {branding.schoolName} — Print-Ready {doc.category} PVC ID Cards
                      </h2>
                      <p className="text-[11px] text-[#64748B]">
                        Standard CR80 Size: <strong className="text-[#12151C]">54mm × 85.6mm</strong>{' '}
                        · Exact Print Scale · 300 DPI PNG &amp; PDF Ready
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex rounded-lg border border-[#D8E0EC] bg-white p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setShowBackSide(true)}
                        className={`rounded-md px-2.5 py-1 cursor-pointer transition-colors ${
                          showBackSide
                            ? 'bg-[#12151C] text-white'
                            : 'text-[#475569] hover:text-[#12151C]'
                        }`}
                      >
                        Front + Back
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowBackSide(false)}
                        className={`rounded-md px-2.5 py-1 cursor-pointer transition-colors ${
                          !showBackSide
                            ? 'bg-[#12151C] text-white'
                            : 'text-[#475569] hover:text-[#12151C]'
                        }`}
                      >
                        Front Only
                      </button>
                    </div>
                    <div className="flex rounded-lg border border-[#D8E0EC] bg-white p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setIdCardTemplate('navy')}
                        className={`rounded-md px-2.5 py-1 cursor-pointer transition-colors ${
                          idCardTemplate === 'navy'
                            ? 'bg-[#12151C] text-white'
                            : 'text-[#475569] hover:text-[#12151C]'
                        }`}
                      >
                        Navy
                      </button>
                      <button
                        type="button"
                        onClick={() => setIdCardTemplate('blue')}
                        className={`rounded-md px-2.5 py-1 cursor-pointer transition-colors ${
                          idCardTemplate === 'blue'
                            ? 'bg-[#0077F5] text-white'
                            : 'text-[#475569] hover:text-[#12151C]'
                        }`}
                      >
                        Blue
                      </button>
                    </div>
                  </div>
                </div>

                {/* Printable Sheet Header (Visible on Print) */}
                <div className="hidden print:block mb-3 border-b border-[#CBD5E1] pb-2 text-center">
                  <p className="font-display text-xs font-bold text-[#12151C]">
                    {branding.schoolName} · Official {doc.category} PVC Identity Cards (CR80: 54mm × 85.6mm · Session {branding.academicSession})
                  </p>
                  <p className="text-[9px] text-[#64748B]">
                    {branding.address} · {branding.phone} · Reg: {branding.registrationNo}
                  </p>
                </div>

                {/* CR80 PVC Card Pairs */}
                <div className="space-y-8">
                  {doc.items.map((item) => {
                    const isNavy = idCardTemplate === 'navy';
                    const headerBg = isNavy ? 'bg-[#12151C]' : 'bg-[#0077F5]';
                    const accentBar = isNavy ? 'bg-[#0077F5]' : 'bg-[#12151C]';

                    return (
                      <div key={item.id} className="print-avoid-break">
                        {/* Per-Card Caption & Direct Download Action (screen only) */}
                        <div className="no-print mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-[#0077F5]">{item.code}</span>
                            <span className="font-semibold text-[#12151C]">{item.name}</span>
                            <span className="text-[#64748B]">· {item.subtitle}</span>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await downloadPvcIdCardPng(
                                item,
                                branding,
                                doc.category,
                                idCardTemplate,
                                showBackSide
                              );
                              onToast?.(`Downloaded 300-DPI PVC ID Card PNG for ${item.name}`);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E0EC] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                          >
                            <Download className="h-3 w-3" />
                            <span>Download Card PNG</span>
                          </button>
                        </div>

                        {/* CR80 Card Pair Container (Exact 54mm × 85.6mm ratio: 252px × 399px on screen) */}
                        <div className="pvc-card-pair flex flex-wrap items-start justify-center gap-6">
                          {/* ================= FRONT SIDE (54mm × 85.6mm) ================= */}
                          <div className="pvc-id-card relative flex h-[399px] w-[252px] shrink-0 flex-col justify-between overflow-hidden rounded-[14px] border border-[#CBD5E1] bg-white shadow-md">
                            {/* Top Branded Header with School Logo & School Name */}
                            <div>
                              <div className={`relative ${headerBg} px-3 pt-3 pb-7 text-white`}>
                                <div className="flex items-center gap-2.5">
                                  <SchoolLogoBadge
                                    branding={branding}
                                    sizeClass="h-9 w-9"
                                    invertOnBlue={!isNavy}
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="line-clamp-2 font-display text-[11px] font-extrabold leading-tight text-white">
                                      {branding.schoolName}
                                    </p>
                                    <p className="mt-0.5 inline-block rounded bg-white/15 px-1.5 py-0.5 text-[7.5px] font-bold uppercase tracking-wider text-[#E0F2FE]">
                                      {doc.category} ID · {branding.academicSession}
                                    </p>
                                  </div>
                                </div>
                                {/* Curved bottom divider */}
                                <div
                                  className={`absolute inset-x-0 -bottom-2.5 h-5 rounded-t-[50%] bg-white border-t-[3px] ${
                                    isNavy ? 'border-[#0077F5]' : 'border-[#12151C]'
                                  }`}
                                />
                              </div>

                              {/* Centered Passport Photo */}
                              <div className="relative z-10 -mt-5 flex justify-center">
                                <PortraitAvatar
                                  photoUrl={item.photoUrl}
                                  name={item.name}
                                  sizeClass="h-[82px] w-[72px]"
                                  ringColorClass={isNavy ? 'border-[#0077F5]' : 'border-[#12151C]'}
                                />
                              </div>

                              {/* Holder Name & Class / Designation */}
                              <div className="mt-2 px-3 text-center">
                                <p className="truncate font-display text-[14px] font-extrabold leading-tight text-[#12151C]">
                                  {item.name}
                                </p>
                                <span
                                  className={`mt-1 inline-block max-w-full truncate rounded-md px-2.5 py-0.5 text-[9.5px] font-bold ${
                                    isNavy
                                      ? 'bg-[#0077F5]/10 text-[#0077F5]'
                                      : 'bg-[#12151C]/10 text-[#12151C]'
                                  }`}
                                >
                                  {item.subtitle}
                                </span>
                              </div>

                              {/* Essential Identity Details (ID No, Phone, Guardian/Qual, Location) */}
                              <div className="mx-3 mt-2.5 space-y-1.5 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] px-2.5 py-2 text-[9px]">
                                <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F2] pb-1">
                                  <span className="font-semibold uppercase text-[#64748B]">
                                    {doc.category === 'Student' ? 'ID / Roll' : 'Emp ID'}
                                  </span>
                                  <span className="font-mono font-bold text-[#0077F5]">
                                    {item.code}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F2] pb-1">
                                  <span className="font-semibold uppercase text-[#64748B]">
                                    Number
                                  </span>
                                  <span className="truncate font-mono font-bold tabular-nums text-[#12151C]">
                                    {item.phone}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F2] pb-1">
                                  <span className="shrink-0 font-semibold uppercase text-[#64748B]">
                                    {item.meta1Label}
                                  </span>
                                  <span className="truncate font-semibold text-[#12151C]">
                                    {item.meta1Value}
                                  </span>
                                </div>
                                <div className="flex items-start justify-between gap-2">
                                  <span className="shrink-0 font-semibold uppercase text-[#64748B]">
                                    Location
                                  </span>
                                  <span className="line-clamp-2 text-right font-semibold leading-tight text-[#12151C]">
                                    {item.location}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Bottom Campus Address Strip on Front */}
                            <div className={`${headerBg} text-white`}>
                              <div className={`h-1 w-full ${accentBar}`} />
                              <div className="px-2.5 py-2 text-center">
                                <p className="text-[7px] font-bold uppercase tracking-wider text-[#93C5FD]">
                                  School Campus Address
                                </p>
                                <p className="mt-0.5 line-clamp-2 text-[8.5px] font-medium leading-tight text-white/95">
                                  {branding.address}
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* ================= BACK SIDE (54mm × 85.6mm) ================= */}
                          {showBackSide && (
                            <div className="pvc-id-card relative flex h-[399px] w-[252px] shrink-0 flex-col justify-between overflow-hidden rounded-[14px] border border-[#CBD5E1] bg-white shadow-md">
                              <div>
                                {/* Back Header Band */}
                                <div className={`${headerBg} px-3 py-2.5 text-white`}>
                                  <div className="flex items-center gap-2">
                                    <SchoolLogoBadge
                                      branding={branding}
                                      sizeClass="h-7 w-7"
                                      invertOnBlue={!isNavy}
                                    />
                                    <div className="min-w-0">
                                      <p className="truncate font-display text-[10px] font-extrabold text-white">
                                        {branding.schoolName}
                                      </p>
                                      <p className="truncate text-[7.5px] text-white/75 tabular-nums">
                                        Reg: {branding.registrationNo}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                                <div className={`h-1 w-full ${accentBar}`} />

                                {/* Secondary Holder Info */}
                                <div className="mx-3 mt-2.5 space-y-1.5 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] px-2.5 py-2 text-[8.5px]">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold uppercase text-[#64748B]">
                                      {item.meta2Label}
                                    </span>
                                    <span className="truncate font-bold text-[#12151C]">
                                      {item.meta2Value}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold uppercase text-[#64748B]">
                                      Emergency
                                    </span>
                                    <span className="font-mono font-bold tabular-nums text-[#12151C]">
                                      {item.emergencyPhone || item.phone}
                                    </span>
                                  </div>
                                  <div className="flex items-start justify-between gap-2 border-t border-[#E2E8F2] pt-1">
                                    <span className="shrink-0 font-semibold uppercase text-[#64748B]">
                                      Address
                                    </span>
                                    <span className="line-clamp-2 text-right font-medium leading-tight text-[#12151C]">
                                      {item.location}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F2] pt-1">
                                    <span className="font-semibold uppercase text-[#64748B]">
                                      Valid Session
                                    </span>
                                    <span className="font-bold text-[#0077F5]">
                                      {item.validThru || branding.academicSession}
                                    </span>
                                  </div>
                                </div>

                                {/* QR Verification Row */}
                                <div className="mx-3 mt-2.5 flex items-center gap-2.5 rounded-xl border border-[#E2E8F2] bg-white p-2">
                                  <MiniQrMatrix
                                    value={`${branding.registrationNo}-${item.code}-${item.name}`}
                                    sizeClass="h-12 w-12"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-[7.5px] font-extrabold uppercase tracking-wider text-[#0077F5]">
                                      Campus Gate Verification
                                    </p>
                                    <p className="font-mono text-[9.5px] font-bold text-[#12151C]">
                                      {item.code}
                                    </p>
                                    <p className="mt-0.5 text-[7.5px] leading-tight text-[#64748B]">
                                      Official QR badge issued by {branding.schoolName}.
                                    </p>
                                  </div>
                                </div>

                                {/* Official Circular Stamp + Principal Signature */}
                                <div className="mx-3 mt-3 flex items-end justify-between gap-2">
                                  <OfficialStampSeal branding={branding} compact />
                                  <div className="flex-1 text-center">
                                    <p className="font-display text-sm italic font-bold text-[#12151C] leading-none">
                                      {branding.principalSignature}
                                    </p>
                                    <div className="mt-1 border-t border-[#94A3B8] pt-0.5">
                                      <p className="truncate text-[8px] font-bold text-[#12151C]">
                                        {branding.principalName}
                                      </p>
                                      <p className="text-[7px] text-[#64748B]">
                                        Authorized Principal
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Back Institutional Footer */}
                              <div>
                                <div className="border-t border-[#E2E8F2] bg-[#F6F8FC] px-2.5 py-2 text-center">
                                  <p className="truncate font-display text-[9px] font-extrabold text-[#12151C]">
                                    {branding.schoolName}
                                  </p>
                                  <p className="line-clamp-2 text-[7.5px] leading-tight text-[#475569]">
                                    {branding.address}
                                  </p>
                                  <p className="mt-0.5 truncate text-[7.5px] font-semibold text-[#0077F5] tabular-nums">
                                    {branding.phone} · {branding.email}
                                  </p>
                                </div>
                                <div className={`${headerBg} px-2 py-1.5 text-center`}>
                                  <p className="text-[6.5px] font-semibold uppercase tracking-wider text-white/85">
                                    If found, please return to school office
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. CERTIFICATES (ALL 5 AUTO-FILLED TYPES) */}
            {doc.kind === 'certificate' && (() => {
              const s = doc.student;
              const bodyMap: Record<CertificateType, string> = {
                'Bonafide Certificate': `This is to certify that ${s.name}, son/daughter of ${s.guardianName}, bearing Admission No. ${s.admissionNo} (Registration No. ${s.registrationNo || 'N/A'}), is a bonafide student of ${branding.schoolName} enrolled in ${s.className} (Section ${s.section}) during the academic session ${branding.academicSession}.`,
                'School Leaving Certificate': `This is to certify that ${s.name}, son/daughter of ${s.guardianName} (Admission No. ${s.admissionNo}), attended ${branding.schoolName} from ${s.admissionDate} until ${getTodayISO()} in ${s.className} (Section ${s.section}). All school dues have been cleared and the student is leaving the institution in good standing.`,
                'Transfer Certificate': `This Transfer Certificate is formally issued to ${s.name}, son/daughter of ${s.guardianName} (Admission No. ${s.admissionNo}), who was studying in ${s.className} (Section ${s.section}) for session ${branding.academicSession}, to facilitate seamless transfer and admission to another recognized institution.`,
                'Character Certificate': `This is to certify that ${s.name}, son/daughter of ${s.guardianName} (Admission No. ${s.admissionNo}), a student of ${s.className} (Section ${s.section}) at ${branding.schoolName}, bears an exemplary moral character, disciplined conduct, and has maintained ${s.attendanceRate}% attendance throughout the session.`,
                'Study Certificate': `This is to certify that ${s.name}, son/daughter of ${s.guardianName} (Admission No. ${s.admissionNo}), is a regular full-time student enrolled in ${s.className} (Section ${s.section}) at ${branding.schoolName} for the academic year ${branding.academicSession}.`,
              };
              return (
                <div className="rounded-xl border-2 border-[#12151C]/20 p-5 sm:p-7">
                  <SchoolLetterhead
                    branding={branding}
                    docBadge={doc.certificateType}
                    docRef={s.admissionNo}
                  />
                  <div className="my-7 text-center">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0077F5]/10 px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#0077F5]">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      To Whom It May Concern
                    </div>
                    <h1 className="mt-3 font-display text-2xl font-extrabold uppercase tracking-tight text-[#12151C]">
                      {doc.certificateType}
                    </h1>
                    <div className="mx-auto mt-2.5 h-1 w-20 rounded-full bg-[#0077F5]" />
                  </div>
                  <p className="text-sm leading-8 text-[#1E293B]">
                    {bodyMap[doc.certificateType]}
                  </p>
                  {doc.remarks && (
                    <p className="mt-4 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-3.5 text-xs text-[#475569]">
                      <strong className="text-[#12151C]">Official Remarks:</strong> {doc.remarks}
                    </p>
                  )}
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-4 text-xs">
                    <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-3">
                      <div>
                        <p className="text-[#64748B]">Admission No</p>
                        <p className="font-mono font-bold text-[#0077F5]">{s.admissionNo}</p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Date of Birth</p>
                        <p className="font-semibold tabular-nums text-[#12151C]">
                          {s.dob || 'On Record'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Class & Section</p>
                        <p className="font-semibold text-[#12151C]">
                          {s.className} — Section {s.section}
                        </p>
                      </div>
                    </div>
                    <MiniQrMatrix
                      value={`CERT-${branding.registrationNo}-${s.admissionNo}-${doc.certificateType}`}
                    />
                  </div>
                  <SchoolSignatureFooter branding={branding} />
                </div>
              );
            })()}

            {/* 5. SALARY SLIP */}
            {doc.kind === 'salary-slip' && (() => {
              const net = Math.max(0, doc.basicSalary + doc.allowances - doc.deductions);
              return (
                <div>
                  <SchoolLetterhead
                    branding={branding}
                    docBadge="Monthly Salary Slip"
                    docRef={doc.employeeId}
                  />

                  <div className="mt-5 flex flex-wrap items-start justify-between gap-4 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-4 text-xs">
                    <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
                      <div>
                        <p className="text-[#64748B]">Employee Name</p>
                        <p className="font-bold text-[#12151C]">{doc.memberName}</p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Employee ID</p>
                        <p className="font-mono font-bold text-[#0077F5]">{doc.employeeId}</p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Designation / Dept</p>
                        <p className="font-semibold text-[#12151C]">
                          {doc.designation} ({doc.department})
                        </p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Payroll Period</p>
                        <p className="font-semibold text-[#12151C]">{doc.month}</p>
                      </div>
                    </div>
                    <MiniQrMatrix value={`SAL-${doc.employeeId}-${doc.month}`} />
                  </div>

                  <div className="mt-5 overflow-hidden rounded-xl border border-[#E2E8F2]">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-[#12151C] text-white">
                          <th className="py-2.5 px-4 font-semibold">Payroll Component</th>
                          <th className="py-2.5 px-4 font-semibold">Type</th>
                          <th className="py-2.5 px-4 text-right font-semibold">Amount (PKR)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5EAF2] text-sm">
                        <tr>
                          <td className="py-3 px-4 font-medium text-[#12151C]">
                            Basic Monthly Salary
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold text-[#475569]">
                            Base Pay
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#12151C]">
                            {formatPKR(doc.basicSalary)}
                          </td>
                        </tr>
                        <tr className="bg-[#F0FDF4]/60">
                          <td className="py-3 px-4 font-medium text-[#12151C]">
                            Campus & Conveyance Allowances
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold text-[#16A34A]">
                            Earning (+)
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#16A34A]">
                            + {formatPKR(doc.allowances)}
                          </td>
                        </tr>
                        <tr className="bg-[#FEF2F2]/60">
                          <td className="py-3 px-4 font-medium text-[#12151C]">
                            Attendance / Tax Deductions ({doc.attendanceDays} days present)
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold text-[#DC2626]">
                            Deduction (-)
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#DC2626]">
                            - {formatPKR(doc.deductions)}
                          </td>
                        </tr>
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-[#12151C] bg-[#F6F8FC]">
                          <td colSpan={2} className="py-3.5 px-4 font-bold text-[#12151C]">
                            Net Payable Salary Disbursed
                          </td>
                          <td className="py-3.5 px-4 text-right font-display text-lg font-extrabold tabular-nums text-[#0077F5]">
                            {formatPKR(net)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  <SchoolSignatureFooter
                    branding={branding}
                    secondarySigner={{
                      title: 'Payroll & HR Officer',
                      subtitle: 'Accounts & Disbursement',
                    }}
                  />
                </div>
              );
            })()}

            {/* 6. ADMISSION FORM */}
            {doc.kind === 'admission-form' && (
              <div>
                <SchoolLetterhead
                  branding={branding}
                  docBadge="Student Admission Dossier"
                  docRef={doc.student.admissionNo}
                />

                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Left: Student Identity & Photo */}
                  <div className="rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-4 text-xs space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#0077F5]">
                          <GraduationCap className="h-3.5 w-3.5" />
                          Student Identity &amp; Placement
                        </p>
                        <p className="mt-2 text-[#64748B]">Student Full Name</p>
                        <p className="font-display text-base font-bold text-[#12151C]">
                          {doc.student.name}
                        </p>
                        <p className="mt-1 font-mono text-[11px] font-bold text-[#0077F5]">
                          {doc.student.admissionNo}
                        </p>
                      </div>
                      <PortraitAvatar
                        photoUrl={doc.student.photoUrl}
                        name={doc.student.name}
                        sizeClass="h-20 w-18"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3 border-t border-[#E2E8F2] pt-2.5">
                      <div>
                        <p className="text-[#64748B]">Registration No</p>
                        <p className="font-mono font-semibold text-[#12151C]">
                          {doc.student.registrationNo || 'On File'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Class &amp; Section</p>
                        <p className="font-semibold text-[#12151C]">
                          {doc.student.className} — Section {doc.student.section}
                        </p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-[#64748B]">Gender &amp; Date of Birth</p>
                        <p className="font-semibold text-[#12151C]">
                          {doc.student.gender || '—'} · {doc.student.dob || '—'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right: Guardian & Enrollment */}
                  <div className="rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-4 text-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#0077F5]">
                        <Building2 className="h-3.5 w-3.5" />
                        Guardian & Enrollment Record
                      </p>
                      <MiniQrMatrix
                        value={`ADM-${branding.registrationNo}-${doc.student.admissionNo}`}
                        sizeClass="h-10 w-10"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="col-span-2">
                        <p className="text-[#64748B]">
                          Guardian Name ({doc.student.guardianRelation || 'Parent'})
                        </p>
                        <p className="font-bold text-[#12151C]">{doc.student.guardianName}</p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Primary Contact</p>
                        <p className="font-semibold tabular-nums text-[#12151C]">
                          {doc.student.phone}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Emergency Phone</p>
                        <p className="font-semibold tabular-nums text-[#12151C]">
                          {doc.student.emergencyPhone || doc.student.phone}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Admission Date</p>
                        <p className="font-semibold tabular-nums text-[#12151C]">
                          {doc.student.admissionDate}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Enrollment Status</p>
                        <p className="font-bold text-[#16A34A]">
                          {doc.student.status || 'Active'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Full-width Residential & Previous School */}
                  <div className="sm:col-span-2 grid grid-cols-1 gap-3 rounded-xl border border-[#E2E8F2] p-4 text-xs sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <p className="text-[#64748B]">Residential Address</p>
                      <p className="font-semibold text-[#12151C]">
                        {doc.student.address || 'Verified on school admission register'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Previous Institution</p>
                      <p className="font-semibold text-[#12151C]">
                        {doc.student.previousSchool || 'Direct New Admission'}
                      </p>
                    </div>
                  </div>
                </div>

                <SchoolSignatureFooter
                  branding={branding}
                  secondarySigner={{
                    title: 'Parent / Guardian Signature',
                    subtitle: 'Declaration & Verification',
                  }}
                />
              </div>
            )}

            {/* 7. FINANCIAL STATEMENT (COMPLETE INCOME + EXPENSE LEDGER) */}
            {doc.kind === 'financial-statement' && (() => {
              const totalIncome = doc.feeCollected + doc.otherIncome;
              const totalExpenses = doc.expenses.reduce((s, e) => s + e.amountPKR, 0);
              const net = totalIncome - totalExpenses;
              return (
                <div>
                  <SchoolLetterhead
                    branding={branding}
                    docBadge="Financial Statement"
                    docRef={doc.periodLabel}
                  />

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] px-4 py-2.5 text-xs">
                    <span className="font-semibold text-[#475569]">
                      Reporting Period: <strong className="text-[#12151C]">{doc.periodLabel}</strong>
                    </span>
                    <span className="font-semibold text-[#0077F5]">
                      Income Entries: {doc.incomes.length + 1} · Expense Vouchers: {doc.expenses.length}
                    </span>
                  </div>

                  {/* 4 Executive Financial KPIs */}
                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                    <div className="rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-3.5">
                      <p className="text-[#64748B]">Fee Collection</p>
                      <p className="mt-1 font-display text-base font-extrabold text-[#12151C] tabular-nums">
                        {formatPKR(doc.feeCollected)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E2E8F2] bg-[#F0FDF4] p-3.5">
                      <p className="text-[#15803D]">Total Income</p>
                      <p className="mt-1 font-display text-base font-extrabold text-[#16A34A] tabular-nums">
                        {formatPKR(totalIncome)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E2E8F2] bg-[#FEF2F2] p-3.5">
                      <p className="text-[#B91C1C]">Total Expenses</p>
                      <p className="mt-1 font-display text-base font-extrabold text-[#DC2626] tabular-nums">
                        {formatPKR(totalExpenses)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#0077F5]/30 bg-[#0077F5]/[0.05] p-3.5">
                      <p className="text-[#1E40AF]">Net Cashflow Balance</p>
                      <p
                        className={`mt-1 font-display text-base font-extrabold tabular-nums ${
                          net >= 0 ? 'text-[#0077F5]' : 'text-[#DC2626]'
                        }`}
                      >
                        {formatPKR(net)}
                      </p>
                    </div>
                  </div>

                  {/* SECTION A: ITEMIZED INCOME RECORDS TABLE */}
                  <div className="mt-6">
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#12151C]">
                        <FileSpreadsheet className="h-3.5 w-3.5 text-[#16A34A]" />
                        Part A — Income & Fee Revenue Ledger
                      </h4>
                      <span className="text-[11px] font-bold tabular-nums text-[#16A34A]">
                        Subtotal: {formatPKR(totalIncome)}
                      </span>
                    </div>
                    <div className="overflow-hidden rounded-xl border border-[#E2E8F2]">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="bg-[#12151C] text-white">
                            <th className="py-2 px-3 font-semibold">Date / Ref</th>
                            <th className="py-2 px-3 font-semibold">Income Head / Title</th>
                            <th className="py-2 px-3 font-semibold">Category</th>
                            <th className="py-2 px-3 text-right font-semibold">Amount (PKR)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5EAF2]">
                          <tr className="bg-[#F0FDF4]/50">
                            <td className="py-2.5 px-3 font-mono text-[#15803D]">FEE-LEDGER</td>
                            <td className="py-2.5 px-3 font-bold text-[#12151C]">
                              Student Tuition & Campus Fee Collection
                            </td>
                            <td className="py-2.5 px-3 text-[#475569]">Student Fees</td>
                            <td className="py-2.5 px-3 text-right font-bold tabular-nums text-[#16A34A]">
                              {formatPKR(doc.feeCollected)}
                            </td>
                          </tr>
                          {doc.incomes.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="py-3 px-3 text-center text-[#64748B]">
                                No additional miscellaneous income records in this period.
                              </td>
                            </tr>
                          ) : (
                            doc.incomes.map((inc) => (
                              <tr key={inc.id}>
                                <td className="py-2 px-3 font-mono tabular-nums text-[#475569]">
                                  {inc.receiptNo || inc.date}
                                </td>
                                <td className="py-2 px-3 font-semibold text-[#12151C]">
                                  {inc.title}
                                </td>
                                <td className="py-2 px-3 text-[#475569]">{inc.category}</td>
                                <td className="py-2 px-3 text-right font-semibold tabular-nums text-[#16A34A]">
                                  {formatPKR(inc.amountPKR)}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                        <tfoot>
                          <tr className="border-t border-[#12151C]/20 bg-[#F8FAFD] font-bold">
                            <td colSpan={3} className="py-2.5 px-3 text-[#12151C]">
                              Total Revenue & Income
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums text-[#16A34A]">
                              {formatPKR(totalIncome)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                  {/* SECTION B: ITEMIZED EXPENSE VOUCHERS TABLE */}
                  <div className="mt-6">
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#12151C]">
                        <Receipt className="h-3.5 w-3.5 text-[#DC2626]" />
                        Part B — Expense Vouchers & Disbursements ({doc.expenses.length})
                      </h4>
                      <span className="text-[11px] font-bold tabular-nums text-[#DC2626]">
                        Subtotal: {formatPKR(totalExpenses)}
                      </span>
                    </div>
                    <div className="overflow-hidden rounded-xl border border-[#E2E8F2]">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="bg-[#12151C] text-white">
                            <th className="py-2 px-3 font-semibold">Voucher</th>
                            <th className="py-2 px-3 font-semibold">Date</th>
                            <th className="py-2 px-3 font-semibold">Description</th>
                            <th className="py-2 px-3 font-semibold">Category</th>
                            <th className="py-2 px-3 text-right font-semibold">Amount (PKR)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5EAF2]">
                          {doc.expenses.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-3 px-3 text-center text-[#64748B]">
                                No expense vouchers recorded for this period.
                              </td>
                            </tr>
                          ) : (
                            doc.expenses.map((e) => (
                              <tr key={e.id}>
                                <td className="py-2 px-3 font-mono text-[#0077F5]">
                                  {e.voucherNo}
                                </td>
                                <td className="py-2 px-3 tabular-nums text-[#64748B]">{e.date}</td>
                                <td className="py-2 px-3 font-semibold text-[#12151C]">
                                  {e.title}
                                </td>
                                <td className="py-2 px-3 text-[#475569]">{e.category}</td>
                                <td className="py-2 px-3 text-right font-semibold tabular-nums text-[#DC2626]">
                                  {formatPKR(e.amountPKR)}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                        <tfoot>
                          <tr className="border-t border-[#12151C]/20 bg-[#F8FAFD] font-bold">
                            <td colSpan={4} className="py-2.5 px-3 text-[#12151C]">
                              Total Operating Expenses
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums text-[#DC2626]">
                              {formatPKR(totalExpenses)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                  <SchoolSignatureFooter
                    branding={branding}
                    secondarySigner={{
                      title: 'Chief Accountant / Bursar',
                      subtitle: 'Prepared & Audited By',
                    }}
                  />
                </div>
              );
            })()}

            {/* 8. ATTENDANCE SHEET */}
            {doc.kind === 'attendance-sheet' && (() => {
              const presentCount = doc.rows.filter((r) => r.status === 'Present').length;
              const absentCount = doc.rows.filter((r) => r.status === 'Absent').length;
              const lateCount = doc.rows.filter((r) => r.status === 'Late').length;
              const leaveCount = doc.rows.filter((r) => r.status === 'Leave').length;
              const rate = doc.rows.length
                ? Math.round(((presentCount + lateCount) / doc.rows.length) * 100)
                : 0;
              return (
                <div>
                  <SchoolLetterhead
                    branding={branding}
                    docBadge="Daily Attendance Register"
                    docRef={doc.date}
                  />

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] px-4 py-3 text-xs">
                    <div className="flex flex-wrap items-center gap-4 text-[#475569]">
                      <span>
                        Class Filter: <strong className="text-[#12151C]">{doc.classLabel}</strong>
                      </span>
                      <span className="tabular-nums">
                        Date: <strong className="text-[#12151C]">{doc.date}</strong>
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 font-semibold tabular-nums">
                      <span className="rounded bg-[#DCFCE7] px-2 py-0.5 text-[#15803D]">
                        Present: {presentCount}
                      </span>
                      <span className="rounded bg-[#FEE2E2] px-2 py-0.5 text-[#B91C1C]">
                        Absent: {absentCount}
                      </span>
                      <span className="rounded bg-[#FEF3C7] px-2 py-0.5 text-[#B45309]">
                        Late: {lateCount}
                      </span>
                      {leaveCount > 0 && (
                        <span className="rounded bg-[#E0F2FE] px-2 py-0.5 text-[#0369A1]">
                          Leave: {leaveCount}
                        </span>
                      )}
                      <span className="rounded bg-[#12151C] px-2 py-0.5 text-white">
                        {rate}% Rate
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 overflow-hidden rounded-xl border border-[#E2E8F2]">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-[#12151C] text-white">
                          <th className="py-2.5 px-3 font-semibold">#</th>
                          <th className="py-2.5 px-3 font-semibold">Admission No</th>
                          <th className="py-2.5 px-3 font-semibold">Student Name</th>
                          <th className="py-2.5 px-3 font-semibold">Class & Section</th>
                          <th className="py-2.5 px-3 text-right font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5EAF2]">
                        {doc.rows.map(({ student, status }, idx) => (
                          <tr key={student.id}>
                            <td className="py-2 px-3 tabular-nums text-[#64748B]">{idx + 1}</td>
                            <td className="py-2 px-3 font-mono font-semibold text-[#0077F5]">
                              {student.admissionNo}
                            </td>
                            <td className="py-2 px-3 font-semibold text-[#12151C]">
                              {student.name}
                            </td>
                            <td className="py-2 px-3 text-[#475569]">
                              {student.className} — {student.section}
                            </td>
                            <td className="py-2 px-3 text-right">
                              <span
                                className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                  status === 'Present'
                                    ? 'bg-[#DCFCE7] text-[#15803D]'
                                    : status === 'Absent'
                                    ? 'bg-[#FEE2E2] text-[#B91C1C]'
                                    : status === 'Late'
                                    ? 'bg-[#FEF3C7] text-[#B45309]'
                                    : 'bg-[#E0F2FE] text-[#0369A1]'
                                }`}
                              >
                                {status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <SchoolSignatureFooter
                    branding={branding}
                    issueDate={doc.date}
                    secondarySigner={{
                      title: 'Class Teacher / Attendance Officer',
                      subtitle: 'Daily Register Verified By',
                    }}
                  />
                </div>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
};

/* Helper builders for CR80 PVC ID card payloads */
export function buildStudentIdCardItem(s: StudentRecord): IdCardItemData {
  return {
    id: s.id,
    name: s.name,
    code: s.admissionNo,
    subtitle: `${s.className} · Section ${s.section}`,
    meta1Label: 'Guardian',
    meta1Value: s.guardianName,
    meta2Label: 'Date of Birth',
    meta2Value: s.dob || 'On Record',
    phone: s.phone,
    emergencyPhone: s.emergencyPhone || s.phone,
    location: s.address || 'Residential address on school file',
    photoUrl: s.photoUrl,
    gender: s.gender,
    validThru: s.academicSession || '2026–2027',
  };
}

export function buildTeacherIdCardItem(t: TeacherRecord): IdCardItemData {
  return {
    id: t.id,
    name: t.name,
    code: t.employeeId,
    subtitle: `Faculty · ${t.subject}`,
    meta1Label: 'Qualification',
    meta1Value: t.qualification,
    meta2Label: 'Classes',
    meta2Value: t.assignedClasses || 'Campus Faculty',
    phone: t.phone,
    emergencyPhone: t.phone,
    location: t.address || 'Faculty address on HR file',
    photoUrl: t.photoUrl,
    gender: t.gender,
  };
}

export function buildStaffIdCardItem(st: StaffMemberRecord): IdCardItemData {
  return {
    id: st.id,
    name: st.name,
    code: st.employeeId,
    subtitle: `${st.designation} · ${st.department}`,
    meta1Label: 'Department',
    meta1Value: st.department,
    meta2Label: 'Joined',
    meta2Value: st.joiningDate,
    phone: st.phone,
    emergencyPhone: st.phone,
    location: st.address || 'Staff address on HR file',
    photoUrl: st.photoUrl,
  };
}
