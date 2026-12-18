import React, { useEffect, useState } from 'react';
import { Check, Edit3, Plus, Save, Trash2, X } from 'lucide-react';
import type { FeePayment, FeeSlotSummary } from '../types/kindergarten';
import { formatAmount, todayISO } from '../utils/finance';

interface FeeSlotEditorProps {
  studentId: number;
  slot: FeeSlotSummary;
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

export const FeeSlotEditor: React.FC<FeeSlotEditorProps> = ({
  studentId,
  slot,
  onSaveRequired,
  onAddPayment,
  onUpdatePayment,
  onDeletePayment,
}) => {
  const [requiredInput, setRequiredInput] = useState(String(slot.required));
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payNotes, setPayNotes] = useState('');
  const [savingReq, setSavingReq] = useState(false);
  const [savingPay, setSavingPay] = useState(false);

  const [editingPaymentId, setEditingPaymentId] = useState<number | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNotes, setEditNotes] = useState('');

  useEffect(() => {
    setRequiredInput(String(slot.required));
  }, [slot.required, studentId, slot.feeType, slot.installmentNo]);

  const handleSaveRequired = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(requiredInput);
    if (Number.isNaN(val) || val < 0) return;
    setSavingReq(true);
    try {
      await onSaveRequired({
        studentId,
        feeType: slot.feeType,
        installmentNo: slot.installmentNo,
        requiredAmount: val,
      });
    } finally {
      setSavingReq(false);
    }
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(payAmount);
    if (Number.isNaN(val) || val <= 0) return;
    setSavingPay(true);
    try {
      await onAddPayment({
        studentId,
        feeType: slot.feeType,
        installmentNo: slot.installmentNo,
        amount: val,
        paymentDate: payDate || todayISO(),
        notes: payNotes,
      });
      setPayAmount('');
      setPayNotes('');
    } finally {
      setSavingPay(false);
    }
  };

  const startEditPayment = (p: FeePayment) => {
    setEditingPaymentId(p.id);
    setEditAmount(String(p.amount));
    setEditDate(p.paymentDate);
    setEditNotes(p.notes);
  };

  const handleSaveEditPayment = async (id: number) => {
    const val = Number(editAmount);
    if (Number.isNaN(val) || val <= 0) return;
    await onUpdatePayment(id, {
      amount: val,
      paymentDate: editDate || todayISO(),
      notes: editNotes,
    });
    setEditingPaymentId(null);
  };

  const statusMeta =
    slot.status === 'paid'
      ? { label: 'تم السداد بالكامل', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
      : slot.status === 'partial'
        ? { label: 'تم دفع جزء من المبلغ', cls: 'bg-amber-50 text-amber-800 border-amber-200' }
        : slot.status === 'unpaid'
          ? { label: 'لم يتم السداد', cls: 'bg-rose-50 text-rose-800 border-rose-200' }
          : { label: 'لم يحدد مبلغ مطلوب', cls: 'bg-slate-50 text-slate-600 border-slate-200' };

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <h4 className="text-base font-extrabold text-slate-900">{slot.label}</h4>
        <span className={`rounded-xl border px-3 py-1 text-xs font-extrabold ${statusMeta.cls}`}>
          {statusMeta.label}
        </span>
      </div>

      {/* Totals Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-4">
          <div className="text-xs font-semibold text-slate-500">المبلغ الكلي المطلوب</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatAmount(slot.required)}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 to-white p-4">
          <div className="text-xs font-semibold text-emerald-700">إجمالي المبلغ المدفوع</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-800 tabular-nums">
            {formatAmount(slot.paid)}
          </div>
        </div>
        <div className="rounded-xl border border-rose-200 bg-gradient-to-br from-rose-50/70 to-white p-4">
          <div className="text-xs font-semibold text-rose-700">المبلغ المتبقي</div>
          <div className="mt-1 text-2xl font-extrabold text-rose-800 tabular-nums">
            {formatAmount(slot.remaining)}
          </div>
        </div>
      </div>

      {/* Forms */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleSaveRequired}
          className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
        >
          <div className="text-xs font-extrabold text-slate-800">تحديد / تعديل المبلغ المطلوب</div>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-xs text-slate-600">المبلغ الكلي المطلوب</label>
              <input
                type="number"
                min="0"
                step="any"
                value={requiredInput}
                onChange={(e) => setRequiredInput(e.target.value)}
                className="modern-input w-full px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <button
              type="submit"
              disabled={savingReq}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#154388] to-[#2563eb] px-4 py-2 text-sm font-bold text-white shadow-sm hover:opacity-95 active:scale-[0.98] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              حفظ المطلوب
            </button>
          </div>
        </form>

        <form
          onSubmit={handleAddPayment}
          className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-800">إضافة دفعة مالية جديدة</span>
            {slot.remaining > 0 && (
              <button
                type="button"
                onClick={() => setPayAmount(String(slot.remaining))}
                className="text-xs font-bold text-[#154388] hover:underline"
              >
                سداد المتبقي ({formatAmount(slot.remaining)})
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-600">إضافة مبلغ جديد</label>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="المبلغ..."
                className="modern-input w-full px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">تاريخ الدفع</label>
              <input
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="modern-input w-full px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder="ملاحظات اختيارية على الدفعة..."
              className="modern-input flex-1 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={savingPay}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#166534] to-[#10b981] px-4 py-2 text-sm font-bold text-white shadow-sm hover:opacity-95 active:scale-[0.98] disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {savingPay ? 'جاري الحفظ...' : 'حفظ الدفعة'}
            </button>
          </div>
        </form>
      </div>

      {/* Previous Payments Table */}
      <div className="space-y-2">
        <div className="text-xs font-extrabold text-slate-700">
          سجل الدفعات السابقة ({slot.payments.length})
        </div>
        {slot.payments.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
            لا توجد دفعات مسجلة لهذا البند حتى الآن.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 font-bold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">التاريخ</th>
                  <th className="px-3 py-2.5">المبلغ المدفوع</th>
                  <th className="px-3 py-2.5">ملاحظات</th>
                  <th className="px-3 py-2.5">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {slot.payments.map((p) => {
                  const isEditing = editingPaymentId === p.id;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 tabular-nums">
                        {isEditing ? (
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="modern-input px-2 py-1 text-xs"
                          />
                        ) : (
                          p.paymentDate
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-extrabold text-emerald-700 tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="modern-input w-24 px-2 py-1 text-xs"
                          />
                        ) : (
                          formatAmount(p.amount)
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            className="modern-input w-full px-2 py-1 text-xs"
                          />
                        ) : (
                          p.notes || '-'
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSaveEditPayment(p.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#166534] px-2.5 py-1 text-white"
                            >
                              <Check className="h-3.5 w-3.5" />
                              حفظ
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPaymentId(null)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-slate-600"
                            >
                              <X className="h-3.5 w-3.5" />
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditPayment(p)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Edit3 className="h-3 w-3" />
                              تعديل
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePayment(p)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3 w-3" />
                              حذف
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
