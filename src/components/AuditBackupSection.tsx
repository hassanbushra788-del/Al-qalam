import React, { useMemo, useRef, useState } from 'react';
import { Download, History, Search, Upload } from 'lucide-react';
import type { AuditLog } from '../types/kindergarten';
import { normalizeArabic } from '../utils/finance';
import { SectionHeader } from './SectionHeader';

interface AuditBackupSectionProps {
  auditLogs: AuditLog[];
  onDownloadBackup: () => Promise<void>;
  onRequestRestore: (payload: unknown) => void;
  onError: (message: string) => void;
}

const ACTION_LABELS: Record<string, string> = {
  create: 'إضافة',
  update: 'تعديل',
  delete: 'حذف / إلغاء',
  unassign: 'إزالة من فصل',
  restore: 'استعادة نسخة',
};

const ENTITY_LABELS: Record<string, string> = {
  student: 'طالب',
  class: 'فصل',
  fee: 'رسوم',
  payment: 'دفعة مالية',
  transport: 'ترحيل',
  expense: 'منصرف',
  backup: 'نسخة احتياطية',
};

export const AuditBackupSection: React.FC<AuditBackupSectionProps> = ({
  auditLogs,
  onDownloadBackup,
  onRequestRestore,
  onError,
}) => {
  const [query, setQuery] = useState('');
  const [downloading, setDownloading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = normalizeArabic(query);
    if (!q) return auditLogs;
    return auditLogs.filter((l) => normalizeArabic(l.summary).includes(q));
  }, [auditLogs, query]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await onDownloadBackup();
    } finally {
      setDownloading(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      onRequestRestore(parsed);
    } catch {
      onError('تعذر قراءة ملف النسخة الاحتياطية. تأكد من اختيار ملف JSON صالح.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="سجل العمليات والنسخ الاحتياطي"
        subtitle="مراجعة كافة التعديلات والإلغاءات وحفظ أو استعادة نسخة احتياطية كاملة لقاعدة البيانات."
        icon={<History className="h-7 w-7" />}
        gradientClass="from-[#b45309] to-[#f59e0b]"
        rightContent={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownload}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#154388] to-[#2563eb] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 active:scale-[0.98] disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {downloading ? 'جاري التجهيز...' : 'تنزيل نسخة احتياطية'}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50 active:scale-[0.98]"
            >
              <Upload className="h-4 w-4 text-[#b45309]" />
              استعادة نسخة احتياطية
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileSelected}
              className="hidden"
            />
          </div>
        }
      />

      {/* Audit Logs */}
      <section className="saas-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h3 className="text-lg font-extrabold text-slate-900">
            سجل التعديلات والإلغاءات ({filtered.length})
          </h3>

          <div className="relative min-w-[260px]">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث في سجل العمليات..."
              className="modern-input w-full py-2.5 pr-10 pl-3 text-sm"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
            لا توجد عمليات مسجلة في السجل حتى الآن.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-right text-xs">
              <thead className="bg-gradient-to-l from-slate-100 to-slate-50 font-bold text-slate-700">
                <tr>
                  <th className="px-4 py-3.5">التاريخ والوقت</th>
                  <th className="px-4 py-3.5">القسم</th>
                  <th className="px-4 py-3.5">نوع العملية</th>
                  <th className="px-4 py-3.5">التفاصيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-slate-500 tabular-nums whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('ar-EG')}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-700">
                      {ENTITY_LABELS[log.entityType] ?? log.entityType}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-extrabold ${
                          log.action === 'delete'
                            ? 'text-rose-700'
                            : log.action === 'create'
                              ? 'text-emerald-700'
                              : 'text-[#154388]'
                        }`}
                      >
                        {ACTION_LABELS[log.action] ?? log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-800">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
