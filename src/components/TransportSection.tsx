import React, { useEffect, useMemo, useState } from 'react';
import { Bus, CheckCircle2, CreditCard, Save } from 'lucide-react';
import type { ClassRoom, FeeAccount, FeePayment, Student } from '../types/kindergarten';
import {
  formatAmount,
  getFeeSlotSummary,
  todayISO,
  TRANSPORT_MONTH_LABELS,
} from '../utils/finance';
import { FeeSlotEditor } from './FeeSlotEditor';
import { SectionHeader } from './SectionHeader';
import { StudentSearchPicker } from './StudentSearchPicker';

interface TransportSectionProps {
  students: Student[];
  classes: ClassRoom[];
  feeAccounts: FeeAccount[];
  feePayments: FeePayment[];
  onUpdateTransportEnrollment: (params: {
    studentId: number;
    transportEnrolled: boolean;
    transportTotalFee: number;
    distributeMonthly?: boolean;
  }) => Promise<void>;
  onToggleTransportMonth: (params: {
    studentId: number;
    monthNo: number;
    paid: boolean;
    paymentDate: string;
  }) => Promise<void>;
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
}

export const TransportSection: React.FC<TransportSectionProps> = ({
  students,
  classes,
  feeAccounts,
  feePayments,
  onUpdateTransportEnrollment,
  onToggleTransportMonth,
  onSaveRequired,
  onAddPayment,
  onUpdatePayment,
  onDeletePayment,
}) => {
  const [activeTab, setActiveTab] = useState<'enroll' | 'installments'>('enroll');
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);
  const [totalFeeInput, setTotalFeeInput] = useState('');
  const [savingEnroll, setSavingEnroll] = useState(false);
  const [activeMonthEdit, setActiveMonthEdit] = useState<number>(1);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? null,
    [students, selectedStudentId],
  );

  useEffect(() => {
    if (selectedStudent) {
      setTotalFeeInput(
        selectedStudent.transportTotalFee > 0 ? String(selectedStudent.transportTotalFee) : '',
      );
    }
  }, [selectedStudent]);

  const monthSlots = useMemo(() => {
    if (!selectedStudent) return [];
    return [1, 2, 3, 4, 5, 6, 7].map((m) =>
      getFeeSlotSummary(selectedStudent.id, 'transport', m, feeAccounts, feePayments, selectedStudent),
    );
  }, [selectedStudent, feeAccounts, feePayments]);

  const handleToggleEnroll = async (checked: boolean) => {
    if (!selectedStudent) return;
    setSavingEnroll(true);
    try {
      const fee = Number(totalFeeInput || selectedStudent.transportTotalFee || 0);
      await onUpdateTransportEnrollment({
        studentId: selectedStudent.id,
        transportEnrolled: checked,
        transportTotalFee: Number.isNaN(fee) ? 0 : fee,
        distributeMonthly: checked && fee > 0,
      });
    } finally {
      setSavingEnroll(false);
    }
  };

  const handleSaveTotalFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;
    const fee = Number(totalFeeInput);
    if (Number.isNaN(fee) || fee < 0) return;
    setSavingEnroll(true);
    try {
      await onUpdateTransportEnrollment({
        studentId: selectedStudent.id,
        transportEnrolled: true,
        transportTotalFee: fee,
        distributeMonthly: true,
      });
    } finally {
      setSavingEnroll(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="قسم طلب الترحيل"
        subtitle="تسجيل الطلاب في خدمة الترحيل وتحديد المبلغ الكلي ومتابعة وتحصيل الأقساط السبعة الشهرية."
        icon={<Bus className="h-7 w-7" />}
        gradientClass="from-[#c2410c] to-[#f97316]"
        rightContent={
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('enroll')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-extrabold transition-all ${
                activeTab === 'enroll'
                  ? 'bg-gradient-to-l from-[#c2410c] to-[#f97316] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Bus className="h-4 w-4" />
              تسجيل ترحيل جديد
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('installments')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-extrabold transition-all ${
                activeTab === 'installments'
                  ? 'bg-gradient-to-l from-[#c2410c] to-[#f97316] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CreditCard className="h-4 w-4" />
              دفع أقساط الترحيل
            </button>
          </div>
        }
      />

      <div className="saas-card rounded-2xl p-6 space-y-6">
        <StudentSearchPicker
          students={students}
          classes={classes}
          selectedStudentId={selectedStudentId}
          onSelect={(s) => setSelectedStudentId(s.id)}
          onClear={() => setSelectedStudentId(null)}
          label="ابحث باسم الطالب"
        />

        {selectedStudent && activeTab === 'enroll' && (
          <div className="space-y-6 border-t border-slate-100 pt-5">
            <div className="rounded-2xl border border-orange-200 bg-orange-50/40 p-4 space-y-3">
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  disabled={savingEnroll}
                  checked={selectedStudent.transportEnrolled}
                  onChange={(e) => handleToggleEnroll(e.target.checked)}
                  className="h-5 w-5 rounded border-slate-300 text-[#166534] focus:ring-[#166534]"
                />
                <span className="text-sm font-extrabold text-slate-900">
                  تسجيل الطالب في الترحيل
                </span>
              </label>

              {selectedStudent.transportEnrolled && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-extrabold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  تم تسجيل الطالب في الترحيل.
                </div>
              )}
            </div>

            {selectedStudent.transportEnrolled && (
              <div className="space-y-5">
                <form
                  onSubmit={handleSaveTotalFee}
                  className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="flex-1 min-w-[220px]">
                    <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
                      المبلغ الكلي للترحيل (يوزع تلقائياً على الأشهر السبعة)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={totalFeeInput}
                      onChange={(e) => setTotalFeeInput(e.target.value)}
                      placeholder="أدخل المبلغ الكلي للترحيل..."
                      className="modern-input w-full px-3.5 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingEnroll}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#154388] to-[#2563eb] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95 active:scale-[0.98] disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    حفظ وتوزيع على 7 أشهر
                  </button>
                </form>

                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-right text-sm">
                    <thead className="bg-slate-50 text-xs font-bold text-slate-600">
                      <tr>
                        <th className="px-4 py-3">الشهر</th>
                        <th className="px-4 py-3">المبلغ المستحق</th>
                        <th className="px-4 py-3">المبلغ المدفوع</th>
                        <th className="px-4 py-3">حالة الدفع (اضغط للتأكيد)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {monthSlots.map((slot, idx) => {
                        const isPaid = slot.status === 'paid';
                        return (
                          <tr key={slot.installmentNo} className="hover:bg-orange-50/20">
                            <td className="px-4 py-3 font-bold text-slate-900">
                              {idx + 1}. {TRANSPORT_MONTH_LABELS[idx]}
                            </td>
                            <td className="px-4 py-3 tabular-nums">
                              {formatAmount(slot.required)}
                            </td>
                            <td className="px-4 py-3 font-bold text-emerald-700 tabular-nums">
                              {formatAmount(slot.paid)}
                            </td>
                            <td className="px-4 py-3">
                              <label className="inline-flex cursor-pointer items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={isPaid}
                                  onChange={(e) =>
                                    onToggleTransportMonth({
                                      studentId: selectedStudent.id,
                                      monthNo: slot.installmentNo,
                                      paid: e.target.checked,
                                      paymentDate: todayISO(),
                                    })
                                  }
                                  className="h-4 w-4 rounded border-slate-300 text-[#166534] focus:ring-[#166534]"
                                />
                                <span
                                  className={`text-xs font-extrabold ${
                                    isPaid
                                      ? 'text-emerald-700'
                                      : slot.status === 'partial'
                                        ? 'text-amber-700'
                                        : 'text-rose-700'
                                  }`}
                                >
                                  {isPaid
                                    ? 'تم الدفع'
                                    : slot.status === 'partial'
                                      ? 'مدفوع جزئياً'
                                      : 'غير مدفوع'}
                                </span>
                              </label>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {selectedStudent && activeTab === 'installments' && (
          <div className="space-y-5 border-t border-slate-100 pt-5">
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs font-bold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">اسم الشهر</th>
                    <th className="px-4 py-3">المبلغ المستحق</th>
                    <th className="px-4 py-3">المبلغ المدفوع</th>
                    <th className="px-4 py-3">المبلغ المتبقي</th>
                    <th className="px-4 py-3">حالة الدفع</th>
                    <th className="px-4 py-3">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {monthSlots.map((slot, idx) => (
                    <tr
                      key={slot.installmentNo}
                      className={activeMonthEdit === slot.installmentNo ? 'bg-orange-50/40' : ''}
                    >
                      <td className="px-4 py-3 font-extrabold text-slate-900">
                        {TRANSPORT_MONTH_LABELS[idx]}
                      </td>
                      <td className="px-4 py-3 tabular-nums">{formatAmount(slot.required)}</td>
                      <td className="px-4 py-3 font-bold text-emerald-700 tabular-nums">
                        {formatAmount(slot.paid)}
                      </td>
                      <td className="px-4 py-3 font-bold text-rose-700 tabular-nums">
                        {formatAmount(slot.remaining)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-extrabold ${
                            slot.status === 'paid'
                              ? 'text-emerald-700'
                              : slot.status === 'partial'
                                ? 'text-amber-700'
                                : slot.status === 'unpaid'
                                  ? 'text-rose-700'
                                  : 'text-slate-400'
                          }`}
                        >
                          {slot.status === 'paid'
                            ? 'تم السداد بالكامل'
                            : slot.status === 'partial'
                              ? 'مدفوع جزئياً'
                              : slot.status === 'unpaid'
                                ? 'غير مدفوع'
                                : 'غير محدد'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setActiveMonthEdit(slot.installmentNo)}
                          className="rounded-xl bg-gradient-to-l from-[#154388] to-[#2563eb] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:opacity-95"
                        >
                          تحصيل / تعديل
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {monthSlots[activeMonthEdit - 1] && (
              <FeeSlotEditor
                studentId={selectedStudent.id}
                slot={monthSlots[activeMonthEdit - 1]}
                onSaveRequired={onSaveRequired}
                onAddPayment={onAddPayment}
                onUpdatePayment={onUpdatePayment}
                onDeletePayment={onDeletePayment}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
};
