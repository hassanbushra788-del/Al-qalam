import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Bus,
  ClipboardCheck,
  GraduationCap,
  Receipt,
  Shirt,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import type { AppSection, BootstrapData, FeeType } from '../types/kindergarten';
import {
  FEE_TYPE_LABELS,
  formatAmount,
  getDashboardMetrics,
  getStudentTotalSummary,
} from '../utils/finance';
import { SectionHeader } from './SectionHeader';

interface DashboardSectionProps {
  data: BootstrapData;
  onNavigate: (section: AppSection) => void;
}

export const DashboardSection: React.FC<DashboardSectionProps> = ({ data, onNavigate }) => {
  const metrics = useMemo(() => getDashboardMetrics(data), [data]);
  const [hoveredBar, setHoveredBar] = useState<FeeType | null>(null);

  const classStats = useMemo(() => {
    return data.classes.map((cls) => {
      const classStudents = data.students.filter((s) => s.classId === cls.id);
      let required = 0;
      let paid = 0;
      let remaining = 0;
      for (const s of classStudents) {
        const sum = getStudentTotalSummary(s, data.feeAccounts, data.feePayments);
        required += sum.totalRequired;
        paid += sum.totalPaid;
        remaining += sum.totalRemaining;
      }
      return {
        id: cls.id,
        name: cls.name,
        teacherName: cls.teacherName,
        count: classStudents.length,
        required,
        paid,
        remaining,
      };
    });
  }, [data]);

  const cards: Array<{
    title: string;
    value: string;
    detail: string;
    icon: React.ReactNode;
    cardBg: string;
    iconBg: string;
    valueColor: string;
  }> = [
    {
      title: '1. العدد الإجمالي للطلاب',
      value: String(metrics.totalStudents),
      detail: `موزعين على ${metrics.totalClasses} فصول دراسية`,
      icon: <Users className="h-6 w-6" />,
      cardBg: 'from-blue-50/90 via-white to-indigo-50/40 border-blue-200/70',
      iconBg: 'from-[#154388] to-[#2563eb]',
      valueColor: 'text-[#154388]',
    },
    {
      title: '2. إجمالي رسوم التسجيل',
      value: formatAmount(metrics.byType.registration.paid),
      detail: `المطلوب: ${formatAmount(metrics.byType.registration.required)} · المتبقي: ${formatAmount(metrics.byType.registration.remaining)}`,
      icon: <ClipboardCheck className="h-6 w-6" />,
      cardBg: 'from-sky-50/90 via-white to-cyan-50/40 border-sky-200/70',
      iconBg: 'from-[#0369a1] to-[#0ea5e9]',
      valueColor: 'text-[#0369a1]',
    },
    {
      title: '3. إجمالي رسوم اللبس',
      value: formatAmount(metrics.byType.uniform.paid),
      detail: `المطلوب: ${formatAmount(metrics.byType.uniform.required)} · المتبقي: ${formatAmount(metrics.byType.uniform.remaining)}`,
      icon: <Shirt className="h-6 w-6" />,
      cardBg: 'from-amber-50/90 via-white to-yellow-50/40 border-amber-200/80',
      iconBg: 'from-[#b45309] to-[#f59e0b]',
      valueColor: 'text-[#b45309]',
    },
    {
      title: '4. إجمالي رسوم الكتب',
      value: formatAmount(metrics.byType.books.paid),
      detail: `المطلوب: ${formatAmount(metrics.byType.books.required)} · المتبقي: ${formatAmount(metrics.byType.books.remaining)}`,
      icon: <BookOpen className="h-6 w-6" />,
      cardBg: 'from-teal-50/90 via-white to-emerald-50/40 border-teal-200/70',
      iconBg: 'from-[#0f766e] to-[#14b8a6]',
      valueColor: 'text-[#0f766e]',
    },
    {
      title: '5. إجمالي رسوم الدراسة',
      value: formatAmount(metrics.byType.tuition.paid),
      detail: `المطلوب: ${formatAmount(metrics.byType.tuition.required)} · المتبقي: ${formatAmount(metrics.byType.tuition.remaining)}`,
      icon: <GraduationCap className="h-6 w-6" />,
      cardBg: 'from-indigo-50/90 via-white to-blue-50/40 border-indigo-200/70',
      iconBg: 'from-[#3730a3] to-[#6366f1]',
      valueColor: 'text-[#3730a3]',
    },
    {
      title: '6. إجمالي رسوم الترحيل',
      value: formatAmount(metrics.byType.transport.paid),
      detail: `المطلوب: ${formatAmount(metrics.byType.transport.required)} · المتبقي: ${formatAmount(metrics.byType.transport.remaining)}`,
      icon: <Bus className="h-6 w-6" />,
      cardBg: 'from-orange-50/90 via-white to-amber-50/40 border-orange-200/70',
      iconBg: 'from-[#c2410c] to-[#f97316]',
      valueColor: 'text-[#c2410c]',
    },
    {
      title: '7. إجمالي المبالغ المحصلة',
      value: formatAmount(metrics.totalCollected),
      detail: `من أصل إجمالي مطلوب ${formatAmount(metrics.totalRequired)}`,
      icon: <Wallet className="h-6 w-6" />,
      cardBg: 'from-emerald-50/95 via-white to-green-50/50 border-emerald-200/80',
      iconBg: 'from-[#166534] to-[#10b981]',
      valueColor: 'text-[#166534]',
    },
    {
      title: '8. إجمالي المبالغ المتبقية',
      value: formatAmount(metrics.totalRemaining),
      detail: 'إجمالي المتأخرات المستحقة للتحصيل',
      icon: <AlertCircle className="h-6 w-6" />,
      cardBg: 'from-yellow-50/95 via-white to-orange-50/40 border-amber-300/80',
      iconBg: 'from-[#d97706] to-[#f59e0b]',
      valueColor: 'text-[#b45309]',
    },
    {
      title: '9. إجمالي المنصرفات',
      value: formatAmount(metrics.totalExpenses),
      detail: `صافي الخزينة (المحصل - المنصرفات): ${formatAmount(metrics.netBalance)}`,
      icon: <Receipt className="h-6 w-6" />,
      cardBg: 'from-rose-50/95 via-white to-red-50/40 border-rose-200/80',
      iconBg: 'from-[#be123c] to-[#f43f5e]',
      valueColor: 'text-[#be123c]',
    },
  ];

  // Chart calculations
  const feeKeys: FeeType[] = ['registration', 'uniform', 'books', 'tuition', 'transport'];
  const maxFeeValue = Math.max(
    1,
    ...feeKeys.map((k) => Math.max(metrics.byType[k].required, metrics.byType[k].paid)),
  );

  const collectionRate =
    metrics.totalRequired > 0
      ? Math.min(100, Math.round((metrics.totalCollected / metrics.totalRequired) * 100))
      : 0;
  const donutRadius = 52;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutDashOffset = donutCircumference - (collectionRate / 100) * donutCircumference;

  const cashFlowMax = Math.max(
    1,
    metrics.totalCollected,
    metrics.totalExpenses,
    Math.abs(metrics.netBalance),
  );

  const maxClassStudents = Math.max(1, ...classStats.map((c) => c.count));

  return (
    <div className="space-y-6">
      <SectionHeader
        title="لوحة التحكم الإحصائية"
        subtitle="متابعة فورية لأعداد الطلاب والإيرادات والمنصرفات وصافي الخزينة عبر رسوم بيانية تفاعلية."
        icon={<BarChart3 className="h-7 w-7" />}
        gradientClass="from-[#0369a1] to-[#0ea5e9]"
        rightContent={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('ledger')}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-sm transition-all hover:bg-slate-50 active:scale-[0.98]"
            >
              الجدول المالي الموحد
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="rounded-xl bg-gradient-to-l from-[#154388] to-[#2563eb] px-4 py-2 text-xs font-bold text-white shadow-sm transition-all hover:opacity-95 active:scale-[0.98]"
            >
              التقارير والطباعة A4
            </button>
          </div>
        }
      />

      {/* 9 Colorful KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card, idx) => (
          <motion.div
            key={card.title}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: idx * 0.03 }}
            whileHover={{ y: -3 }}
            className={`rounded-2xl border bg-gradient-to-br ${card.cardBg} p-5 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.12)] transition-shadow hover:shadow-lg`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-extrabold text-slate-800">{card.title}</div>
              <div
                className={`icon-3d flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${card.iconBg} text-white`}
              >
                {card.icon}
              </div>
            </div>
            <div className={`mt-3 text-3xl font-extrabold tabular-nums ${card.valueColor}`}>
              {card.value}
            </div>
            <div className="mt-2 border-t border-slate-200/60 pt-2 text-xs font-medium text-slate-600 tabular-nums">
              {card.detail}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Interactive Analytics Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Chart 1: Fee Categories Grouped Comparison */}
        <section className="saas-card rounded-2xl p-6 lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                تحليل الرسوم حسب النوع (المطلوب مقابل المحصل)
              </h3>
              <p className="text-xs text-slate-500">
                مرر المؤشر على أي عمود لعرض التفاصيل المالية الدقيقة
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-slate-700">
                <span className="h-3 w-3 rounded bg-[#94a3b8]" />
                المطلوب
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#166534]">
                <span className="h-3 w-3 rounded bg-[#10b981]" />
                المحصل
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#c2410c]">
                <span className="h-3 w-3 rounded bg-[#f59e0b]" />
                المتبقي
              </span>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-3 pt-4">
            {feeKeys.map((key) => {
              const item = metrics.byType[key];
              const reqPct = Math.round((item.required / maxFeeValue) * 100);
              const paidPct = Math.round((item.paid / maxFeeValue) * 100);
              const remPct = Math.round((item.remaining / maxFeeValue) * 100);
              const isHovered = hoveredBar === key;

              return (
                <div
                  key={key}
                  onMouseEnter={() => setHoveredBar(key)}
                  onMouseLeave={() => setHoveredBar(null)}
                  className={`relative flex flex-col items-center rounded-xl p-2 transition-colors ${
                    isHovered ? 'bg-slate-50' : ''
                  }`}
                >
                  {isHovered && (
                    <div className="absolute -top-2 z-10 w-36 -translate-y-full rounded-xl border border-slate-200 bg-slate-900 p-2.5 text-[11px] text-white shadow-xl">
                      <div className="font-bold text-amber-300">{FEE_TYPE_LABELS[key]}</div>
                      <div className="mt-1 flex justify-between tabular-nums">
                        <span>المطلوب:</span>
                        <span>{formatAmount(item.required)}</span>
                      </div>
                      <div className="flex justify-between text-emerald-300 tabular-nums">
                        <span>المحصل:</span>
                        <span>{formatAmount(item.paid)}</span>
                      </div>
                      <div className="flex justify-between text-amber-200 tabular-nums">
                        <span>المتبقي:</span>
                        <span>{formatAmount(item.remaining)}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex h-44 w-full items-end justify-center gap-1.5 border-b border-slate-200 pb-2">
                    <div
                      className="w-3.5 rounded-t-md bg-slate-300 transition-all duration-500"
                      style={{ height: `${Math.max(4, reqPct)}%` }}
                      title={`المطلوب: ${formatAmount(item.required)}`}
                    />
                    <div
                      className="w-3.5 rounded-t-md bg-gradient-to-t from-[#166534] to-[#10b981] transition-all duration-500"
                      style={{ height: `${Math.max(4, paidPct)}%` }}
                      title={`المحصل: ${formatAmount(item.paid)}`}
                    />
                    <div
                      className="w-3.5 rounded-t-md bg-gradient-to-t from-[#d97706] to-[#fbbf24] transition-all duration-500"
                      style={{ height: `${Math.max(4, remPct)}%` }}
                      title={`المتبقي: ${formatAmount(item.remaining)}`}
                    />
                  </div>
                  <div className="mt-2 text-center text-xs font-bold text-slate-700">
                    {FEE_TYPE_LABELS[key].replace('رسوم ', '')}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Chart 2: Collection Rate Donut + Cash Flow Comparison */}
        <section className="saas-card rounded-2xl p-6 lg:col-span-5 flex flex-col justify-between gap-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                مؤشر التحصيل والتدفق المالي
              </h3>
              <p className="text-xs text-slate-500">
                مقارنة الإيرادات المحصلة مع المنصرفات وصافي الخزينة
              </p>
            </div>
            <TrendingUp className="h-5 w-5 text-[#154388]" />
          </div>

          <div className="flex flex-col items-center gap-5 sm:flex-row">
            {/* Animated SVG Donut */}
            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
              <svg className="h-36 w-36 -rotate-90" viewBox="0 0 128 128">
                <circle
                  cx="64"
                  cy="64"
                  r={donutRadius}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="12"
                />
                <circle
                  cx="64"
                  cy="64"
                  r={donutRadius}
                  fill="none"
                  stroke="url(#alqalamDonutGrad)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={donutCircumference}
                  strokeDashoffset={donutDashOffset}
                  className="transition-all duration-700 ease-out"
                />
                <defs>
                  <linearGradient id="alqalamDonutGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#166534" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute text-center">
                <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {collectionRate}%
                </div>
                <div className="text-[11px] font-bold text-slate-500">نسبة التحصيل</div>
              </div>
            </div>

            {/* Cashflow Bars */}
            <div className="flex-1 w-full space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-xs font-bold">
                  <span className="text-emerald-800">الإيرادات المحصلة</span>
                  <span className="tabular-nums text-emerald-800">
                    {formatAmount(metrics.totalCollected)}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-[#10b981] to-[#166534] transition-all duration-500"
                    style={{
                      width: `${Math.round((metrics.totalCollected / cashFlowMax) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-bold">
                  <span className="text-rose-800">إجمالي المنصرفات</span>
                  <span className="tabular-nums text-rose-800">
                    {formatAmount(metrics.totalExpenses)}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-[#f43f5e] to-[#be123c] transition-all duration-500"
                    style={{
                      width: `${Math.round((metrics.totalExpenses / cashFlowMax) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-bold">
                  <span className="text-[#154388]">صافي الرصيد المتاح</span>
                  <span className="tabular-nums text-[#154388]">
                    {formatAmount(metrics.netBalance)}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-[#2563eb] to-[#154388] transition-all duration-500"
                    style={{
                      width: `${Math.max(0, Math.round((metrics.netBalance / cashFlowMax) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Class Distribution Visual + Table */}
      <section className="saas-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              توزيع الطلاب والتحصيل المالي حسب الفصول
            </h3>
            <p className="text-xs text-slate-500">
              مقارنة أعداد الطلاب والمبالغ المطلوبة والمحصلة في كل فصل دراسي
            </p>
          </div>
        </div>

        {classStats.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
            لا توجد فصول مسجلة بعد. أضف فصولاً من قسم إدارة الفصول لتظهر الإحصائيات هنا.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Visual Horizontal Student Count Bars */}
            <div className="space-y-3 lg:col-span-5">
              {classStats.map((cls) => {
                const pct = Math.round((cls.count / maxClassStudents) * 100);
                return (
                  <div key={cls.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900">
                        {cls.name} ({cls.teacherName})
                      </span>
                      <span className="font-extrabold text-[#154388] tabular-nums">
                        {cls.count} طالب
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-[#2563eb] to-[#154388] transition-all duration-500"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Clean Class Breakdown Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 lg:col-span-7">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs font-bold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">الفصل</th>
                    <th className="px-4 py-3">المدرسة</th>
                    <th className="px-4 py-3">الطلاب</th>
                    <th className="px-4 py-3">المطلوب</th>
                    <th className="px-4 py-3">المحصل</th>
                    <th className="px-4 py-3">المتبقي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {classStats.map((row) => (
                    <tr key={row.id} className="hover:bg-blue-50/40">
                      <td className="px-4 py-3 font-bold text-slate-900">{row.name}</td>
                      <td className="px-4 py-3 text-slate-700">{row.teacherName}</td>
                      <td className="px-4 py-3 font-bold text-[#154388] tabular-nums">
                        {row.count}
                      </td>
                      <td className="px-4 py-3 tabular-nums">{formatAmount(row.required)}</td>
                      <td className="px-4 py-3 font-bold text-emerald-700 tabular-nums">
                        {formatAmount(row.paid)}
                      </td>
                      <td className="px-4 py-3 font-bold text-rose-700 tabular-nums">
                        {formatAmount(row.remaining)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
