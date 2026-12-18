import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Edit3,
  FolderKanban,
  FolderMinus,
  FolderPlus,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { ClassRoom, Student } from '../types/kindergarten';
import { SectionHeader } from './SectionHeader';
import { StudentAvatar } from './StudentAvatar';

interface ClassesSectionProps {
  classes: ClassRoom[];
  students: Student[];
  onCreateClass: (data: { name: string; teacherName: string }) => Promise<void>;
  onUpdateClass: (id: number, data: { name: string; teacherName: string }) => Promise<void>;
  onDeleteClass: (cls: ClassRoom, studentCount: number) => void;
  onUpdateStudent: (
    id: number,
    data: Partial<Omit<Student, 'id' | 'createdAt' | 'updatedAt'>> & { actionHint?: string },
  ) => Promise<void>;
  onOpenStudent: (student: Student) => void;
}

const CLASS_GRADIENTS = [
  'from-amber-50/90 via-white to-yellow-50/40',
  'from-blue-50/90 via-white to-indigo-50/40',
  'from-emerald-50/90 via-white to-teal-50/40',
  'from-orange-50/90 via-white to-amber-50/40',
];

export const ClassesSection: React.FC<ClassesSectionProps> = ({
  classes,
  students,
  onCreateClass,
  onUpdateClass,
  onDeleteClass,
  onUpdateStudent,
  onOpenStudent,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [name, setName] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [saving, setSaving] = useState(false);

  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [transferStudentId, setTransferStudentId] = useState<number | null>(null);
  const [targetClassId, setTargetClassId] = useState<string>('');
  const [addStudentId, setAddStudentId] = useState<string>('');

  const studentsByClass = useMemo(() => {
    const map = new Map<number, Student[]>();
    for (const c of classes) map.set(c.id, []);
    for (const s of students) {
      if (s.classId && map.has(s.classId)) {
        map.get(s.classId)!.push(s);
      }
    }
    return map;
  }, [classes, students]);

  const unassignedStudents = useMemo(
    () => students.filter((s) => s.classId === null),
    [students],
  );

  const selectedClass = classes.find((c) => c.id === selectedClassId) ?? null;
  const selectedClassStudents = selectedClass
    ? studentsByClass.get(selectedClass.id) ?? []
    : [];

  const openCreateForm = () => {
    setEditingClass(null);
    setName('');
    setTeacherName('');
    setFormOpen(true);
  };

  const openEditForm = (cls: ClassRoom) => {
    setEditingClass(cls);
    setName(cls.name);
    setTeacherName(cls.teacherName);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !teacherName.trim()) return;
    setSaving(true);
    try {
      if (editingClass) {
        await onUpdateClass(editingClass.id, { name, teacherName });
      } else {
        await onCreateClass({ name, teacherName });
      }
      setFormOpen(false);
      setEditingClass(null);
      setName('');
      setTeacherName('');
    } finally {
      setSaving(false);
    }
  };

  const handleTransferStudent = async (student: Student) => {
    if (!targetClassId) return;
    const newId = Number(targetClassId);
    const targetCls = classes.find((c) => c.id === newId);
    await onUpdateStudent(student.id, {
      classId: newId,
      teacherName: targetCls ? targetCls.teacherName : '',
    });
    setTransferStudentId(null);
    setTargetClassId('');
  };

  const handleAddExistingStudentToClass = async () => {
    if (!selectedClass || !addStudentId) return;
    await onUpdateStudent(Number(addStudentId), {
      classId: selectedClass.id,
      teacherName: selectedClass.teacherName,
    });
    setAddStudentId('');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="إدارة الفصول والمدرسات"
        subtitle={`إجمالي الفصول: ${classes.length} · الطلاب الموزعون: ${students.filter((s) => s.classId !== null).length} · غير موزعين: ${unassignedStudents.length}`}
        icon={<FolderKanban className="h-7 w-7" />}
        gradientClass="from-[#b45309] to-[#f59e0b]"
        rightContent={
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#b45309] to-[#d97706] px-5 py-2.5 text-sm font-bold text-white shadow-md transition-all hover:shadow-lg hover:opacity-95 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            إضافة فصل جديد
          </button>
        }
      />

      {/* Add / Edit Class Form */}
      {formOpen && (
        <motion.form
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleSubmit}
          className="saas-card rounded-2xl border-amber-300 p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900">
              {editingClass ? `تعديل الفصل: ${editingClass.name}` : 'إضافة فصل جديد'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                1. اسم الفصل <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: البراعم، التمهيدي أ، النخيل..."
                className="modern-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                2. اسم المدرسة المسؤولة عنه <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                placeholder="اسم المعلمة المسؤولة عن الفصل"
                className="modern-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#166534] to-[#10b981] px-6 py-2 text-sm font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {saving ? 'جاري الحفظ...' : editingClass ? 'حفظ التعديلات' : 'حفظ الفصل'}
            </button>
          </div>
        </motion.form>
      )}

      {/* Class Cards Grid */}
      {classes.length === 0 ? (
        <div className="saas-card rounded-2xl p-12 text-center">
          <p className="text-sm font-medium text-slate-500">
            لا توجد فصول مضافة حتى الآن. اضغط على زر "إضافة فصل جديد" للبدء.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((cls, idx) => {
            const classStudents = studentsByClass.get(cls.id) ?? [];
            const isSelected = selectedClassId === cls.id;
            const bgGrad = CLASS_GRADIENTS[idx % CLASS_GRADIENTS.length];
            return (
              <motion.div
                key={cls.id}
                whileHover={{ y: -3 }}
                className={`rounded-2xl border bg-gradient-to-br ${bgGrad} p-5 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.12)] transition-all ${
                  isSelected
                    ? 'border-[#154388] ring-2 ring-[#154388]/20'
                    : 'border-slate-200/90 hover:shadow-lg'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedClassId(isSelected ? null : cls.id)}
                  className="w-full text-right"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-extrabold text-slate-900">{cls.name}</h3>
                      <p className="mt-1 text-sm text-slate-600">
                        المدرسة: <span className="font-bold text-slate-800">{cls.teacherName}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-slate-800 shadow-xs">
                      <Users className="h-4 w-4 text-[#154388]" />
                      <span className="text-sm font-extrabold tabular-nums">
                        {classStudents.length}
                      </span>
                      <span className="text-xs font-semibold">طالب</span>
                    </div>
                  </div>
                </button>

                <div className="mt-5 flex items-center justify-between border-t border-slate-200/70 pt-3">
                  <button
                    type="button"
                    onClick={() => setSelectedClassId(isSelected ? null : cls.id)}
                    className="text-xs font-extrabold text-[#154388] hover:underline"
                  >
                    {isSelected ? 'إخفاء قائمة الطلاب' : 'عرض جميع طلاب الفصل'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditForm(cls)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteClass(cls, classStudents.length)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      حذف
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Selected Class Student List */}
      {selectedClass && (
        <section className="saas-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                طلاب فصل: {selectedClass.name} ({selectedClassStudents.length})
              </h3>
              <p className="text-xs text-slate-500">
                المدرسة المسؤولة: {selectedClass.teacherName}
              </p>
            </div>

            {unassignedStudents.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={addStudentId}
                  onChange={(e) => setAddStudentId(e.target.value)}
                  className="modern-input px-3 py-2 text-xs text-slate-800"
                >
                  <option value="">إضافة طالب غير موزع لهذا الفصل...</option>
                  {unassignedStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!addStudentId}
                  onClick={handleAddExistingStudentToClass}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#166534] to-[#10b981] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  إضافة للفصل
                </button>
              </div>
            )}
          </div>

          {selectedClassStudents.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
              لا يوجد طلاب مسجلون في هذا الفصل حالياً.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
              {selectedClassStudents.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 transition-colors hover:bg-blue-50/30"
                >
                  <div className="flex items-center gap-3">
                    <StudentAvatar name={s.fullName} photoData={s.photoData} size="md" />
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenStudent(s)}
                        className="text-sm font-extrabold text-slate-900 hover:text-[#154388] hover:underline"
                      >
                        {s.fullName}
                      </button>
                      <div className="text-xs text-slate-500">
                        {s.motherName ? `الأم: ${s.motherName}` : 'بيانات الأم غير مسجلة'}
                        {s.address ? ` · السكن: ${s.address}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {transferStudentId === s.id ? (
                      <div className="flex items-center gap-1.5">
                        <select
                          value={targetClassId}
                          onChange={(e) => setTargetClassId(e.target.value)}
                          className="modern-input px-2.5 py-1.5 text-xs"
                        >
                          <option value="">اختر الفصل الجديد...</option>
                          {classes
                            .filter((c) => c.id !== selectedClass.id)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.teacherName})
                              </option>
                            ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleTransferStudent(s)}
                          className="rounded-xl bg-[#154388] px-3 py-1.5 text-xs font-bold text-white"
                        >
                          نقل
                        </button>
                        <button
                          type="button"
                          onClick={() => setTransferStudentId(null)}
                          className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setTransferStudentId(s.id);
                          setTargetClassId('');
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                        نقل لفصل آخر
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateStudent(s.id, {
                          classId: null,
                          teacherName: '',
                          actionHint: 'unassign',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                    >
                      <FolderMinus className="h-3.5 w-3.5" />
                      إزالة من الفصل
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenStudent(s)}
                      className="rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#154388] hover:bg-blue-100"
                    >
                      فتح الملف
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
