import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { ClassRoom, Student } from '../types/kindergarten';
import { normalizeArabic } from '../utils/finance';
import { StudentAvatar } from './StudentAvatar';

interface StudentSearchPickerProps {
  students: Student[];
  classes: ClassRoom[];
  selectedStudentId: number | null;
  onSelect: (student: Student) => void;
  onClear?: () => void;
  placeholder?: string;
  label?: string;
}

export const StudentSearchPicker: React.FC<StudentSearchPickerProps> = ({
  students,
  classes,
  selectedStudentId,
  onSelect,
  onClear,
  placeholder = 'ابحث باسم الطالب...',
  label = 'البحث عن طالب',
}) => {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  const classMap = useMemo(() => {
    const map = new Map<number, ClassRoom>();
    for (const c of classes) map.set(c.id, c);
    return map;
  }, [classes]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? null,
    [students, selectedStudentId],
  );

  const results = useMemo(() => {
    const q = normalizeArabic(query);
    if (!q) return students.slice(0, 12);
    return students
      .filter((s) => normalizeArabic(s.fullName).includes(q))
      .slice(0, 20);
  }, [students, query]);

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
          {label}
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onFocus={() => setFocused(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setFocused(true);
            }}
            placeholder={placeholder}
            className="modern-input w-full py-2.5 pr-10 pl-10 text-sm text-slate-900 placeholder:text-slate-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label="مسح البحث"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {(focused || query.trim().length > 0 || !selectedStudent) && (
        <div className="max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-sm divide-y divide-slate-100">
          {results.length === 0 ? (
            <div className="p-4 text-center text-sm text-slate-500">
              لا توجد نتائج مطابقة للبحث.
            </div>
          ) : (
            results.map((student) => {
              const cls = student.classId ? classMap.get(student.classId) : undefined;
              const isSelected = student.id === selectedStudentId;
              return (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => {
                    onSelect(student);
                    setFocused(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-right transition-colors ${
                    isSelected
                      ? 'bg-blue-50/70 text-[#154388]'
                      : 'hover:bg-slate-50 text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <StudentAvatar name={student.fullName} photoData={student.photoData} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{student.fullName}</div>
                      <div className="text-xs text-slate-500">
                        {cls ? `الفصل: ${cls.name}` : 'غير موزع على فصل'}
                        {student.teacherName ? ` · المعلمة: ${student.teacherName}` : ''}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-extrabold text-[#154388]">
                    {isSelected ? 'مختار' : 'اختيار'}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}

      {selectedStudent && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-gradient-to-l from-blue-50/80 via-white to-indigo-50/40 p-4 shadow-xs">
          <div className="flex items-center gap-3.5">
            <StudentAvatar
              name={selectedStudent.fullName}
              photoData={selectedStudent.photoData}
              size="lg"
            />
            <div>
              <div className="text-base font-extrabold text-slate-900">
                {selectedStudent.fullName}
              </div>
              <div className="mt-0.5 text-sm text-slate-600">
                الفصل:{' '}
                <span className="font-bold text-[#154388]">
                  {selectedStudent.classId
                    ? classMap.get(selectedStudent.classId)?.name ?? 'غير محدد'
                    : 'غير محدد'}
                </span>
                {selectedStudent.teacherName && (
                  <> · المدرسة المسؤولة: {selectedStudent.teacherName}</>
                )}
              </div>
            </div>
          </div>

          {onClear && (
            <button
              type="button"
              onClick={onClear}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50"
            >
              تغيير الطالب
            </button>
          )}
        </div>
      )}
    </div>
  );
};
