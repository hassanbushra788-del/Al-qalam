import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Bus,
  FileSpreadsheet,
  FolderKanban,
  History,
  Printer,
  Receipt,
  Search,
  Sparkles,
  UserPlus,
  Wallet,
} from 'lucide-react';
import type { AppSection, BootstrapData, Student } from '../types/kindergarten';
import { formatAmount, getDashboardMetrics, LOGO_URL, normalizeArabic } from '../utils/finance';
import { StudentAvatar } from './StudentAvatar';

interface HomeSectionProps {
  data: BootstrapData;
  onNavigate: (section: AppSection) => void;
  onOpenStudent: (student: Student) => void;
}

export const HomeSection: React.FC<HomeSectionProps> = ({
  data,
  onNavigate,
  onOpenStudent,
}) => {
  const [search, setSearch] = useState('');
  const metrics = useMemo(() => getDashboardMetrics(data), [data]);

  const classMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of data.classes) map.set(c.id, c.name);
    return map;
  }, [data.classes]);

  const matchedStudents = useMemo(() => {
    const q = normalizeArabic(search);
    if (!q) return [];
    return data.students
      .filter((s) => normalizeArabic(s.fullName).includes(q))
      .slice(0, 8);
  }, [data.students, search]);

  const transportCount = useMemo(
    () => data.students.filter((s) => s.transportEnrolled).length,
    [data.students],
  );

  const primaryCards: Array<{
    id: AppSection;
    title: string;
    subtitle: string;
    metricText: string;
    icon: React.ReactNode;
    cardGradient: string;
    iconGradient: string;
    ringHover: string;
    textAccent: string;
  }> = [
    {
      id: 'register',
      title: 'تسجيل طالب جديد',
      subtitle: 'إضافة الطلاب، التقاط الصور بالكاميرا، استكمال البيانات، وتوزيع الفصول',
      metricText: `${metrics.totalStudents} طالب مسجل`,
      icon: <UserPlus className="h-8 w-8" />,
      cardGradient: 'from-blue-50/90 via-white to-indigo-50/50',
      iconGradient: 'from-[#154388] to-[#2563eb]',
      ringHover: 'hover:border-[#2563eb]/40',
      textAccent: 'text-[#154388]',
    },
    {
      id: 'fees',
      title: 'تحصيل الرسوم',
      subtitle: 'رسوم التسجيل، اللبس، الكتب، أقساط الدراسة الثلاثة، ورسوم الترحيل',
      metricText: `محصل: ${formatAmount(metrics.totalCollected)}`,
      icon: <Wallet className="h-8 w-8" />,
      cardGradient: 'from-emerald-50/90 via-white to-teal-50/50',
      iconGradient: 'from-[#166534] to-[#10b981]',
      ringHover: 'hover:border-emerald-400/60',
      textAccent: 'text-[#166534]',
    },
    {
      id: 'classes',
      title: 'إدارة الفصول',
      subtitle: 'تنظيم الفصول الدراسية، تعيين المدرسات، ومتابعة ونقل الطلاب',
      metricText: `${metrics.totalClasses} فصول نشطة`,
      icon: <FolderKanban className="h-8 w-8" />,
      cardGradient: 'from-amber-50/90 via-white to-yellow-50/50',
      iconGradient: 'from-[#b45309] to-[#f59e0b]',
      ringHover: 'hover:border-amber-400/70',
      textAccent: 'text-[#b45309]',
    },
    {
      id: 'dashboard',
      title: 'لوحة التحكم',
      subtitle: 'إحصائيات حية ورسوم بيانية شاملة للإيرادات والمنصرفات والطلاب',
      metricText: `نسبة التحصيل ${metrics.totalRequired > 0 ? Math.round((metrics.totalCollected / metrics.totalRequired) * 100) : 0}%`,
      icon: <BarChart3 className="h-8 w-8" />,
      cardGradient: 'from-sky-50/90 via-white to-blue-50/50',
      iconGradient: 'from-[#0369a1] to-[#0ea5e9]',
      ringHover: 'hover:border-sky-400/60',
      textAccent: 'text-[#0369a1]',
    },
    {
      id: 'transport',
      title: 'طلب ترحيل',
      subtitle: 'تسجيل الطلاب في خدمة الترحيل وتحصيل ومتابعة الأقساط السبعة',
      metricText: `${transportCount} مشترك بالترحيل`,
      icon: <Bus className="h-8 w-8" />,
      cardGradient: 'from-orange-50/90 via-white to-amber-50/50',
      iconGradient: 'from-[#c2410c] to-[#f97316]',
      ringHover: 'hover:border-orange-400/60',
      textAccent: 'text-[#c2410c]',
    },
    {
      id: 'expenses',
      title: 'المنصرفات',
      subtitle: 'تسجيل المصروفات اليومية للروضة وتعديلها ومراجعتها بدقة',
      metricText: `إجمالي: ${formatAmount(metrics.totalExpenses)}`,
      icon: <Receipt className="h-8 w-8" />,
      cardGradient: 'from-rose-50/90 via-white to-red-50/40',
      iconGradient: 'from-[#be123c] to-[#f43f5e]',
      ringHover: 'hover:border-rose-400/60',
      textAccent: 'text-[#be123c]',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Luxury Brand Hero Showcase */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-bl from-[#0e2d5e] via-[#154388] to-[#1e5cb8] p-6 text-white shadow-[0_20px_50px_-15px_rgba(21,67,136,0.45)] md:p-9"
      >
        {/* Soft decorative sunlight & palm aura */}
        <div
          className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#f59e0b]/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-28 right-1/4 h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
          {/* Logo + Title + Welcome */}
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="relative shrink-0 self-start sm:self-auto">
              <div className="rounded-2xl border-2 border-amber-300/60 bg-white p-2 shadow-xl">
                <img
                  src={LOGO_URL}
                  alt="شعار روضة القلم النموذجية"
                  referrerPolicy="no-referrer"
                  className="h-24 w-28 rounded-xl object-contain"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <Sparkles className="h-4 w-4" />
                <span>بوابة الإدارة الذكية والشؤون المالية</span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl md:text-4xl">
                روضة القلم النموذجية
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-blue-100/95">
                مرحباً بكم في النظام الإلكتروني المتكامل لإدارة شؤون الأطفال، الفصول الدراسية، تحصيل الرسوم، متابعة الترحيل، وإصدار التقارير المالية بدقة وسهولة.
              </p>

              {/* Quick Live Stats Strip */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs font-semibold text-blue-100">
                <span>الطلاب: {metrics.totalStudents}</span>
                <span aria-hidden="true" className="text-amber-300">•</span>
                <span>الفصول: {metrics.totalClasses}</span>
                <span aria-hidden="true" className="text-amber-300">•</span>
                <span className="tabular-nums text-emerald-200">
                  المحصل: {formatAmount(metrics.totalCollected)}
                </span>
                <span aria-hidden="true" className="text-amber-300">•</span>
                <span className="tabular-nums text-amber-200">
                  المتبقي: {formatAmount(metrics.totalRemaining)}
                </span>
              </div>
            </div>
          </div>

          {/* Elevated Instant Student Search */}
          <div className="relative w-full lg:max-w-md">
            <div className="rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-md">
              <label className="mb-2 block text-xs font-bold text-amber-200">
                الوصول السريع لملف الطالب
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث باسم الطالب لفتح ملفه فوراً..."
                  className="w-full rounded-xl border border-white/30 bg-white py-3 pr-10 pl-4 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-300/40"
                />
              </div>
            </div>

            {search.trim().length > 0 && (
              <div className="absolute left-0 right-0 z-20 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl divide-y divide-slate-100">
                {matchedStudents.length === 0 ? (
                  <div className="p-4 text-center text-sm text-slate-500">
                    لم يتم العثور على طالب بهذا الاسم.{' '}
                    <button
                      type="button"
                      onClick={() => onNavigate('register')}
                      className="font-bold text-[#154388] underline"
                    >
                      تسجيل طالب جديد
                    </button>
                  </div>
                ) : (
                  matchedStudents.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onOpenStudent(s);
                        setSearch('');
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right transition-colors hover:bg-blue-50/60"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <StudentAvatar name={s.fullName} photoData={s.photoData} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-slate-900">
                            {s.fullName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {s.classId ? classMap.get(s.classId) ?? 'فصل' : 'غير موزع على فصل'}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-[#154388]">
                        فتح الملف
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </motion.section>

      {/* 6 Main Colorful Cards with 3D-Styled Icon Medallions */}
      <section aria-label="الأقسام الرئيسية">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">الأقسام الرئيسية للنظام</h2>
            <p className="text-xs text-slate-500">
              اختر القسم المطلوب لإدارة العمليات اليومية بسلاسة
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {primaryCards.map((card, index) => (
            <motion.button
              key={card.id}
              type="button"
              onClick={() => onNavigate(card.id)}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.28,
                delay: index * 0.045,
                ease: [0.16, 1, 0.3, 1],
              }}
              whileHover={{ y: -5 }}
              whileTap={{ scale: 0.985 }}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br ${card.cardGradient} p-6 text-right shadow-[0_8px_24px_-10px_rgba(15,23,42,0.1)] transition-shadow hover:shadow-[0_18px_36px_-12px_rgba(21,67,136,0.2)] ${card.ringHover}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div
                  className={`icon-3d flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${card.iconGradient} text-white transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3`}
                >
                  {card.icon}
                </div>

                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold ${card.textAccent} opacity-80 transition-transform group-hover:-translate-x-1 group-hover:opacity-100`}
                >
                  <span>دخول</span>
                  <ArrowLeft className="h-3.5 w-3.5" />
                </span>
              </div>

              <div className="mt-6">
                <h3 className="text-xl font-extrabold text-slate-900">{card.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {card.subtitle}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-200/70 pt-3 text-xs">
                <span className={`font-bold tabular-nums ${card.textAccent}`}>
                  {card.metricText}
                </span>
                <span className="text-slate-400">اضغط للفتح</span>
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* Secondary Accounting & Reporting Tools */}
      <section aria-label="أدوات المحاسبة والتقارير">
        <div className="mb-4">
          <h2 className="text-lg font-extrabold text-slate-900">
            المحاسبة الموحدة والتقارير والأمان
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <motion.button
            type="button"
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => onNavigate('ledger')}
            className="saas-card group flex items-center gap-4 rounded-2xl p-5 text-right transition-all hover:border-[#154388]/40"
          >
            <div className="icon-3d flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#154388] to-[#3b82f6] text-white transition-transform group-hover:scale-105">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <div>
              <div className="text-base font-extrabold text-slate-900">الجدول المالي الموحد</div>
              <div className="mt-0.5 text-xs leading-relaxed text-slate-600">
                متابعة وتحصيل جميع الرسوم والأقساط لكل الطلاب من شاشة واحدة
              </div>
            </div>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => onNavigate('reports')}
            className="saas-card group flex items-center gap-4 rounded-2xl p-5 text-right transition-all hover:border-emerald-400/60"
          >
            <div className="icon-3d flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#166534] to-[#10b981] text-white transition-transform group-hover:scale-105">
              <Printer className="h-6 w-6" />
            </div>
            <div>
              <div className="text-base font-extrabold text-slate-900">التقارير والطباعة A4</div>
              <div className="mt-0.5 text-xs leading-relaxed text-slate-600">
                13 تقريراً مالياً وإدارياً منظماً وجاهزاً للطباعة الفورية
              </div>
            </div>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => onNavigate('audit')}
            className="saas-card group flex items-center gap-4 rounded-2xl p-5 text-right transition-all hover:border-amber-400/70"
          >
            <div className="icon-3d flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#b45309] to-[#f59e0b] text-white transition-transform group-hover:scale-105">
              <History className="h-6 w-6" />
            </div>
            <div>
              <div className="text-base font-extrabold text-slate-900">سجل العمليات والنسخ الاحتياطي</div>
              <div className="mt-0.5 text-xs leading-relaxed text-slate-600">
                تتبع التعديلات وحفظ واستعادة النسخ الاحتياطية لقاعدة البيانات
              </div>
            </div>
          </motion.button>
        </div>
      </section>

      {data.students.length === 0 && (
        <section className="rounded-2xl border border-amber-300/70 bg-gradient-to-l from-amber-50 to-orange-50/60 p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="icon-3d flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#d99b06] to-[#f59e0b] text-white">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-slate-900">
                  ابدأ بإعداد الفصول وتسجيل الطلاب
                </div>
                <div className="text-xs text-slate-600">
                  النظام متصل بقاعدة البيانات الدائمة وجاهز للاستخدام. أضف الفصول ثم سجل الطلاب للانطلاق.
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('classes')}
                className="rounded-xl border border-amber-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-amber-50"
              >
                إضافة فصول
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="rounded-xl bg-gradient-to-l from-[#154388] to-[#2563eb] px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95"
              >
                تسجيل طالب جديد
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
