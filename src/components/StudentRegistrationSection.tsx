import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Edit3,
  FolderPlus,
  Image as ImageIcon,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { ClassRoom, Student } from '../types/kindergarten';
import { compressImageFile, normalizeArabic, todayISO } from '../utils/finance';
import { CameraModal } from './CameraModal';
import { SectionHeader } from './SectionHeader';
import { StudentAvatar } from './StudentAvatar';

interface StudentRegistrationSectionProps {
  students: Student[];
  classes: ClassRoom[];
  onCreateStudent: (data: {
    fullName: string;
    birthDate?: string;
    motherName?: string;
    address?: string;
    registrationDate?: string;
    classId?: number | null;
    teacherName?: string;
    notes?: string;
    photoData?: string;
  }) => Promise<Student>;
  onUpdateStudent: (
    id: number,
    data: Partial<Omit<Student, 'id' | 'createdAt' | 'updatedAt'>> & { actionHint?: string },
  ) => Promise<void>;
  onDeleteStudent: (student: Student) => void;
  onOpenProfile: (student: Student) => void;
  onError?: (message: string) => void;
}

export const StudentRegistrationSection: React.FC<StudentRegistrationSectionProps> = ({
  students,
  classes,
  onCreateStudent,
  onUpdateStudent,
  onDeleteStudent,
  onOpenProfile,
  onError,
}) => {
  const [editingStudentId, setEditingStudentId] = useState<number | null>(null);
  const [fullName, setFullName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [motherName, setMotherName] = useState('');
  const [address, setAddress] = useState('');
  const [registrationDate, setRegistrationDate] = useState(todayISO());
  const [classId, setClassId] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [notes, setNotes] = useState('');
  const [photoData, setPhotoData] = useState('');

  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [directoryQuery, setDirectoryQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [assigningStudentId, setAssigningStudentId] = useState<number | null>(null);
  const [assignClassId, setAssignClassId] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const classMap = useMemo(() => {
    const map = new Map<number, ClassRoom>();
    for (const c of classes) map.set(c.id, c);
    return map;
  }, [classes]);

  const matchingExisting = useMemo(() => {
    if (editingStudentId !== null) return [];
    const q = normalizeArabic(fullName);
    if (q.length < 2) return [];
    return students.filter((s) => normalizeArabic(s.fullName).includes(q)).slice(0, 5);
  }, [fullName, students, editingStudentId]);

  const filteredDirectory = useMemo(() => {
    const q = normalizeArabic(directoryQuery);
    return students.filter((s) => {
      if (q && !normalizeArabic(s.fullName).includes(q)) return false;
      if (classFilter === 'unassigned') return s.classId === null;
      if (classFilter === 'incomplete') {
        return !s.birthDate || !s.motherName || !s.address || !s.classId || !s.photoData;
      }
      if (classFilter !== 'all') return String(s.classId) === classFilter;
      return true;
    });
  }, [students, directoryQuery, classFilter]);

  const resetForm = () => {
    setEditingStudentId(null);
    setFullName('');
    setBirthDate('');
    setMotherName('');
    setAddress('');
    setRegistrationDate(todayISO());
    setClassId('');
    setTeacherName('');
    setNotes('');
    setPhotoData('');
    setPhotoMenuOpen(false);
  };

  const loadStudentIntoForm = (s: Student) => {
    setEditingStudentId(s.id);
    setFullName(s.fullName);
    setBirthDate(s.birthDate);
    setMotherName(s.motherName);
    setAddress(s.address);
    setRegistrationDate(s.registrationDate || todayISO());
    setClassId(s.classId ? String(s.classId) : '');
    setTeacherName(s.teacherName);
    setNotes(s.notes);
    setPhotoData(s.photoData);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClassChange = (val: string) => {
    setClassId(val);
    const cls = classes.find((c) => String(c.id) === val);
    if (cls) {
      setTeacherName(cls.teacherName);
    } else if (!val) {
      setTeacherName('');
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setPhotoData(compressed);
      setPhotoMenuOpen(false);
    } catch (error) {
      console.error('[Student Photo Upload Error]', error);
      onError?.(error instanceof Error ? error.message : 'تعذر تحميل صورة الطالب.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      onError?.('يرجى إدخال اسم الطالب.');
      return;
    }
    setSaving(true);
    try {
      const parsedClassId = classId ? Number(classId) : null;
      if (editingStudentId !== null) {
        await onUpdateStudent(editingStudentId, {
          fullName: fullName.trim(),
          birthDate,
          motherName,
          address,
          registrationDate,
          classId: parsedClassId,
          teacherName,
          notes,
          photoData,
        });
      } else {
        await onCreateStudent({
          fullName: fullName.trim(),
          birthDate,
          motherName,
          address,
          registrationDate,
          classId: parsedClassId,
          teacherName,
          notes,
          photoData,
        });
      }
      resetForm();
    } catch (error) {
      console.error('[Student Form Submit Error]', error);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmQuickAssign = async (student: Student) => {
    try {
      const targetClassId = assignClassId ? Number(assignClassId) : null;
      const cls = classes.find((c) => c.id === targetClassId);
      await onUpdateStudent(student.id, {
        classId: targetClassId,
        teacherName: cls ? cls.teacherName : '',
      });
      setAssigningStudentId(null);
      setAssignClassId('');
    } catch (error) {
      console.error('[Quick Class Assign Error]', error);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={
          editingStudentId !== null
            ? 'تعديل واستكمال بيانات الطالب'
            : 'تسجيل طالب جديد وإدارة شؤون الطلاب'
        }
        subtitle="إضافة طلاب جدد، التقاط الصور بالكاميرا، استكمال البيانات الناقصة، وتوزيع الفصول دون تكرار السجلات."
        icon={<UserPlus className="h-7 w-7" />}
        gradientClass="from-[#154388] to-[#2563eb]"
        rightContent={
          editingStudentId !== null ? (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <X className="h-4 w-4" />
              العودة لتسجيل طالب جديد
            </button>
          ) : (
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2 text-center">
              <div className="text-[11px] font-bold text-slate-600">إجمالي المسجلين</div>
              <div className="text-lg font-extrabold text-[#154388] tabular-nums">
                {students.length} طالب
              </div>
            </div>
          )
        }
      />

      {/* Registration / Edit Form */}
      <section className="saas-card rounded-2xl p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-start">
            {/* Student Photo Area (Top-Right in RTL) */}
            <div className="relative shrink-0">
              <label className="mb-2 block text-xs font-bold text-slate-700">
                صورة الطالب
              </label>
              <button
                type="button"
                onClick={() => setPhotoMenuOpen((prev) => !prev)}
                className="group relative flex h-40 w-40 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-blue-300 bg-gradient-to-br from-blue-50/70 to-slate-50 text-slate-600 transition-all hover:border-[#154388] hover:shadow-md"
              >
                {photoData ? (
                  <>
                    <img
                      src={photoData}
                      alt="صورة الطالب"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute inset-x-0 bottom-0 bg-slate-900/75 py-1.5 text-center text-[11px] font-bold text-white backdrop-blur-sm">
                      تغيير الصورة
                    </span>
                  </>
                ) : (
                  <>
                    <div className="icon-3d flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-[#154388] to-[#2563eb] text-white transition-transform group-hover:scale-105">
                      <Camera className="h-6 w-6" />
                    </div>
                    <span className="mt-3 px-2 text-center text-xs font-bold text-[#154388]">
                      إضافة صورة الطالب
                    </span>
                    <span className="mt-0.5 text-[10px] text-slate-400">معرض أو كاميرا</span>
                  </>
                )}
              </button>

              {photoMenuOpen && (
                <div className="absolute right-0 z-20 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      fileInputRef.current?.click();
                      setPhotoMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-[#154388]"
                  >
                    <ImageIcon className="h-4 w-4 text-[#154388]" />
                    اختيار صورة من معرض الصور
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoMenuOpen(false);
                      setCameraOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-xs font-bold text-slate-700 hover:bg-emerald-50 hover:text-[#166534]"
                  >
                    <Camera className="h-4 w-4 text-[#166534]" />
                    فتح الكاميرا والتقاط صورة مباشرة
                  </button>
                  {photoData && (
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoData('');
                        setPhotoMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-xs font-bold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      حذف الصورة الحالية
                    </button>
                  )}
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </div>

            {/* 8 Registration Fields */}
            <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="sm:col-span-2 lg:col-span-2">
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  1. اسم الطالب <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="الاسم الرباعي للطالب..."
                  className="modern-input w-full px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  2. تاريخ الميلاد
                </label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="modern-input w-full px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  3. اسم الأم
                </label>
                <input
                  type="text"
                  value={motherName}
                  onChange={(e) => setMotherName(e.target.value)}
                  placeholder="اسم والدة الطالب"
                  className="modern-input w-full px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  4. السكن
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="الحي / العنوان"
                  className="modern-input w-full px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  5. تاريخ التسجيل
                </label>
                <input
                  type="date"
                  value={registrationDate}
                  onChange={(e) => setRegistrationDate(e.target.value)}
                  className="modern-input w-full px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  6. الفصل
                </label>
                <select
                  value={classId}
                  onChange={(e) => handleClassChange(e.target.value)}
                  className="modern-input w-full px-3.5 py-2.5 text-sm text-slate-900"
                >
                  <option value="">-- بدون فصل حالياً --</option>
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  7. اسم المدرسة المسؤولة عن الفصل
                </label>
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  placeholder="يتعبأ تلقائياً عند اختيار الفصل"
                  className="modern-input w-full px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  8. الملاحظات
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ملاحظات صحية أو إدارية..."
                  className="modern-input w-full px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Existing Student Match Panel */}
          {matchingExisting.length > 0 && (
            <div className="rounded-2xl border border-amber-300 bg-gradient-to-br from-amber-50 to-orange-50/40 p-5 space-y-3 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-extrabold text-amber-900">
                <AlertCircle className="h-5 w-5 text-amber-700 shrink-0" />
                يوجد طلاب مسجلون مسبقاً بأسماء مشابهة — يمكنك التعامل مع ملف الطالب مباشرة دون إنشاء سجل مكرر:
              </div>

              <div className="space-y-2.5">
                {matchingExisting.map((s) => {
                  const cls = s.classId ? classMap.get(s.classId) : undefined;
                  return (
                    <div
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3.5 shadow-sm"
                    >
                      <div className="flex items-center gap-3">
                        <StudentAvatar name={s.fullName} photoData={s.photoData} size="md" />
                        <div>
                          <div className="text-sm font-extrabold text-slate-900">{s.fullName}</div>
                          <div className="text-xs text-slate-600">
                            {cls ? `الفصل: ${cls.name}` : 'لم يتم تحديد فصله بعد'}
                            {s.motherName ? ` · الأم: ${s.motherName}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenProfile(s)}
                          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                        >
                          فتح ملف الطالب
                        </button>
                        <button
                          type="button"
                          onClick={() => loadStudentIntoForm(s)}
                          className="rounded-xl bg-gradient-to-l from-[#154388] to-[#2563eb] px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-95"
                        >
                          تعديل واستكمال بياناته
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAssigningStudentId(s.id);
                            setAssignClassId(s.classId ? String(s.classId) : '');
                          }}
                          className="rounded-xl bg-gradient-to-l from-[#166534] to-[#10b981] px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-95"
                        >
                          {s.classId ? 'تغيير الفصل' : 'إضافة وتحديد الفصل مباشرة'}
                        </button>
                      </div>

                      {assigningStudentId === s.id && (
                        <div className="mt-2 flex w-full flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                          <select
                            value={assignClassId}
                            onChange={(e) => setAssignClassId(e.target.value)}
                            className="modern-input px-3 py-1.5 text-xs"
                          >
                            <option value="">-- بدون فصل --</option>
                            {classes.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.teacherName})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleConfirmQuickAssign(s)}
                            className="rounded-xl bg-[#166534] px-3.5 py-1.5 text-xs font-bold text-white"
                          >
                            حفظ الفصل
                          </button>
                          <button
                            type="button"
                            onClick={() => setAssigningStudentId(null)}
                            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
                          >
                            إلغاء
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 active:scale-[0.98]"
            >
              تفريغ الحقول
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#154388] to-[#2563eb] px-7 py-2.5 text-sm font-bold text-white shadow-md transition-all hover:shadow-lg hover:opacity-95 active:scale-[0.98] disabled:opacity-50"
            >
              {editingStudentId !== null ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  {saving ? 'جاري التحديث...' : 'حفظ تعديلات الطالب'}
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  {saving ? 'جاري التسجيل...' : 'حفظ وتسجيل الطالب'}
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Registered Students Directory */}
      <section className="saas-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">
              سجل جميع الطلاب ({filteredDirectory.length})
            </h3>
            <p className="text-xs text-slate-500">
              ابحث بالاسم أو قم بالتصفية لاستعراض الملفات، استكمال البيانات الناقصة، أو تحديد الفصول.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[250px]">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={directoryQuery}
                onChange={(e) => setDirectoryQuery(e.target.value)}
                placeholder="بحث باسم الطالب..."
                className="modern-input w-full py-2.5 pr-10 pl-3 text-sm"
              />
            </div>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="modern-input px-3.5 py-2.5 text-sm text-slate-800"
            >
              <option value="all">جميع الطلاب</option>
              <option value="unassigned">غير موزعين على فصول</option>
              <option value="incomplete">بياناتهم غير مكتملة</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  فصل: {cls.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredDirectory.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
            لا يوجد طلاب مطابقون للبحث أو التصفية الحالية.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-right text-sm">
              <thead className="bg-gradient-to-l from-slate-100 to-slate-50 text-xs font-bold text-slate-700">
                <tr>
                  <th className="px-4 py-3.5">الطالب</th>
                  <th className="px-4 py-3.5">الفصل والمدرسة</th>
                  <th className="px-4 py-3.5">اسم الأم والسكن</th>
                  <th className="px-4 py-3.5">تاريخ التسجيل</th>
                  <th className="px-4 py-3.5">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredDirectory.map((s) => {
                  const cls = s.classId ? classMap.get(s.classId) : undefined;
                  const missingClass = !s.classId;
                  return (
                    <tr key={s.id} className="transition-colors hover:bg-blue-50/40">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <StudentAvatar name={s.fullName} photoData={s.photoData} size="md" />
                          <div>
                            <button
                              type="button"
                              onClick={() => onOpenProfile(s)}
                              className="font-extrabold text-slate-900 hover:text-[#154388] hover:underline"
                            >
                              {s.fullName}
                            </button>
                            <div className="text-xs text-slate-500">
                              {s.birthDate ? `الميلاد: ${s.birthDate}` : 'تاريخ الميلاد غير محدد'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {cls ? (
                          <div>
                            <div className="font-bold text-[#154388]">{cls.name}</div>
                            <div className="text-xs text-slate-500">{s.teacherName || cls.teacherName}</div>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <div className="text-xs font-bold text-amber-700">غير محدد الفصل</div>
                            {assigningStudentId === s.id ? (
                              <div className="flex items-center gap-1.5">
                                <select
                                  value={assignClassId}
                                  onChange={(e) => setAssignClassId(e.target.value)}
                                  className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                                >
                                  <option value="">اختر الفصل...</option>
                                  {classes.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.name}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => handleConfirmQuickAssign(s)}
                                  className="rounded-lg bg-[#166534] px-2.5 py-1 text-xs font-bold text-white"
                                >
                                  حفظ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAssigningStudentId(null)}
                                  className="text-xs text-slate-500"
                                >
                                  إلغاء
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setAssigningStudentId(s.id);
                                  setAssignClassId('');
                                }}
                                className="inline-flex items-center gap-1 text-xs font-bold text-[#154388] hover:underline"
                              >
                                <FolderPlus className="h-3.5 w-3.5" />
                                تحديد الفصل مباشرة
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <div>الأم: {s.motherName || 'غير مسجل'}</div>
                        <div>السكن: {s.address || 'غير مسجل'}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-600 tabular-nums">
                        {s.registrationDate || '-'}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenProfile(s)}
                            className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-1.5 text-xs font-bold text-[#154388] hover:bg-blue-100/70"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            الملف
                          </button>
                          <button
                            type="button"
                            onClick={() => loadStudentIntoForm(s)}
                            className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            {missingClass ? 'استكمال' : 'تعديل'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteStudent(s)}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            حذف
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <CameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(dataUrl) => setPhotoData(dataUrl)}
      />
    </div>
  );
};
