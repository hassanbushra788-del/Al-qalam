import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Printer, Search, X } from 'lucide-react';
import type {
  ClassRoom,
  FeeAccount,
  FeePayment,
  FeeSlotSummary,
  FeeType,
  Student,
} from '../types/kindergarten';
import {
  formatAmount,
  getFeeSlotSummary,
  normalizeArabic,
} from '../utils/finance';
import { FeeSlotEditor } from './FeeSlotEditor';
import { SectionHeader } from './SectionHeader';
import { StudentAvatar } from './StudentAvatar';

interface UnifiedLedgerSectionProps {
  students: Student[];
  classes: ClassRoom[];
  feeAccounts: FeeAccount[];
  feePayments: FeePayment[];
  onSaveRequired: (params: {
    studentId: number;
    feeType: string;
    installmentNo: number;
    requiredAmount: number;
  }) => Promise<void>;
  onAddPayment: (params: {
    studentId: number;
    feeType: string;
    installmentNo: number;
    amount: number;
    paymentDate: string;
    notes?: string;
  }) => Promise<void>;
  onUpdatePayment: (
    paymentId: number,
    params: { amount: number; paymentDate: string; notes?: string },
  ) => Promise<void>;
  onDeletePayment: (payment: FeePayment) => void;
  onOpenStudent: (student: Student) => void;
}

const COLUMNS: Array<{
  key: string;
  label: string;
  feeType: FeeType;
  installmentNo: number;
}> = [
  { key: 'reg', label: 'التسجيل', feeType: 'registration', installmentNo: 0 },
  { key: 'uni', label: 'اللبس', feeType: 'uniform', installmentNo: 0 },
  { key: 'bok', label: 'الكتب', feeType: 'books', installmentNo: 0 },
  { key: 'tui1', label: 'الدراسة 1', feeType: 'tuition', installmentNo: 1 },
  { key: 'tui2', label: 'الدراسة 2', feeType: 'tuition', installmentNo: 2 },
  { key: 'tui3', label: 'الدراسة 3', feeType: 'tuition', installmentNo: 3 },
  { key: 'tr1', label: 'ترحيل 1', feeType: 'transport', installmentNo: 1 },
  { key: 'tr2', label: 'ترحيل 2', feeType: 'transport', installmentNo: 2 },
  { key: 'tr3', label: 'ترحيل 3', feeType: 'transport', installmentNo: 3 },
  { key: 'tr4', label: 'ترحيل 4', feeType: 'transport', installmentNo: 4 },
  { key: 'tr5', label: 'ترحيل 5', feeType: 'transport', installmentNo: 5 },
  { key: 'tr6', label: 'ترحيل 6', feeType: 'transport', installmentNo: 6 },
  { key: 'tr7', label: 'ترحيل 7', feeType: 'transport', installmentNo: 7 },
];

export const UnifiedLedgerSection: React.FC<UnifiedLedgerSectionProps> = ({
  students,
  classes,
  feeAccounts,
  feePayments,
  onSaveRequired,
  onAddPayment,
  onUpdatePayment,
  onDeletePayment,
  onOpenStudent,
}) => {
  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [activeCell, setActiveCell] = useState<{
    studentId: number;
    feeType: FeeType;
    installmentNo: number;
  } | null>(null);

  const classMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of classes) map.set(c.id, c.name);
    return map;
  }, [classes]);

  const filteredStudents = useMemo(() => {
    const q = normalizeArabic(query);
    return students.filter((s) => {
      if (q && !normalizeArabic(s.fullName).includes(q)) return false;
      if (classFilter === 'unassigned') return s.classId === null;
      if (classFilter !== 'all') return String(s.classId) === classFilter;
      return true;
    });
  }, [students, query, classFilter]);

  const activeModalData = useMemo(() => {
    if (!activeCell) return null;
    const student = students.find((s) => s.id === activeCell.studentId);
    if (!student) return null;
    const slot = getFeeSlotSummary(
      student.id,
      activeCell.feeType,
      activeCell.installmentNo,
      feeAccounts,
      feePayments,
      student,
    );
    return { student, slot };
  }, [activeCell, students, feeAccounts, feePayments]);

  const renderCell = (student: Student, slot: FeeSlotSummary) => {
    let cellClass = 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100';
    let statusText = 'غير محدد';

    if (slot.status === 'paid') {
      cellClass = 'bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200';
      statusText = 'مسدد';
    } else if (slot.status === 'partial') {
      cellClass = 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200';
      statusText = 'جزئي';
    } else if (slot.status === 'unpaid') {
      cellClass = 'bg-rose-100 text-rose-900 border-rose-300 hover:bg-rose-200';
      statusText = 'غير مسدد';
    }

    return (
      <button
        type="button"
        onClick={() =>
          setActiveCell({
            studentId: student.id,
            feeType: slot.feeType,
            installmentNo: slot.installmentNo,
          })
        }
        className={`w-full rounded-xl border px-2 py-1.5 text-center transition-all active:scale-95 ${cellClass}`}
        title={`${slot.label} — المطلوب: ${formatAmount(slot.required)} | المدفوع: ${formatAmount(slot.paid)}`}
      >
        <div className="text-[11px] font-extrabold leading-tight">{statusText}</div>
        {(slot.required > 0 || slot.paid > 0) && (
          <div className="mt-0.5 text-[10px] tabular-nums opacity-90">
            {formatAmount(slot.paid)}/{formatAmount(slot.required)}
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="الجدول المالي الموحد لجميع الطلاب"
        subtitle="اضغط على أي خانة لعرض تفاصيلها أو إضافة دفعة جديدة أو تعديل الرسوم مع تحديث تلقائي فوري."
        icon={<FileSpreadsheet className="h-7 w-7" />}
        gradientClass="from-[#154388] to-[#3b82f6]"
        rightContent={
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50 active:scale-[0.98]"
          >
            <Printer className="h-4 w-4 text-[#154388]" />
            طباعة الجدول
          </button>
        }
      />

      <div className="saas-card rounded-2xl p-5 no-print">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[240px]">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="بحث باسم الطالب..."
                className="modern-input w-full py-2.5 pr-10 pl-3 text-sm"
              />
            </div>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="modern-input px-3.5 py-2.5 text-sm"
            >
              <option value="all">جميع الفصول</option>
              <option value="unassigned">بدون فصل</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs font-extrabold">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-100 px-3 py-1.5 text-emerald-900">
              الأخضر: تم السداد بالكامل
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-100 px-3 py-1.5 text-amber-900">
              الأصفر: سداد جزئي
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-100 px-3 py-1.5 text-rose-900">
              الأحمر: لم يتم السداد
            </span>
          </div>
        </div>
      </div>

      {/* Unified Financial Matrix */}
      <div className="saas-card overflow-x-auto rounded-2xl print-page">
        <table className="min-w-[1260px] w-full border-collapse text-right text-xs">
          <thead className="bg-gradient-to-l from-slate-100 to-slate-50 text-slate-800">
            <tr>
              <th className="sticky right-0 z-10 border-b border-l border-slate-200 bg-slate-100 px-4 py-3.5 text-right font-extrabold min-w-[210px]">
                اسم الطالب
              </th>
              {COLUMNS.map((col) => (
                <th
                  key={col.key}
                  className="border-b border-l border-slate-200 px-2 py-3.5 text-center font-extrabold whitespace-nowrap"
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={14} className="p-10 text-center text-sm text-slate-500">
                  لا يوجد طلاب مطابقون للبحث أو التصفية.
                </td>
              </tr>
            ) : (
              filteredStudents.map((student) => (
                <tr key={student.id} className="transition-colors hover:bg-blue-50/30">
                  <td className="sticky right-0 z-10 border-l border-slate-200 bg-white px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <StudentAvatar
                        name={student.fullName}
                        photoData={student.photoData}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onOpenStudent(student)}
                          className="block truncate font-extrabold text-slate-900 hover:text-[#154388] hover:underline"
                        >
                          {student.fullName}
                        </button>
                        <div className="text-[11px] text-slate-500">
                          {student.classId ? classMap.get(student.classId) ?? '' : 'بدون فصل'}
                        </div>
                      </div>
                    </div>
                  </td>

                  {COLUMNS.map((col) => {
                    const slot = getFeeSlotSummary(
                      student.id,
                      col.feeType,
                      col.installmentNo,
                      feeAccounts,
                      feePayments,
                      student,
                    );
                    return (
                      <td key={col.key} className="border-l border-slate-100 p-1.5 align-middle">
                        {renderCell(student, slot)}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Inline Cell Detail & Payment Modal */}
      {activeModalData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-3">
                <StudentAvatar
                  name={activeModalData.student.fullName}
                  photoData={activeModalData.student.photoData}
                  size="md"
                />
                <div>
                  <div className="text-base font-extrabold text-slate-900">
                    {activeModalData.student.fullName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {activeModalData.student.classId
                      ? `الفصل: ${classMap.get(activeModalData.student.classId) ?? ''}`
                      : 'غير موزع على فصل'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCell(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <FeeSlotEditor
              studentId={activeModalData.student.id}
              slot={activeModalData.slot}
              onSaveRequired={onSaveRequired}
              onAddPayment={onAddPayment}
              onUpdatePayment={onUpdatePayment}
              onDeletePayment={onDeletePayment}
            />
          </div>
        </div>
      )}
    </div>
  );
};
