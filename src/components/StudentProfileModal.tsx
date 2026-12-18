import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Edit3,
  FolderMinus,
  Image as ImageIcon,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import type { ClassRoom, FeeAccount, FeePayment, Student } from '../types/kindergarten';
import {
  compressImageFile,
  FEE_TYPE_LABELS,
  formatAmount,
  getStudentTotalSummary,
} from '../utils/finance';
import { CameraModal } from './CameraModal';
import { StudentAvatar } from './StudentAvatar';

interface StudentProfileModalProps {
  student: Student | null;
  classes: ClassRoom[];
  feeAccounts: FeeAccount[];
  feePayments: FeePayment[];
  onClose: () => void;
  onUpdateStudent: (
    id: number,
    data: Partial<Omit<Student, 'id' | 'createdAt' | 'updatedAt'>> & { actionHint?: string },
  ) => Promise<void>;
  onDeleteStudent: (student: Student) => void;
  onPrintReport: (reportType: 'student_file' | 'student_fees', studentId: number) => void;
  onNavigateToFee: (studentId: number) => void;
  onError?: (message: string) => void;
}

export const StudentProfileModal: React.FC<StudentProfileModalProps> = ({
  student,
  classes,
  feeAccounts,
  feePayments,
  onClose,
  onUpdateStudent,
  onDeleteStudent,
  onPrintReport,
  onNavigateToFee,
  onError,
}) => {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setEditing(false);
  }, [student?.id]);

  const [form, setForm] = useState({
    fullName: '',
    birthDate: '',
    motherName: '',
    address: '',
    registrationDate: '',
    classId: '',
    teacherName: '',
    notes: '',
    photoData: '',
  });

  const summary = useMemo(() => {
    if (!student) return null;
    return getStudentTotalSummary(student, feeAccounts, feePayments);
  }, [student, feeAccounts, feePayments]);

  const studentPayments = useMemo(() => {
    if (!student) return [];
    return feePayments.filter((p) => p.studentId === student.id);
  }, [student, feePayments]);

  if (!student || !summary) return null;

  const assignedClass = classes.find((c) => c.id === student.classId);

  const startEdit = () => {
    setForm({
      fullName: student.fullName,
      birthDate: student.birthDate,
      motherName: student.motherName,
      address: student.address,
      registrationDate: student.registrationDate,
      classId: student.classId ? String(student.classId) : '',
      teacherName: student.teacherName,
      notes: student.notes,
      photoData: student.photoData,
    });
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) return;
    setSaving(true);
    try {
      await onUpdateStudent(student.id, {
        fullName: form.fullName,
        birthDate: form.birthDate,
        motherName: form.motherName,
        address: form.address,
        registrationDate: form.registrationDate,
        classId: form.classId ? Number(form.classId) : null,
        teacherName: form.teacherName,
        notes: form.notes,
        photoData: form.photoData,
      });
      setEditing(false);
    } catch (error) {
      console.error('[Student Profile Edit Error]', error);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickClassChange = async (newClassIdStr: string) => {
    try {
      const newClassId = newClassIdStr ? Number(newClassIdStr) : null;
      const cls = classes.find((c) => c.id === newClassId);
      await onUpdateStudent(student.id, {
        classId: newClassId,
        teacherName: cls ? cls.teacherName : '',
      });
    } catch (error) {
      console.error('[Student Quick Class Change Error]', error);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      if (editing) {
        setForm((prev) => ({ ...prev, photoData: dataUrl }));
      } else {
        await onUpdateStudent(student.id, { photoData: dataUrl });
      }
    } catch (error) {
      console.error('[Student Profile Photo Error]', error);
      onError?.(error instanceof Error ? error.message : 'تعذر تحميل صورة الطالب.');
    } finally {
      e.target.value = '';
    }
  };

  const missingFields = [
    !student.birthDate && 'تاريخ الميلاد',
    !student.motherName && 'اسم الأم',
    !student.address && 'السكن',
    !student.registrationDate && 'تاريخ التسجيل',
    !student.classId && 'الفصل',
    !student.photoData && 'صورة الطالب',
  ].filter(Boolean) as string[];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm no-print"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Luxury Gradient Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-gradient-to-l from-[#0e2d5e] via-[#154388] to-[#1e5cb8] px-6 py-5 text-white">
          <div className="flex items-center gap-4">
            <div className="rounded-2xl border-2 border-white/40 bg-white/10 p-1">
              <StudentAvatar
                name={student.fullName}
                photoData={editing ? form.photoData : student.photoData}
                size="xl"
              />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-white">{student.fullName}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-blue-100">
                <span>الفصل: {assignedClass ? assignedClass.name : 'غير محدد'}</span>
                <span aria-hidden="true">·</span>
                <span>المعلمة: {student.teacherName || 'غير محددة'}</span>
                <span aria-hidden="true">·</span>
                <span>الترحيل: {student.transportEnrolled ? 'مشترك' : 'غير مشترك'}</span>
              </div>
              {missingFields.length > 0 && (
                <p className="mt-1 text-xs font-bold text-amber-300">
                  بيانات غير مكتملة: {missingFields.join('، ')}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onPrintReport('student_file', student.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-sm hover:bg-white/25"
            >
              <Printer className="h-4 w-4" />
              طباعة الملف
            </button>
            <button
              type="button"
              onClick={() => onPrintReport('student_fees', student.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-sm hover:bg-white/25"
            >
              <Printer className="h-4 w-4" />
              طباعة كشف الرسوم
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-blue-100 hover:bg-white/15 hover:text-white"
              aria-label="إغلاق"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto bg-slate-50/60 p-6 space-y-6">
          {/* Quick Actions Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={editing ? () => setEditing(false) : startEdit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#154388] to-[#2563eb] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:opacity-95"
              >
                <Edit3 className="h-3.5 w-3.5" />
                {editing ? 'إلغاء التعديل' : missingFields.length > 0 ? 'تعديل واستكمال البيانات' : 'تعديل البيانات'}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <ImageIcon className="h-3.5 w-3.5 text-[#154388]" />
                تغيير الصورة
              </button>

              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Camera className="h-3.5 w-3.5 text-[#166534]" />
                الكاميرا
              </button>

              {(editing ? form.photoData : student.photoData) && (
                <button
                  type="button"
                  onClick={async () => {
                    if (editing) setForm((p) => ({ ...p, photoData: '' }));
                    else await onUpdateStudent(student.id, { photoData: '' });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  حذف الصورة
                </button>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {student.classId && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateStudent(student.id, {
                      classId: null,
                      teacherName: '',
                      actionHint: 'unassign',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                >
                  <FolderMinus className="h-3.5 w-3.5" />
                  إزالة من الفصل فقط
                </button>
              )}
              <button
                type="button"
                onClick={() => onDeleteStudent(student)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                حذف الطالب نهائياً
              </button>
            </div>
          </div>

          {!editing && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div>
                <div className="text-sm font-extrabold text-slate-900">
                  {student.classId ? 'تغيير فصل الطالب / نقل إلى فصل آخر' : 'إضافة الطالب وتحديد فصله مباشرة'}
                </div>
                <div className="text-xs text-slate-500">
                  يتم تحديث قائمة طلاب الفصل والمعلمة المسؤولة تلقائياً دون المساس بالسجل المالي.
                </div>
              </div>
              <select
                value={student.classId ? String(student.classId) : ''}
                onChange={(e) => handleQuickClassChange(e.target.value)}
                className="modern-input min-w-[220px] px-3 py-2 text-sm text-slate-900"
              >
                <option value="">-- بدون فصل محدد --</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} ({cls.teacherName})
                  </option>
                ))}
              </select>
            </div>
          )}

          {editing ? (
            <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-base font-extrabold text-slate-900">تعديل واستكمال بيانات الطالب</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">اسم الطالب</label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                    className="modern-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">تاريخ الميلاد</label>
                  <input
                    type="date"
                    value={form.birthDate}
                    onChange={(e) => setForm((p) => ({ ...p, birthDate: e.target.value }))}
                    className="modern-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">اسم الأم</label>
                  <input
                    type="text"
                    value={form.motherName}
                    onChange={(e) => setForm((p) => ({ ...p, motherName: e.target.value }))}
                    className="modern-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">السكن</label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                    className="modern-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">تاريخ التسجيل</label>
                  <input
                    type="date"
                    value={form.registrationDate}
                    onChange={(e) => setForm((p) => ({ ...p, registrationDate: e.target.value }))}
                    className="modern-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">الفصل</label>
                  <select
                    value={form.classId}
                    onChange={(e) => {
                      const val = e.target.value;
                      const cls = classes.find((c) => String(c.id) === val);
                      setForm((p) => ({
                        ...p,
                        classId: val,
                        teacherName: cls ? cls.teacherName : p.teacherName,
                      }));
                    }}
                    className="modern-input w-full px-3 py-2 text-sm"
                  >
                    <option value="">-- غير محدد --</option>
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    اسم المدرسة المسؤولة عن الفصل
                  </label>
                  <input
                    type="text"
                    value={form.teacherName}
                    onChange={(e) => setForm((p) => ({ ...p, teacherName: e.target.value }))}
                    className="modern-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">الملاحظات</label>
                  <input
                    type="text"
                    value={form.notes}
                    onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                    className="modern-input w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#166534] to-[#10b981] px-5 py-2 text-sm font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {saving ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                </button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-3">
              <div>
                <div className="text-xs text-slate-500">تاريخ الميلاد</div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {student.birthDate || 'غير مسجل'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">اسم الأم</div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {student.motherName || 'غير مسجل'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">السكن</div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {student.address || 'غير مسجل'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">تاريخ التسجيل</div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {student.registrationDate || 'غير مسجل'}
                </div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-xs text-slate-500">الملاحظات</div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {student.notes || 'لا توجد ملاحظات'}
                </div>
              </div>
            </div>
          )}

          {/* Financial Summary */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">الملخص المالي للطالب</h3>
              <button
                type="button"
                onClick={() => onNavigateToFee(student.id)}
                className="rounded-xl bg-gradient-to-l from-[#154388] to-[#2563eb] px-4 py-2 text-xs font-bold text-white shadow-xs hover:opacity-95"
              >
                تحصيل أو تعديل الرسوم
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs text-slate-500">إجمالي الرسوم المطلوبة</div>
                <div className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">
                  {formatAmount(summary.totalRequired)}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="text-xs text-emerald-700">إجمالي المبالغ المدفوعة</div>
                <div className="mt-1 text-xl font-extrabold text-emerald-800 tabular-nums">
                  {formatAmount(summary.totalPaid)}
                </div>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
                <div className="text-xs text-rose-700">إجمالي المبالغ المتبقية</div>
                <div className="mt-1 text-xl font-extrabold text-rose-800 tabular-nums">
                  {formatAmount(summary.totalRemaining)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs font-bold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">البند المالي</th>
                    <th className="px-4 py-2.5">المطلوب</th>
                    <th className="px-4 py-2.5">المدفوع</th>
                    <th className="px-4 py-2.5">المتبقي</th>
                    <th className="px-4 py-2.5">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {summary.allSlots
                    .filter((slot) => slot.required > 0 || slot.paid > 0 || slot.feeType !== 'transport' || student.transportEnrolled)
                    .map((slot) => (
                      <tr key={`${slot.feeType}-${slot.installmentNo}`}>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{slot.label}</td>
                        <td className="px-4 py-2.5 tabular-nums">{formatAmount(slot.required)}</td>
                        <td className="px-4 py-2.5 font-bold text-emerald-700 tabular-nums">
                          {formatAmount(slot.paid)}
                        </td>
                        <td className="px-4 py-2.5 font-bold text-rose-700 tabular-nums">
                          {formatAmount(slot.remaining)}
                        </td>
                        <td className="px-4 py-2.5">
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
                              ? 'تم السداد'
                              : slot.status === 'partial'
                                ? 'سداد جزئي'
                                : slot.status === 'unpaid'
                                  ? 'غير مسدد'
                                  : 'لم يحدد مبلغ'}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Payment History */}
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-base font-extrabold text-slate-900">سجل الدفعات المالية للطالب</h3>
            {studentPayments.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-sm text-slate-500">
                لا توجد عمليات دفع مسجلة لهذا الطالب حتى الآن.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 font-bold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">التاريخ</th>
                      <th className="px-3 py-2">نوع الرسوم</th>
                      <th className="px-3 py-2">المبلغ</th>
                      <th className="px-3 py-2">ملاحظات</th>
                      <th className="px-3 py-2">حالة العملية</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {studentPayments.map((p) => (
                      <tr key={p.id} className={p.isDeleted ? 'bg-rose-50/40 text-slate-400 line-through' : ''}>
                        <td className="px-3 py-2 tabular-nums">{p.paymentDate}</td>
                        <td className="px-3 py-2">
                          {FEE_TYPE_LABELS[p.feeType]}
                          {p.installmentNo > 0 ? ` (${p.installmentNo})` : ''}
                        </td>
                        <td className="px-3 py-2 font-bold tabular-nums">{formatAmount(p.amount)}</td>
                        <td className="px-3 py-2">{p.notes || '-'}</td>
                        <td className="px-3 py-2">
                          {p.isDeleted ? 'ملغاة (محفوظة بالأرشيف)' : 'معتمدة'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      <CameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={async (dataUrl) => {
          try {
            if (editing) {
              setForm((p) => ({ ...p, photoData: dataUrl }));
            } else {
              await onUpdateStudent(student.id, { photoData: dataUrl });
            }
          } catch (error) {
            console.error('[Student Profile Camera Error]', error);
          }
        }}
      />
    </div>
  );
};
