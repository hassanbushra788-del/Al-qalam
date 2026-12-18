import React, { useEffect, useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import type { BootstrapData, FeeType } from '../types/kindergarten';
import {
  FEE_TYPE_LABELS,
  formatAmount,
  getDashboardMetrics,
  getFeeSlotSummary,
  getStudentTotalSummary,
  LOGO_URL,
  todayISO,
} from '../utils/finance';
import { SectionHeader } from './SectionHeader';
import { StudentAvatar } from './StudentAvatar';

export type ReportKind =
  | 'student_file'
  | 'student_fees'
  | 'students_by_class'
  | 'unpaid_students'
  | 'remaining_students'
  | 'fee_registration'
  | 'fee_uniform'
  | 'fee_books'
  | 'fee_tuition'
  | 'fee_transport'
  | 'revenues'
  | 'expenses'
  | 'comprehensive_financial';

interface ReportsSectionProps {
  data: BootstrapData;
  initialReport?: ReportKind;
  initialStudentId?: number | null;
}

const REPORT_LIST: Array<{ id: ReportKind; label: string }> = [
  { id: 'student_file', label: '1. ملف الطالب' },
  { id: 'student_fees', label: '2. كشف رسوم الطالب' },
  { id: 'students_by_class', label: '3. كشف الطلاب حسب الفصول' },
  { id: 'unpaid_students', label: '4. كشف الطلاب الذين لم يسددوا الرسوم' },
  { id: 'remaining_students', label: '5. كشف الطلاب الذين لديهم مبالغ متبقية' },
  { id: 'fee_registration', label: '6. تقرير رسوم التسجيل' },
  { id: 'fee_uniform', label: '7. تقرير رسوم اللبس' },
  { id: 'fee_books', label: '8. تقرير رسوم الكتب' },
  { id: 'fee_tuition', label: '9. تقرير رسوم الدراسة' },
  { id: 'fee_transport', label: '10. تقرير رسوم الترحيل' },
  { id: 'revenues', label: '11. تقرير الإيرادات' },
  { id: 'expenses', label: '12. تقرير المنصرفات' },
  { id: 'comprehensive_financial', label: '13. تقرير مالي شامل' },
];

export const ReportsSection: React.FC<ReportsSectionProps> = ({
  data,
  initialReport = 'comprehensive_financial',
  initialStudentId = null,
}) => {
  const [selectedReport, setSelectedReport] = useState<ReportKind>(initialReport);
  const [selectedStudentId, setSelectedStudentId] = useState<number>(
    initialStudentId ?? data.students[0]?.id ?? 0,
  );
  const [selectedClassId, setSelectedClassId] = useState<string>('all');

  useEffect(() => {
    setSelectedReport(initialReport);
  }, [initialReport]);

  useEffect(() => {
    if (initialStudentId !== null) {
      setSelectedStudentId(initialStudentId);
    }
  }, [initialStudentId]);

  const classMap = useMemo(() => {
    const map = new Map<number, { name: string; teacherName: string }>();
    for (const c of data.classes) map.set(c.id, { name: c.name, teacherName: c.teacherName });
    return map;
  }, [data.classes]);

  const metrics = useMemo(() => getDashboardMetrics(data), [data]);

  const selectedStudent = useMemo(
    () => data.students.find((s) => s.id === selectedStudentId) ?? data.students[0] ?? null,
    [data.students, selectedStudentId],
  );

  const selectedStudentSummary = useMemo(() => {
    if (!selectedStudent) return null;
    return getStudentTotalSummary(selectedStudent, data.feeAccounts, data.feePayments);
  }, [selectedStudent, data.feeAccounts, data.feePayments]);

  const studentSummaries = useMemo(() => {
    return data.students.map((s) => ({
      student: s,
      summary: getStudentTotalSummary(s, data.feeAccounts, data.feePayments),
    }));
  }, [data.students, data.feeAccounts, data.feePayments]);

  const activePayments = useMemo(
    () => data.feePayments.filter((p) => !p.isDeleted),
    [data.feePayments],
  );

  const renderFeeTypeReport = (feeType: FeeType) => {
    const rows = data.students.map((s) => {
      if (feeType === 'tuition') {
        const slots = [1, 2, 3].map((i) =>
          getFeeSlotSummary(s.id, 'tuition', i, data.feeAccounts, data.feePayments, s),
        );
        const required = slots.reduce((a, b) => a + b.required, 0);
        const paid = slots.reduce((a, b) => a + b.paid, 0);
        const remaining = slots.reduce((a, b) => a + b.remaining, 0);
        return { student: s, required, paid, remaining };
      }
      if (feeType === 'transport') {
        const slots = [1, 2, 3, 4, 5, 6, 7].map((i) =>
          getFeeSlotSummary(s.id, 'transport', i, data.feeAccounts, data.feePayments, s),
        );
        const required = slots.reduce((a, b) => a + b.required, 0);
        const paid = slots.reduce((a, b) => a + b.paid, 0);
        const remaining = slots.reduce((a, b) => a + b.remaining, 0);
        return { student: s, required, paid, remaining };
      }
      const slot = getFeeSlotSummary(s.id, feeType, 0, data.feeAccounts, data.feePayments, s);
      return {
        student: s,
        required: slot.required,
        paid: slot.paid,
        remaining: slot.remaining,
      };
    });

    const filteredRows =
      feeType === 'transport'
        ? rows.filter((r) => r.student.transportEnrolled || r.required > 0 || r.paid > 0)
        : rows;

    const totalReq = filteredRows.reduce((a, b) => a + b.required, 0);
    const totalPaid = filteredRows.reduce((a, b) => a + b.paid, 0);
    const totalRem = filteredRows.reduce((a, b) => a + b.remaining, 0);

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
          <div>
            <span className="text-slate-500">إجمالي المطلوب: </span>
            <strong className="tabular-nums">{formatAmount(totalReq)}</strong>
          </div>
          <div>
            <span className="text-slate-500">إجمالي المحصل: </span>
            <strong className="text-emerald-700 tabular-nums">{formatAmount(totalPaid)}</strong>
          </div>
          <div>
            <span className="text-slate-500">إجمالي المتبقي: </span>
            <strong className="text-red-700 tabular-nums">{formatAmount(totalRem)}</strong>
          </div>
        </div>

        <table className="w-full border-collapse border border-slate-300 text-right text-xs">
          <thead className="bg-slate-100">
            <tr>
              <th className="border border-slate-300 px-3 py-2">#</th>
              <th className="border border-slate-300 px-3 py-2">اسم الطالب</th>
              <th className="border border-slate-300 px-3 py-2">الفصل</th>
              <th className="border border-slate-300 px-3 py-2">المطلوب</th>
              <th className="border border-slate-300 px-3 py-2">المدفوع</th>
              <th className="border border-slate-300 px-3 py-2">المتبقي</th>
              <th className="border border-slate-300 px-3 py-2">الحالة</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((r, idx) => (
              <tr key={r.student.id}>
                <td className="border border-slate-300 px-3 py-2 tabular-nums">{idx + 1}</td>
                <td className="border border-slate-300 px-3 py-2 font-semibold">
                  {r.student.fullName}
                </td>
                <td className="border border-slate-300 px-3 py-2">
                  {r.student.classId ? classMap.get(r.student.classId)?.name ?? '-' : 'غير محدد'}
                </td>
                <td className="border border-slate-300 px-3 py-2 tabular-nums">
                  {formatAmount(r.required)}
                </td>
                <td className="border border-slate-300 px-3 py-2 tabular-nums">
                  {formatAmount(r.paid)}
                </td>
                <td className="border border-slate-300 px-3 py-2 tabular-nums">
                  {formatAmount(r.remaining)}
                </td>
                <td className="border border-slate-300 px-3 py-2">
                  {r.required === 0 && r.paid === 0
                    ? 'غير محدد'
                    : r.remaining === 0
                      ? 'مسدد بالكامل'
                      : r.paid > 0
                        ? 'سداد جزئي'
                        : 'غير مسدد'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const currentReportTitle =
    REPORT_LIST.find((r) => r.id === selectedReport)?.label ?? 'تقرير';

  return (
    <div className="space-y-6">
      <SectionHeader
        title="مركز التقارير والطباعة (ورق A4)"
        subtitle="اختر التقرير المطلوب من القائمة لاستعراضه وتنسيقه ثم طباعته على ورق A4."
        icon={<Printer className="h-7 w-7" />}
        gradientClass="from-[#166534] to-[#10b981]"
        rightContent={
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#154388] to-[#2563eb] px-5 py-2.5 text-sm font-bold text-white shadow-md hover:opacity-95 active:scale-[0.98]"
          >
            <Printer className="h-4 w-4" />
            طباعة التقرير (A4)
          </button>
        }
      />

      {/* Controls Bar (No Print) */}
      <div className="saas-card rounded-2xl p-6 space-y-4 no-print">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {REPORT_LIST.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedReport(r.id)}
              className={`rounded-xl border px-3.5 py-2.5 text-right text-xs font-bold transition-all active:scale-[0.98] ${
                selectedReport === r.id
                  ? 'border-transparent bg-gradient-to-l from-[#154388] to-[#2563eb] text-white shadow-sm'
                  : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-white hover:shadow-xs'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {(selectedReport === 'student_file' || selectedReport === 'student_fees') && (
          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
            <label className="text-xs font-extrabold text-slate-700">اختر الطالب:</label>
            <select
              value={selectedStudent?.id ?? ''}
              onChange={(e) => setSelectedStudentId(Number(e.target.value))}
              className="modern-input min-w-[260px] px-3.5 py-2 text-sm"
            >
              {data.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName}
                </option>
              ))}
            </select>
          </div>
        )}

        {selectedReport === 'students_by_class' && (
          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
            <label className="text-xs font-extrabold text-slate-700">تصفية حسب الفصل:</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="modern-input min-w-[220px] px-3.5 py-2 text-sm"
            >
              <option value="all">جميع الفصول</option>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.teacherName})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Printable A4 Sheet */}
      <div className="mx-auto max-w-[210mm] rounded-2xl border border-slate-200 bg-white p-8 shadow-md print-page space-y-6">
        {/* A4 Official Header */}
        <header className="flex items-center justify-between border-b-2 border-slate-800 pb-4">
          <div className="flex items-center gap-4">
            <img
              src={LOGO_URL}
              alt="شعار روضة القلم النموذجية"
              referrerPolicy="no-referrer"
              className="h-16 w-20 object-contain"
            />
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">روضة القلم النموذجية</h1>
              <div className="text-sm font-bold text-[#154388]">{currentReportTitle}</div>
            </div>
          </div>

          <div className="text-left text-xs text-slate-600">
            <div>تاريخ التقرير: {todayISO()}</div>
            <div>إدارة الحسابات وشؤون الطلاب</div>
          </div>
        </header>

        {/* Report 1: Student File */}
        {selectedReport === 'student_file' && selectedStudent && (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-6 rounded-lg border border-slate-300 p-4">
              <div className="grid flex-1 grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-slate-500">اسم الطالب: </span>
                  <strong>{selectedStudent.fullName}</strong>
                </div>
                <div>
                  <span className="text-slate-500">تاريخ الميلاد: </span>
                  <strong>{selectedStudent.birthDate || '-'}</strong>
                </div>
                <div>
                  <span className="text-slate-500">اسم الأم: </span>
                  <strong>{selectedStudent.motherName || '-'}</strong>
                </div>
                <div>
                  <span className="text-slate-500">السكن: </span>
                  <strong>{selectedStudent.address || '-'}</strong>
                </div>
                <div>
                  <span className="text-slate-500">تاريخ التسجيل: </span>
                  <strong>{selectedStudent.registrationDate || '-'}</strong>
                </div>
                <div>
                  <span className="text-slate-500">الفصل: </span>
                  <strong>
                    {selectedStudent.classId
                      ? classMap.get(selectedStudent.classId)?.name ?? '-'
                      : 'غير محدد'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">المدرسة المسؤولة: </span>
                  <strong>{selectedStudent.teacherName || '-'}</strong>
                </div>
                <div>
                  <span className="text-slate-500">الترحيل: </span>
                  <strong>{selectedStudent.transportEnrolled ? 'مشترك' : 'غير مشترك'}</strong>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500">الملاحظات: </span>
                  <strong>{selectedStudent.notes || 'لا توجد'}</strong>
                </div>
              </div>
              <StudentAvatar
                name={selectedStudent.fullName}
                photoData={selectedStudent.photoData}
                size="xl"
              />
            </div>

            {selectedStudentSummary && (
              <div className="grid grid-cols-3 gap-3 text-center text-sm">
                <div className="rounded border border-slate-300 p-3">
                  <div className="text-xs text-slate-500">إجمالي المطلوب</div>
                  <div className="font-bold tabular-nums">
                    {formatAmount(selectedStudentSummary.totalRequired)}
                  </div>
                </div>
                <div className="rounded border border-slate-300 p-3">
                  <div className="text-xs text-slate-500">إجمالي المدفوع</div>
                  <div className="font-bold text-emerald-700 tabular-nums">
                    {formatAmount(selectedStudentSummary.totalPaid)}
                  </div>
                </div>
                <div className="rounded border border-slate-300 p-3">
                  <div className="text-xs text-slate-500">إجمالي المتبقي</div>
                  <div className="font-bold text-red-700 tabular-nums">
                    {formatAmount(selectedStudentSummary.totalRemaining)}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Report 2: Student Fee Statement */}
        {selectedReport === 'student_fees' && selectedStudent && selectedStudentSummary && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded border border-slate-300 bg-slate-50 p-3 text-sm">
              <div>
                <strong>الطالب:</strong> {selectedStudent.fullName}
              </div>
              <div>
                <strong>الفصل:</strong>{' '}
                {selectedStudent.classId
                  ? classMap.get(selectedStudent.classId)?.name ?? '-'
                  : 'غير محدد'}
              </div>
            </div>

            <table className="w-full border-collapse border border-slate-300 text-right text-xs">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border border-slate-300 px-3 py-2">نوع الرسوم / القسط</th>
                  <th className="border border-slate-300 px-3 py-2">المبلغ المطلوب</th>
                  <th className="border border-slate-300 px-3 py-2">المدفوع</th>
                  <th className="border border-slate-300 px-3 py-2">المتبقي</th>
                  <th className="border border-slate-300 px-3 py-2">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {selectedStudentSummary.allSlots.map((slot) => (
                  <tr key={`${slot.feeType}-${slot.installmentNo}`}>
                    <td className="border border-slate-300 px-3 py-2 font-semibold">{slot.label}</td>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums">
                      {formatAmount(slot.required)}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums">
                      {formatAmount(slot.paid)}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums">
                      {formatAmount(slot.remaining)}
                    </td>
                    <td className="border border-slate-300 px-3 py-2">
                      {slot.status === 'paid'
                        ? 'تم السداد'
                        : slot.status === 'partial'
                          ? 'سداد جزئي'
                          : slot.status === 'unpaid'
                            ? 'غير مسدد'
                            : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-100 font-bold">
                <tr>
                  <td className="border border-slate-300 px-3 py-2">الإجمالي الكلي</td>
                  <td className="border border-slate-300 px-3 py-2 tabular-nums">
                    {formatAmount(selectedStudentSummary.totalRequired)}
                  </td>
                  <td className="border border-slate-300 px-3 py-2 tabular-nums">
                    {formatAmount(selectedStudentSummary.totalPaid)}
                  </td>
                  <td className="border border-slate-300 px-3 py-2 tabular-nums">
                    {formatAmount(selectedStudentSummary.totalRemaining)}
                  </td>
                  <td className="border border-slate-300 px-3 py-2">-</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Report 3: Students by Class */}
        {selectedReport === 'students_by_class' && (
          <div className="space-y-6">
            {data.classes
              .filter((c) => selectedClassId === 'all' || String(c.id) === selectedClassId)
              .map((cls) => {
                const classStudents = data.students.filter((s) => s.classId === cls.id);
                return (
                  <div key={cls.id} className="space-y-2">
                    <div className="flex items-center justify-between bg-slate-100 px-3 py-2 text-sm font-bold">
                      <span>
                        الفصل: {cls.name} — المدرسة: {cls.teacherName}
                      </span>
                      <span>العدد: {classStudents.length}</span>
                    </div>
                    <table className="w-full border-collapse border border-slate-300 text-right text-xs">
                      <thead>
                        <tr className="bg-slate-50">
                          <th className="border border-slate-300 px-3 py-2">#</th>
                          <th className="border border-slate-300 px-3 py-2">اسم الطالب</th>
                          <th className="border border-slate-300 px-3 py-2">تاريخ الميلاد</th>
                          <th className="border border-slate-300 px-3 py-2">اسم الأم</th>
                          <th className="border border-slate-300 px-3 py-2">السكن</th>
                        </tr>
                      </thead>
                      <tbody>
                        {classStudents.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="border border-slate-300 px-3 py-3 text-center">
                              لا يوجد طلاب في هذا الفصل.
                            </td>
                          </tr>
                        ) : (
                          classStudents.map((s, idx) => (
                            <tr key={s.id}>
                              <td className="border border-slate-300 px-3 py-2 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 font-semibold">
                                {s.fullName}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 tabular-nums">
                                {s.birthDate || '-'}
                              </td>
                              <td className="border border-slate-300 px-3 py-2">
                                {s.motherName || '-'}
                              </td>
                              <td className="border border-slate-300 px-3 py-2">
                                {s.address || '-'}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                );
              })}
          </div>
        )}

        {/* Report 4: Unpaid Students */}
        {selectedReport === 'unpaid_students' && (
          <table className="w-full border-collapse border border-slate-300 text-right text-xs">
            <thead className="bg-slate-100">
              <tr>
                <th className="border border-slate-300 px-3 py-2">#</th>
                <th className="border border-slate-300 px-3 py-2">اسم الطالب</th>
                <th className="border border-slate-300 px-3 py-2">الفصل</th>
                <th className="border border-slate-300 px-3 py-2">المطلوب</th>
                <th className="border border-slate-300 px-3 py-2">المدفوع</th>
              </tr>
            </thead>
            <tbody>
              {studentSummaries
                .filter((x) => x.summary.totalRequired > 0 && x.summary.totalPaid === 0)
                .map((x, idx) => (
                  <tr key={x.student.id}>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums">{idx + 1}</td>
                    <td className="border border-slate-300 px-3 py-2 font-semibold">
                      {x.student.fullName}
                    </td>
                    <td className="border border-slate-300 px-3 py-2">
                      {x.student.classId
                        ? classMap.get(x.student.classId)?.name ?? '-'
                        : 'غير محدد'}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums">
                      {formatAmount(x.summary.totalRequired)}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums">0</td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}

        {/* Report 5: Students with Remaining Balances */}
        {selectedReport === 'remaining_students' && (
          <table className="w-full border-collapse border border-slate-300 text-right text-xs">
            <thead className="bg-slate-100">
              <tr>
                <th className="border border-slate-300 px-3 py-2">#</th>
                <th className="border border-slate-300 px-3 py-2">اسم الطالب</th>
                <th className="border border-slate-300 px-3 py-2">الفصل</th>
                <th className="border border-slate-300 px-3 py-2">المطلوب</th>
                <th className="border border-slate-300 px-3 py-2">المدفوع</th>
                <th className="border border-slate-300 px-3 py-2">المبلغ المتبقي</th>
              </tr>
            </thead>
            <tbody>
              {studentSummaries
                .filter((x) => x.summary.totalRemaining > 0)
                .map((x, idx) => (
                  <tr key={x.student.id}>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums">{idx + 1}</td>
                    <td className="border border-slate-300 px-3 py-2 font-semibold">
                      {x.student.fullName}
                    </td>
                    <td className="border border-slate-300 px-3 py-2">
                      {x.student.classId
                        ? classMap.get(x.student.classId)?.name ?? '-'
                        : 'غير محدد'}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums">
                      {formatAmount(x.summary.totalRequired)}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums">
                      {formatAmount(x.summary.totalPaid)}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 font-bold text-red-700 tabular-nums">
                      {formatAmount(x.summary.totalRemaining)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}

        {selectedReport === 'fee_registration' && renderFeeTypeReport('registration')}
        {selectedReport === 'fee_uniform' && renderFeeTypeReport('uniform')}
        {selectedReport === 'fee_books' && renderFeeTypeReport('books')}
        {selectedReport === 'fee_tuition' && renderFeeTypeReport('tuition')}
        {selectedReport === 'fee_transport' && renderFeeTypeReport('transport')}

        {/* Report 11: Revenues */}
        {selectedReport === 'revenues' && (
          <div className="space-y-4">
            <div className="rounded border border-slate-300 bg-slate-50 p-3 text-sm font-bold">
              إجمالي الإيرادات المحصلة: {formatAmount(metrics.totalCollected)}
            </div>
            <table className="w-full border-collapse border border-slate-300 text-right text-xs">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border border-slate-300 px-3 py-2">التاريخ</th>
                  <th className="border border-slate-300 px-3 py-2">الطالب</th>
                  <th className="border border-slate-300 px-3 py-2">نوع الرسوم</th>
                  <th className="border border-slate-300 px-3 py-2">المبلغ المحصل</th>
                  <th className="border border-slate-300 px-3 py-2">ملاحظات</th>
                </tr>
              </thead>
              <tbody>
                {activePayments.map((p) => {
                  const st = data.students.find((s) => s.id === p.studentId);
                  return (
                    <tr key={p.id}>
                      <td className="border border-slate-300 px-3 py-2 tabular-nums">
                        {p.paymentDate}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 font-semibold">
                        {st?.fullName ?? `#${p.studentId}`}
                      </td>
                      <td className="border border-slate-300 px-3 py-2">
                        {FEE_TYPE_LABELS[p.feeType]}
                        {p.installmentNo > 0 ? ` (${p.installmentNo})` : ''}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 font-bold tabular-nums">
                        {formatAmount(p.amount)}
                      </td>
                      <td className="border border-slate-300 px-3 py-2">{p.notes || '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Report 12: Expenses */}
        {selectedReport === 'expenses' && (
          <div className="space-y-4">
            <div className="rounded border border-slate-300 bg-slate-50 p-3 text-sm font-bold">
              إجمالي المنصرفات: {formatAmount(metrics.totalExpenses)}
            </div>
            <table className="w-full border-collapse border border-slate-300 text-right text-xs">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border border-slate-300 px-3 py-2">#</th>
                  <th className="border border-slate-300 px-3 py-2">تاريخ الصرف</th>
                  <th className="border border-slate-300 px-3 py-2">الملاحظات / سبب الصرف</th>
                  <th className="border border-slate-300 px-3 py-2">المبلغ</th>
                </tr>
              </thead>
              <tbody>
                {data.expenses.map((e, idx) => (
                  <tr key={e.id}>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums">{idx + 1}</td>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums">
                      {e.expenseDate}
                    </td>
                    <td className="border border-slate-300 px-3 py-2">{e.description}</td>
                    <td className="border border-slate-300 px-3 py-2 font-bold tabular-nums">
                      {formatAmount(e.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Report 13: Comprehensive Financial Report */}
        {selectedReport === 'comprehensive_financial' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded border border-slate-300 p-3">
                <div className="text-slate-500">إجمالي المطلوب</div>
                <div className="mt-1 text-base font-bold tabular-nums">
                  {formatAmount(metrics.totalRequired)}
                </div>
              </div>
              <div className="rounded border border-slate-300 p-3">
                <div className="text-slate-500">إجمالي الإيرادات المحصلة</div>
                <div className="mt-1 text-base font-bold text-emerald-700 tabular-nums">
                  {formatAmount(metrics.totalCollected)}
                </div>
              </div>
              <div className="rounded border border-slate-300 p-3">
                <div className="text-slate-500">إجمالي المنصرفات</div>
                <div className="mt-1 text-base font-bold text-red-700 tabular-nums">
                  {formatAmount(metrics.totalExpenses)}
                </div>
              </div>
              <div className="rounded border border-slate-300 p-3">
                <div className="text-slate-500">صافي الرصيد</div>
                <div className="mt-1 text-base font-bold text-[#154388] tabular-nums">
                  {formatAmount(metrics.netBalance)}
                </div>
              </div>
            </div>

            <table className="w-full border-collapse border border-slate-300 text-right text-xs">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border border-slate-300 px-3 py-2">بند الرسوم</th>
                  <th className="border border-slate-300 px-3 py-2">المطلوب</th>
                  <th className="border border-slate-300 px-3 py-2">المحصل</th>
                  <th className="border border-slate-300 px-3 py-2">المتبقي</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(FEE_TYPE_LABELS) as FeeType[]).map((ft) => (
                  <tr key={ft}>
                    <td className="border border-slate-300 px-3 py-2 font-semibold">
                      {FEE_TYPE_LABELS[ft]}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums">
                      {formatAmount(metrics.byType[ft].required)}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums">
                      {formatAmount(metrics.byType[ft].paid)}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums">
                      {formatAmount(metrics.byType[ft].remaining)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-100 font-bold">
                <tr>
                  <td className="border border-slate-300 px-3 py-2">المجموع</td>
                  <td className="border border-slate-300 px-3 py-2 tabular-nums">
                    {formatAmount(metrics.totalRequired)}
                  </td>
                  <td className="border border-slate-300 px-3 py-2 tabular-nums">
                    {formatAmount(metrics.totalCollected)}
                  </td>
                  <td className="border border-slate-300 px-3 py-2 tabular-nums">
                    {formatAmount(metrics.totalRemaining)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
