import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Menu,
  X,
} from 'lucide-react';
import { AuditBackupSection } from './components/AuditBackupSection';
import { ClassesSection } from './components/ClassesSection';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardSection } from './components/DashboardSection';
import { ExpensesSection } from './components/ExpensesSection';
import { FeeCollectionSection } from './components/FeeCollectionSection';
import { HomeSection } from './components/HomeSection';
import { ReportsSection, type ReportKind } from './components/ReportsSection';
import { StudentProfileModal } from './components/StudentProfileModal';
import { StudentRegistrationSection } from './components/StudentRegistrationSection';
import { TransportSection } from './components/TransportSection';
import { UnifiedLedgerSection } from './components/UnifiedLedgerSection';
import type {
  AppSection,
  BootstrapData,
  ClassRoom,
  Expense,
  FeePayment,
  Student,
  ToastMessage,
} from './types/kindergarten';
import { api } from './utils/api';
import { LOGO_URL, todayISO } from './utils/finance';

const EMPTY_DATA: BootstrapData = {
  classes: [],
  students: [],
  feeAccounts: [],
  feePayments: [],
  expenses: [],
  auditLogs: [],
};

const SECTION_TITLES: Record<AppSection, string> = {
  home: 'الصفحة الرئيسية',
  register: 'تسجيل وإدارة الطلاب',
  fees: 'تحصيل الرسوم',
  classes: 'إدارة الفصول',
  dashboard: 'لوحة التحكم',
  transport: 'طلب ترحيل',
  expenses: 'المنصرفات',
  ledger: 'الجدول المالي الموحد',
  reports: 'التقارير والطباعة A4',
  audit: 'سجل العمليات والنسخ الاحتياطي',
};

export default function App() {
  const [section, setSection] = useState<AppSection>('home');
  const [data, setData] = useState<BootstrapData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profileStudentId, setProfileStudentId] = useState<number | null>(null);
  const [feeInitialStudentId, setFeeInitialStudentId] = useState<number | null>(null);
  const [reportInitialKind, setReportInitialKind] = useState<ReportKind>('comprehensive_financial');
  const [reportInitialStudentId, setReportInitialStudentId] = useState<number | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    danger?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const pushToast = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const payload = await api.getBootstrap();
      setData(payload);
      setLoadError('');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'تعذر تحميل البيانات من الخادم.';
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const navigateTo = (target: AppSection) => {
    setSection(target);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Handlers
  const handleCreateClass = async (input: { name: string; teacherName: string }) => {
    try {
      await api.createClass(input);
      await refreshData();
      pushToast('success', `تم إضافة فصل "${input.name}" بنجاح.`);
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'تعذر إضافة الفصل.');
      throw error;
    }
  };

  const handleUpdateClass = async (
    id: number,
    input: { name: string; teacherName: string },
  ) => {
    try {
      await api.updateClass(id, input);
      await refreshData();
      pushToast('success', 'تم تحديث بيانات الفصل والمدرسة المسؤولة.');
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'تعذر تعديل الفصل.');
      throw error;
    }
  };

  const handleDeleteClass = (cls: ClassRoom, studentCount: number) => {
    if (studentCount > 0) {
      pushToast(
        'error',
        `لا يمكن حذف فصل "${cls.name}" لأنه يحتوي على ${studentCount} طالب. يرجى نقلهم إلى فصل آخر أو إزالتهم أولاً.`,
      );
      return;
    }
    setConfirmState({
      open: true,
      title: 'تأكيد حذف الفصل',
      message: `هل أنت متأكد من حذف فصل "${cls.name}"؟`,
      confirmLabel: 'حذف الفصل',
      danger: true,
      onConfirm: async () => {
        await api.deleteClass(cls.id);
        await refreshData();
        pushToast('success', `تم حذف فصل "${cls.name}".`);
      },
    });
  };

  const handleCreateStudent = async (input: {
    fullName: string;
    birthDate?: string;
    motherName?: string;
    address?: string;
    registrationDate?: string;
    classId?: number | null;
    teacherName?: string;
    notes?: string;
    photoData?: string;
  }) => {
    try {
      const res = await api.createStudent(input);
      await refreshData();
      pushToast('success', `تم تسجيل الطالب "${res.item.fullName}" بنجاح.`);
      return res.item;
    } catch (error) {
      console.error('[handleCreateStudent Error]', error);
      pushToast('error', error instanceof Error ? error.message : 'تعذر تسجيل الطالب.');
      throw error;
    }
  };

  const handleUpdateStudent = async (
    id: number,
    input: Partial<Omit<Student, 'id' | 'createdAt' | 'updatedAt'>> & { actionHint?: string },
  ) => {
    try {
      await api.updateStudent(id, input);
      await refreshData();
      pushToast(
        'success',
        input.actionHint === 'unassign'
          ? 'تمت إزالة الطالب من الفصل مع الاحتفاظ بملفه وسجلاته المالية.'
          : 'تم تحديث بيانات الطالب بنجاح.',
      );
    } catch (error) {
      console.error('[handleUpdateStudent Error]', error);
      pushToast('error', error instanceof Error ? error.message : 'تعذر تحديث بيانات الطالب.');
      throw error;
    }
  };

  const handleDeleteStudent = (student: Student) => {
    setConfirmState({
      open: true,
      title: 'تأكيد حذف ملف الطالب',
      message: `هل أنت متأكد من حذف ملف الطالب "${student.fullName}" نهائياً؟ سيتم حفظ نسخة أرشيفية من العمليات في سجل العمليات، ولكن سيُزال ملف الطالب من النظام.`,
      confirmLabel: 'حذف الطالب نهائياً',
      danger: true,
      onConfirm: async () => {
        await api.deleteStudent(student.id);
        if (profileStudentId === student.id) setProfileStudentId(null);
        await refreshData();
        pushToast('success', `تم حذف ملف الطالب "${student.fullName}".`);
      },
    });
  };

  const handleSaveRequiredFee = async (params: {
    studentId: number;
    feeType: string;
    installmentNo: number;
    requiredAmount: number;
  }) => {
    try {
      await api.upsertRequiredFee(params);
      await refreshData();
      pushToast('success', 'تم حفظ المبلغ المطلوب بنجاح.');
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'تعذر حفظ المبلغ المطلوب.');
      throw error;
    }
  };

  const handleAddPayment = async (params: {
    studentId: number;
    feeType: string;
    installmentNo: number;
    amount: number;
    paymentDate: string;
    notes?: string;
  }) => {
    try {
      await api.createFeePayment(params);
      await refreshData();
      pushToast('success', 'تم تسجيل الدفعة المالية وتحديث الأرصدة تلقائياً.');
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'تعذر تسجيل الدفعة.');
      throw error;
    }
  };

  const handleUpdatePayment = async (
    paymentId: number,
    params: { amount: number; paymentDate: string; notes?: string },
  ) => {
    try {
      await api.updateFeePayment(paymentId, params);
      await refreshData();
      pushToast('success', 'تم تعديل عملية الدفع وتسجيل التعديل.');
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'تعذر تعديل عملية الدفع.');
      throw error;
    }
  };

  const handleDeletePayment = (payment: FeePayment) => {
    setConfirmState({
      open: true,
      title: 'تأكيد إلغاء عملية الدفع',
      message: `هل تريد إلغاء هذه الدفعة المالية بمبلغ (${payment.amount}) بتاريخ ${payment.paymentDate}؟ سيتم الاحتفاظ بها في الأرشيف وسجل العمليات دون حذف صامت.`,
      confirmLabel: 'تأكيد الإلغاء',
      danger: true,
      onConfirm: async () => {
        await api.deleteFeePayment(payment.id);
        await refreshData();
        pushToast('success', 'تم إلغاء عملية الدفع وحفظها في سجل العمليات.');
      },
    });
  };

  const handleUpdateTransportEnrollment = async (params: {
    studentId: number;
    transportEnrolled: boolean;
    transportTotalFee: number;
    distributeMonthly?: boolean;
  }) => {
    try {
      await api.updateTransportEnrollment(params);
      await refreshData();
      pushToast(
        'success',
        params.transportEnrolled
          ? 'تم تحديث بيانات تسجيل الترحيل بنجاح.'
          : 'تم إلغاء تسجيل الطالب في الترحيل.',
      );
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'تعذر تحديث بيانات الترحيل.');
      throw error;
    }
  };

  const handleToggleTransportMonth = async (params: {
    studentId: number;
    monthNo: number;
    paid: boolean;
    paymentDate: string;
  }) => {
    try {
      await api.toggleTransportMonth(params);
      await refreshData();
      pushToast(
        'success',
        params.paid
          ? `تم تأكيد سداد قسط الشهر ${params.monthNo}.`
          : `تم إلغاء سداد قسط الشهر ${params.monthNo}.`,
      );
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'تعذر تحديث حالة قسط الترحيل.');
    }
  };

  const handleCreateExpense = async (input: {
    description: string;
    amount: number;
    expenseDate: string;
  }) => {
    try {
      await api.createExpense(input);
      await refreshData();
      pushToast('success', 'تم تسجيل المنصرف بنجاح.');
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'تعذر تسجيل المنصرف.');
      throw error;
    }
  };

  const handleUpdateExpense = async (
    id: number,
    input: { description: string; amount: number; expenseDate: string },
  ) => {
    try {
      await api.updateExpense(id, input);
      await refreshData();
      pushToast('success', 'تم تعديل المنصرف بنجاح.');
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'تعذر تعديل المنصرف.');
      throw error;
    }
  };

  const handleDeleteExpense = (expense: Expense) => {
    setConfirmState({
      open: true,
      title: 'تأكيد حذف المنصرف',
      message: `هل أنت متأكد من حذف المنصرف "${expense.description}" بمبلغ (${expense.amount})؟`,
      confirmLabel: 'حذف المنصرف',
      danger: true,
      onConfirm: async () => {
        await api.deleteExpense(expense.id);
        await refreshData();
        pushToast('success', 'تم حذف المنصرف وتحديث الإحصائيات.');
      },
    });
  };

  const handleDownloadBackup = async () => {
    try {
      const backup = await api.exportBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `alqalam-backup-${todayISO()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      pushToast('success', 'تم تنزيل النسخة الاحتياطية بنجاح.');
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'تعذر تنزيل النسخة الاحتياطية.');
    }
  };

  const handleRequestRestore = (payload: unknown) => {
    setConfirmState({
      open: true,
      title: 'تأكيد استعادة النسخة الاحتياطية',
      message:
        'سيتم استبدال البيانات الحالية ببيانات ملف النسخة الاحتياطية المختار. هل تريد المتابعة؟',
      confirmLabel: 'استعادة البيانات',
      danger: false,
      onConfirm: async () => {
        await api.restoreBackup(payload);
        await refreshData();
        pushToast('success', 'تمت استعادة النسخة الاحتياطية بنجاح.');
      },
    });
  };

  const profileStudent =
    profileStudentId !== null
      ? data.students.find((s) => s.id === profileStudentId) ?? null
      : null;

  return (
    <div className="min-h-screen text-slate-900">
      {/* Luxury Top Brand Accent Strip + Glass Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md no-print">
        <div
          className="h-1 w-full bg-gradient-to-l from-[#154388] via-[#d99b06] to-[#166534]"
          aria-hidden="true"
        />
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3 sm:px-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="flex items-center gap-3 whitespace-nowrap shrink-0 text-right transition-opacity hover:opacity-90"
          >
            <img
              src={LOGO_URL}
              alt="شعار روضة القلم النموذجية"
              referrerPolicy="no-referrer"
              className="h-9 w-11 rounded-lg border border-slate-200 bg-white object-contain p-0.5 shadow-xs"
            />
            <span className="text-base font-extrabold tracking-tight text-slate-900">
              روضة القلم النموذجية
            </span>
          </button>

          {/* Zone 2: Concise Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-bold text-slate-600">
            {(
              [
                ['home', 'الرئيسية'],
                ['fees', 'تحصيل الرسوم'],
                ['ledger', 'الجدول المالي'],
                ['dashboard', 'لوحة التحكم'],
                ['reports', 'التقارير والطباعة'],
              ] as Array<[AppSection, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`whitespace-nowrap shrink-0 border-b-2 py-1.5 transition-colors ${
                  section === id
                    ? 'border-[#154388] text-[#154388]'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action + Mobile Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('register')}
              className="hidden sm:inline-flex whitespace-nowrap shrink-0 rounded-xl bg-gradient-to-l from-[#154388] to-[#2563eb] px-4 py-2 text-xs font-bold text-white shadow-sm transition-all hover:shadow-md hover:opacity-95 active:scale-[0.98]"
            >
              تسجيل طالب جديد
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 lg:hidden"
              aria-label="القائمة"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(SECTION_TITLES) as AppSection[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateTo(id)}
                  className={`rounded-xl px-3 py-2.5 text-right text-xs font-bold transition-colors ${
                    section === id
                      ? 'bg-gradient-to-l from-[#154388] to-[#2563eb] text-white'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {SECTION_TITLES[id]}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Viewport */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        {section !== 'home' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/80 px-4 py-2.5 backdrop-blur-sm no-print">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigateTo('home')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-1.5 text-xs font-bold text-slate-800 transition-colors hover:bg-[#154388] hover:text-white"
              >
                <ArrowRight className="h-4 w-4" />
                العودة للرئيسية
              </button>
              <span className="text-sm font-extrabold text-[#154388]">
                {SECTION_TITLES[section]}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(['classes', 'transport', 'expenses', 'ledger', 'reports', 'audit'] as AppSection[]).map(
                (sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => navigateTo(sec)}
                    className={`rounded-xl px-3 py-1.5 font-bold transition-colors ${
                      section === sec
                        ? 'bg-[#154388] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {SECTION_TITLES[sec]}
                  </button>
                ),
              )}
            </div>
          </div>
        )}

        {loadError && (
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 no-print">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={refreshData}
              className="rounded-xl bg-rose-700 px-3.5 py-1.5 text-xs font-bold text-white"
            >
              إعادة المحاولة
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white/80 p-6"
              />
            ))}
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={section}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              {section === 'home' && (
                <HomeSection
                  data={data}
                  onNavigate={navigateTo}
                  onOpenStudent={(s) => setProfileStudentId(s.id)}
                />
              )}

              {section === 'register' && (
                <StudentRegistrationSection
                  students={data.students}
                  classes={data.classes}
                  onCreateStudent={handleCreateStudent}
                  onUpdateStudent={handleUpdateStudent}
                  onDeleteStudent={handleDeleteStudent}
                  onOpenProfile={(s) => setProfileStudentId(s.id)}
                  onError={(msg) => pushToast('error', msg)}
                />
              )}

              {section === 'fees' && (
                <FeeCollectionSection
                  students={data.students}
                  classes={data.classes}
                  feeAccounts={data.feeAccounts}
                  feePayments={data.feePayments}
                  initialStudentId={feeInitialStudentId}
                  onSaveRequired={handleSaveRequiredFee}
                  onAddPayment={handleAddPayment}
                  onUpdatePayment={handleUpdatePayment}
                  onDeletePayment={handleDeletePayment}
                />
              )}

              {section === 'classes' && (
                <ClassesSection
                  classes={data.classes}
                  students={data.students}
                  onCreateClass={handleCreateClass}
                  onUpdateClass={handleUpdateClass}
                  onDeleteClass={handleDeleteClass}
                  onUpdateStudent={handleUpdateStudent}
                  onOpenStudent={(s) => setProfileStudentId(s.id)}
                />
              )}

              {section === 'dashboard' && (
                <DashboardSection data={data} onNavigate={navigateTo} />
              )}

              {section === 'transport' && (
                <TransportSection
                  students={data.students}
                  classes={data.classes}
                  feeAccounts={data.feeAccounts}
                  feePayments={data.feePayments}
                  onUpdateTransportEnrollment={handleUpdateTransportEnrollment}
                  onToggleTransportMonth={handleToggleTransportMonth}
                  onSaveRequired={handleSaveRequiredFee}
                  onAddPayment={handleAddPayment}
                  onUpdatePayment={handleUpdatePayment}
                  onDeletePayment={handleDeletePayment}
                />
              )}

              {section === 'expenses' && (
                <ExpensesSection
                  expenses={data.expenses}
                  onCreateExpense={handleCreateExpense}
                  onUpdateExpense={handleUpdateExpense}
                  onDeleteExpense={handleDeleteExpense}
                />
              )}

              {section === 'ledger' && (
                <UnifiedLedgerSection
                  students={data.students}
                  classes={data.classes}
                  feeAccounts={data.feeAccounts}
                  feePayments={data.feePayments}
                  onSaveRequired={handleSaveRequiredFee}
                  onAddPayment={handleAddPayment}
                  onUpdatePayment={handleUpdatePayment}
                  onDeletePayment={handleDeletePayment}
                  onOpenStudent={(s) => setProfileStudentId(s.id)}
                />
              )}

              {section === 'reports' && (
                <ReportsSection
                  data={data}
                  initialReport={reportInitialKind}
                  initialStudentId={reportInitialStudentId}
                />
              )}

              {section === 'audit' && (
                <AuditBackupSection
                  auditLogs={data.auditLogs}
                  onDownloadBackup={handleDownloadBackup}
                  onRequestRestore={handleRequestRestore}
                  onError={(msg) => pushToast('error', msg)}
                />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      {/* Independent Student File Modal */}
      <StudentProfileModal
        student={profileStudent}
        classes={data.classes}
        feeAccounts={data.feeAccounts}
        feePayments={data.feePayments}
        onClose={() => setProfileStudentId(null)}
        onUpdateStudent={handleUpdateStudent}
        onDeleteStudent={handleDeleteStudent}
        onPrintReport={(reportType, studentId) => {
          setReportInitialKind(reportType);
          setReportInitialStudentId(studentId);
          setProfileStudentId(null);
          navigateTo('reports');
        }}
        onNavigateToFee={(studentId) => {
          setFeeInitialStudentId(studentId);
          setProfileStudentId(null);
          navigateTo('fees');
        }}
        onError={(msg) => pushToast('error', msg)}
      />

      {/* Confirmation Dialog */}
      {confirmState && (
        <ConfirmDialog
          open={confirmState.open}
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          danger={confirmState.danger}
          loading={confirmLoading}
          onCancel={() => setConfirmState(null)}
          onConfirm={async () => {
            setConfirmLoading(true);
            try {
              await confirmState.onConfirm();
              setConfirmState(null);
            } catch (error) {
              pushToast(
                'error',
                error instanceof Error ? error.message : 'حدث خطأ أثناء تنفيذ العملية.',
              );
            } finally {
              setConfirmLoading(false);
            }
          }}
        />
      )}

      {/* Toast Stack */}
      <div className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 no-print">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.95 }}
              className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-bold shadow-xl ${
                toast.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-rose-700 shrink-0" />
              )}
              <span>{toast.text}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
