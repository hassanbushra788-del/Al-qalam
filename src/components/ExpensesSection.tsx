import React, { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Receipt, Search, Trash2, X } from 'lucide-react';
import type { Expense } from '../types/kindergarten';
import { formatAmount, normalizeArabic, todayISO } from '../utils/finance';
import { SectionHeader } from './SectionHeader';

interface ExpensesSectionProps {
  expenses: Expense[];
  onCreateExpense: (data: {
    description: string;
    amount: number;
    expenseDate: string;
  }) => Promise<void>;
  onUpdateExpense: (
    id: number,
    data: { description: string; amount: number; expenseDate: string },
  ) => Promise<void>;
  onDeleteExpense: (expense: Expense) => void;
}

export const ExpensesSection: React.FC<ExpensesSectionProps> = ({
  expenses,
  onCreateExpense,
  onUpdateExpense,
  onDeleteExpense,
}) => {
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);

  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');

  const filtered = useMemo(() => {
    const q = normalizeArabic(query);
    if (!q) return expenses;
    return expenses.filter(
      (e) =>
        normalizeArabic(e.description).includes(q) ||
        e.expenseDate.includes(q),
    );
  }, [expenses, query]);

  const totalAll = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses],
  );

  const totalFiltered = useMemo(
    () => filtered.reduce((sum, e) => sum + e.amount, 0),
    [filtered],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!description.trim() || Number.isNaN(num) || num <= 0) return;
    setSaving(true);
    try {
      await onCreateExpense({
        description,
        amount: num,
        expenseDate: expenseDate || todayISO(),
      });
      setDescription('');
      setAmount('');
      setExpenseDate(todayISO());
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item: Expense) => {
    setEditingId(item.id);
    setEditDesc(item.description);
    setEditAmount(String(item.amount));
    setEditDate(item.expenseDate);
  };

  const handleSaveEdit = async (id: number) => {
    const num = Number(editAmount);
    if (!editDesc.trim() || Number.isNaN(num) || num <= 0) return;
    await onUpdateExpense(id, {
      description: editDesc,
      amount: num,
      expenseDate: editDate || todayISO(),
    });
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="تسجيل المنصرفات اليومية للروضة"
        subtitle="تضاف المصروفات إلى قاعدة البيانات وتنعكس تلقائياً في لوحة التحكم والتقارير المالية."
        icon={<Receipt className="h-7 w-7" />}
        gradientClass="from-[#be123c] to-[#f43f5e]"
        rightContent={
          <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-2 text-center">
            <div className="text-[11px] font-bold text-rose-700">إجمالي المنصرفات</div>
            <div className="text-lg font-extrabold text-rose-800 tabular-nums">
              {formatAmount(totalAll)}
            </div>
          </div>
        }
      />

      {/* Add Expense Form */}
      <section className="saas-card rounded-2xl p-6">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              1. الملاحظات (توضيح سبب الصرف) <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مثال: شراء مستلزمات مكتبية، صيانة، ضيافة، رواتب..."
              className="modern-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              2. المبلغ <span className="text-rose-600">*</span>
            </label>
            <input
              type="number"
              min="0.01"
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="modern-input w-full px-3.5 py-2.5 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              3. تاريخ الصرف <span className="text-rose-600">*</span>
            </label>
            <input
              type="date"
              required
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className="modern-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="md:col-span-4 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#be123c] to-[#f43f5e] px-6 py-2.5 text-sm font-bold text-white shadow-md transition-all hover:opacity-95 active:scale-[0.98] disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {saving ? 'جاري الحفظ...' : 'حفظ المنصرف'}
            </button>
          </div>
        </form>
      </section>

      {/* Expenses History Table */}
      <section className="saas-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">
              سجل المصروفات ({filtered.length})
            </h3>
            <p className="text-xs text-slate-500 tabular-nums">
              مجموع النتائج المعروضة: {formatAmount(totalFiltered)}
            </p>
          </div>

          <div className="relative min-w-[260px]">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث في سبب الصرف أو التاريخ..."
              className="modern-input w-full py-2.5 pr-10 pl-3 text-sm"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
            لا توجد مصروفات مسجلة تطابق البحث.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-right text-sm">
              <thead className="bg-gradient-to-l from-slate-100 to-slate-50 text-xs font-bold text-slate-700">
                <tr>
                  <th className="px-4 py-3.5">تاريخ الصرف</th>
                  <th className="px-4 py-3.5">الملاحظات / سبب الصرف</th>
                  <th className="px-4 py-3.5">المبلغ</th>
                  <th className="px-4 py-3.5">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filtered.map((item) => {
                  const isEditing = editingId === item.id;
                  return (
                    <tr key={item.id} className="transition-colors hover:bg-rose-50/30">
                      <td className="px-4 py-3 tabular-nums">
                        {isEditing ? (
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="modern-input px-2.5 py-1 text-xs"
                          />
                        ) : (
                          item.expenseDate
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                            className="modern-input w-full px-2.5 py-1 text-xs"
                          />
                        ) : (
                          item.description
                        )}
                      </td>
                      <td className="px-4 py-3 font-extrabold text-rose-700 tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="modern-input w-28 px-2.5 py-1 text-xs"
                          />
                        ) : (
                          formatAmount(item.amount)
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(item.id)}
                              className="inline-flex items-center gap-1 rounded-xl bg-[#166534] px-3 py-1.5 text-xs font-bold text-white"
                            >
                              <Check className="h-3.5 w-3.5" />
                              حفظ
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600"
                            >
                              <X className="h-3.5 w-3.5" />
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEdit(item)}
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              تعديل
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteExpense(item)}
                              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
      </section>
    </div>
  );
};
