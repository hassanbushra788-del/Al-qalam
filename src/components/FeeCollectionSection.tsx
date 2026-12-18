import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { BookOpen, Bus, ClipboardCheck, GraduationCap, Shirt, Wallet } from 'lucide-react';
import type {
  ClassRoom,
  FeeAccount,
  FeePayment,
  FeeType,
  Student,
} from '../types/kindergarten';
import {
  FEE_TYPE_LABELS,
  formatAmount,
  getFeeSlotSummary,
  TRANSPORT_MONTH_LABELS,
  TUITION_LABELS,
} from '../utils/finance';
import { FeeSlotEditor } from './FeeSlotEditor';
import { SectionHeader } from './SectionHeader';
import { StudentSearchPicker } from './StudentSearchPicker';

interface FeeCollectionSectionProps {
  students: Student[];
  classes: ClassRoom[];
  feeAccounts: FeeAccount[];
  feePayments: FeePayment[];
  initialStudentId?: number | null;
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

export const FeeCollectionSection: React.FC<FeeCollectionSectionProps> = ({
  students,
  classes,
  feeAccounts,
  feePayments,
  initialStudentId = null,
  onSaveRequired,
  onAddPayment,
  onUpdatePayment,
  onDeletePayment,
}) => {
  const [selectedFeeType, setSelectedFeeType] = useState<FeeType | null>('registration');
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(initialStudentId);
  const [activeTuitionIdx, setActiveTuitionIdx] = useState<number>(1);
  const [activeTransportMonth, setActiveTransportMonth] = useState<number>(1);

  useEffect(() => {
    if (initialStudentId !== null) {
      setSelectedStudentId(initialStudentId);
    }
  }, [initialStudentId]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? null,
    [students, selectedStudentId],
  );

  const feeCards: Array<{
    type: FeeType;
    title: string;
    desc: string;
    icon: React.ReactNode;
    activeGrad: string;
    iconGrad: string;
  }> = [
    {
      type: 'registration',
      title: 'رسوم التسجيل',
      desc: 'تحصيل ومتابعة رسوم التسجيل الأساسية',
      icon: <ClipboardCheck className="h-6 w-6" />,
      activeGrad: 'from-[#154388] to-[#2563eb]',
      iconGrad: 'from-[#154388] to-[#2563eb]',
    },
    {
      type: 'uniform',
      title: 'رسوم اللبس',
      desc: 'تحصيل ومتابعة رسوم الزي الرسمي للروضة',
      icon: <Shirt className="h-6 w-6" />,
      activeGrad: 'from-[#b45309] to-[#f59e0b]',
      iconGrad: 'from-[#b45309] to-[#f59e0b]',
    },
    {
      type: 'books',
      title: 'رسوم الكتب',
      desc: 'تحصيل ومتابعة رسوم الكتب والكراسات',
      icon: <BookOpen className="h-6 w-6" />,
      activeGrad: 'from-[#0f766e] to-[#14b8a6]',
      iconGrad: 'from-[#0f766e] to-[#14b8a6]',
    },
    {
      type: 'tuition',
      title: 'رسوم الدراسة',
      desc: 'مقسمة إلى 3 أقساط دراسية مستقلة',
      icon: <GraduationCap className="h-6 w-6" />,
      activeGrad: 'from-[#166534] to-[#10b981]',
      iconGrad: 'from-[#166534] to-[#10b981]',
    },
    {
      type: 'transport',
      title: 'رسوم الترحيل',
      desc: 'مقسمة إلى 7 أشهر مستقلة السداد',
      icon: <Bus className="h-6 w-6" />,
      activeGrad: 'from-[#c2410c] to-[#f97316]',
      iconGrad: 'from-[#c2410c] to-[#f97316]',
    },
  ];

  const singleSlot = useMemo(() => {
    if (!selectedStudent || !selectedFeeType) return null;
    if (selectedFeeType === 'tuition' || selectedFeeType === 'transport') return null;
    return getFeeSlotSummary(
      selectedStudent.id,
      selectedFeeType,
      0,
      feeAccounts,
      feePayments,
      selectedStudent,
    );
  }, [selectedStudent, selectedFeeType, feeAccounts, feePayments]);

  const tuitionSlots = useMemo(() => {
    if (!selectedStudent) return [];
    return [1, 2, 3].map((i) =>
      getFeeSlotSummary(selectedStudent.id, 'tuition', i, feeAccounts, feePayments, selectedStudent),
    );
  }, [selectedStudent, feeAccounts, feePayments]);

  const transportSlots = useMemo(() => {
    if (!selectedStudent) return [];
    return [1, 2, 3, 4, 5, 6, 7].map((m) =>
      getFeeSlotSummary(selectedStudent.id, 'transport', m, feeAccounts, feePayments, selectedStudent),
    );
  }, [selectedStudent, feeAccounts, feePayments]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="قسم تحصيل الرسوم"
        subtitle="اختر نوع الرسوم من المستطيلات الخمسة ثم ابحث عن الطالب لإدارة المبلغ المطلوب وسجل الدفعات."
        icon={<Wallet className="h-7 w-7" />}
        gradientClass="from-[#166534] to-[#10b981]"
      />

      <div className="saas-card rounded-2xl p-6">
        {/* 5 Main Rectangular Fee Cards */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          {feeCards.map((card) => {
            const active = selectedFeeType === card.type;
            return (
              <motion.button
                key={card.type}
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelectedFeeType(card.type)}
                className={`flex flex-col items-start rounded-2xl border p-4 text-right transition-all ${
                  active
                    ? `border-transparent bg-gradient-to-br ${card.activeGrad} text-white shadow-lg`
                    : 'border-slate-200 bg-slate-50/70 text-slate-900 hover:border-slate-300 hover:bg-white hover:shadow-sm'
                }`}
              >
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                    active
                      ? 'bg-white/20 text-white backdrop-blur-sm'
                      : `icon-3d bg-gradient-to-br ${card.iconGrad} text-white`
                  }`}
                >
                  {card.icon}
                </div>
                <div className="mt-3.5 text-sm font-extrabold">{card.title}</div>
                <div className={`mt-1 text-xs ${active ? 'text-white/90' : 'text-slate-500'}`}>
                  {card.desc}
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Student Search & Fee Details */}
      {selectedFeeType && (
        <div className="saas-card rounded-2xl p-6 space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-lg font-extrabold text-slate-900">
              {FEE_TYPE_LABELS[selectedFeeType]}
            </h3>
          </div>

          <StudentSearchPicker
            students={students}
            classes={classes}
            selectedStudentId={selectedStudentId}
            onSelect={(s) => setSelectedStudentId(s.id)}
            onClear={() => setSelectedStudentId(null)}
            label="ابحث باسم الطالب لتحصيل الرسوم"
          />

          {selectedStudent && (
            <div className="space-y-5">
              {singleSlot && (
                <FeeSlotEditor
                  studentId={selectedStudent.id}
                  slot={singleSlot}
                  onSaveRequired={onSaveRequired}
                  onAddPayment={onAddPayment}
                  onUpdatePayment={onUpdatePayment}
                  onDeletePayment={onDeletePayment}
                />
              )}

              {/* Tuition: 3 Installments */}
              {selectedFeeType === 'tuition' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                    {tuitionSlots.map((slot, idx) => {
                      const active = activeTuitionIdx === idx + 1;
                      return (
                        <button
                          key={slot.installmentNo}
                          type="button"
                          onClick={() => setActiveTuitionIdx(idx + 1)}
                          className={`rounded-2xl border p-4 text-right transition-all ${
                            active
                              ? 'border-[#154388] bg-blue-50/60 ring-2 ring-[#154388]/20 shadow-sm'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-extrabold text-slate-900">
                              {TUITION_LABELS[idx]}
                            </span>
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
                                ? 'مسدد'
                                : slot.status === 'partial'
                                  ? 'جزئي'
                                  : slot.status === 'unpaid'
                                    ? 'غير مسدد'
                                    : 'غير محدد'}
                            </span>
                          </div>
                          <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                            <div>
                              <div className="text-slate-500">المستحق</div>
                              <div className="font-bold tabular-nums">
                                {formatAmount(slot.required)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">المدفوع</div>
                              <div className="font-bold text-emerald-700 tabular-nums">
                                {formatAmount(slot.paid)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">المتبقي</div>
                              <div className="font-bold text-rose-700 tabular-nums">
                                {formatAmount(slot.remaining)}
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {tuitionSlots[activeTuitionIdx - 1] && (
                    <FeeSlotEditor
                      studentId={selectedStudent.id}
                      slot={tuitionSlots[activeTuitionIdx - 1]}
                      onSaveRequired={onSaveRequired}
                      onAddPayment={onAddPayment}
                      onUpdatePayment={onUpdatePayment}
                      onDeletePayment={onDeletePayment}
                    />
                  )}
                </div>
              )}

              {/* Transport: 7 Months */}
              {selectedFeeType === 'transport' && (
                <div className="space-y-4">
                  {!selectedStudent.transportEnrolled && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-800">
                      ملاحظة: هذا الطالب غير مسجل حالياً في قسم الترحيل. يمكنك تسجيله من قسم "طلب ترحيل" أو تحصيل أي شهر مباشرة من هنا.
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                    {transportSlots.map((slot, idx) => {
                      const active = activeTransportMonth === idx + 1;
                      return (
                        <button
                          key={slot.installmentNo}
                          type="button"
                          onClick={() => setActiveTransportMonth(idx + 1)}
                          className={`rounded-2xl border p-3 text-right transition-all ${
                            active
                              ? 'border-[#154388] bg-blue-50/70 ring-2 ring-[#154388]/20 shadow-sm'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-xs font-extrabold text-slate-900">
                            {TRANSPORT_MONTH_LABELS[idx]}
                          </div>
                          <div className="mt-1 text-[11px] text-slate-600 tabular-nums">
                            {formatAmount(slot.paid)} / {formatAmount(slot.required)}
                          </div>
                          <div
                            className={`mt-1 text-[11px] font-extrabold ${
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
                              ? 'مسدد'
                              : slot.status === 'partial'
                                ? 'جزئي'
                                : slot.status === 'unpaid'
                                  ? 'غير مسدد'
                                  : 'غير محدد'}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {transportSlots[activeTransportMonth - 1] && (
                    <FeeSlotEditor
                      studentId={selectedStudent.id}
                      slot={transportSlots[activeTransportMonth - 1]}
                      onSaveRequired={onSaveRequired}
                      onAddPayment={onAddPayment}
                      onUpdatePayment={onUpdatePayment}
                      onDeletePayment={onDeletePayment}
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
