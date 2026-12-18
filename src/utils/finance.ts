import type {
  BootstrapData,
  FeeAccount,
  FeePayment,
  FeeSlotSummary,
  FeeType,
  PaymentStatus,
  Student,
} from '../types/kindergarten';

export const LOGO_URL = '/assets/aistudio/41ab2932-c1ac-4c19-914b-ce767c531e0d_9aeca5ef.jpeg';

export const FEE_TYPE_LABELS: Record<FeeType, string> = {
  registration: 'رسوم التسجيل',
  uniform: 'رسوم اللبس',
  books: 'رسوم الكتب',
  tuition: 'رسوم الدراسة',
  transport: 'رسوم الترحيل',
};

export const TUITION_LABELS = ['القسط الأول', 'القسط الثاني', 'القسط الثالث'];

export const TRANSPORT_MONTH_LABELS = [
  'الشهر الأول',
  'الشهر الثاني',
  'الشهر الثالث',
  'الشهر الرابع',
  'الشهر الخامس',
  'الشهر السادس',
  'الشهر السابع',
];

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function formatAmount(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
  }).format(Math.round(num * 100) / 100);
}

export function normalizeArabic(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ');
}

export function computeSlotStatus(required: number, paid: number): PaymentStatus {
  if (required <= 0 && paid <= 0) return 'none';
  if (paid >= required && required > 0) return 'paid';
  if (paid > 0 && paid < required) return 'partial';
  if (paid > 0 && required === 0) return 'paid';
  return 'unpaid';
}

export function getFeeSlotSummary(
  studentId: number,
  feeType: FeeType,
  installmentNo: number,
  feeAccounts: FeeAccount[],
  feePayments: FeePayment[],
  student?: Student,
): FeeSlotSummary {
  const account = feeAccounts.find(
    (a) =>
      a.studentId === studentId &&
      a.feeType === feeType &&
      a.installmentNo === installmentNo,
  );

  let required = account?.requiredAmount ?? 0;
  if (
    feeType === 'transport' &&
    installmentNo >= 1 &&
    installmentNo <= 7 &&
    !account &&
    student?.transportEnrolled &&
    student.transportTotalFee > 0
  ) {
    const base = Math.floor((student.transportTotalFee / 7) * 100) / 100;
    const rem = Math.round((student.transportTotalFee - base * 7) * 100) / 100;
    required = installmentNo === 7 ? Math.round((base + rem) * 100) / 100 : base;
  }

  const slotPayments = feePayments.filter(
    (p) =>
      !p.isDeleted &&
      p.studentId === studentId &&
      p.feeType === feeType &&
      p.installmentNo === installmentNo,
  );

  const paid = Math.round(slotPayments.reduce((sum, p) => sum + p.amount, 0) * 100) / 100;
  const remaining = Math.max(0, Math.round((required - paid) * 100) / 100);

  let label = FEE_TYPE_LABELS[feeType];
  if (feeType === 'tuition' && installmentNo >= 1 && installmentNo <= 3) {
    label = `الدراسة - ${TUITION_LABELS[installmentNo - 1]}`;
  } else if (feeType === 'transport' && installmentNo >= 1 && installmentNo <= 7) {
    label = `الترحيل - ${TRANSPORT_MONTH_LABELS[installmentNo - 1]}`;
  }

  return {
    feeType,
    installmentNo,
    label,
    required,
    paid,
    remaining,
    status: computeSlotStatus(required, paid),
    payments: slotPayments,
  };
}

export function getStudentTotalSummary(
  student: Student,
  feeAccounts: FeeAccount[],
  feePayments: FeePayment[],
) {
  const registration = getFeeSlotSummary(student.id, 'registration', 0, feeAccounts, feePayments, student);
  const uniform = getFeeSlotSummary(student.id, 'uniform', 0, feeAccounts, feePayments, student);
  const books = getFeeSlotSummary(student.id, 'books', 0, feeAccounts, feePayments, student);
  const tuition = [1, 2, 3].map((i) =>
    getFeeSlotSummary(student.id, 'tuition', i, feeAccounts, feePayments, student),
  );
  const transport = [1, 2, 3, 4, 5, 6, 7].map((m) =>
    getFeeSlotSummary(student.id, 'transport', m, feeAccounts, feePayments, student),
  );

  const allSlots = [registration, uniform, books, ...tuition, ...transport];
  const totalRequired = Math.round(allSlots.reduce((s, x) => s + x.required, 0) * 100) / 100;
  const totalPaid = Math.round(allSlots.reduce((s, x) => s + x.paid, 0) * 100) / 100;
  const totalRemaining = Math.round(allSlots.reduce((s, x) => s + x.remaining, 0) * 100) / 100;

  return {
    registration,
    uniform,
    books,
    tuition,
    transport,
    allSlots,
    totalRequired,
    totalPaid,
    totalRemaining,
  };
}

export function getDashboardMetrics(data: BootstrapData) {
  const byType: Record<
    FeeType,
    { required: number; paid: number; remaining: number }
  > = {
    registration: { required: 0, paid: 0, remaining: 0 },
    uniform: { required: 0, paid: 0, remaining: 0 },
    books: { required: 0, paid: 0, remaining: 0 },
    tuition: { required: 0, paid: 0, remaining: 0 },
    transport: { required: 0, paid: 0, remaining: 0 },
  };

  for (const student of data.students) {
    const summary = getStudentTotalSummary(student, data.feeAccounts, data.feePayments);
    byType.registration.required += summary.registration.required;
    byType.registration.paid += summary.registration.paid;
    byType.registration.remaining += summary.registration.remaining;

    byType.uniform.required += summary.uniform.required;
    byType.uniform.paid += summary.uniform.paid;
    byType.uniform.remaining += summary.uniform.remaining;

    byType.books.required += summary.books.required;
    byType.books.paid += summary.books.paid;
    byType.books.remaining += summary.books.remaining;

    for (const t of summary.tuition) {
      byType.tuition.required += t.required;
      byType.tuition.paid += t.paid;
      byType.tuition.remaining += t.remaining;
    }

    for (const tr of summary.transport) {
      byType.transport.required += tr.required;
      byType.transport.paid += tr.paid;
      byType.transport.remaining += tr.remaining;
    }
  }

  const totalRequired = Object.values(byType).reduce((s, v) => s + v.required, 0);
  const totalCollected = Object.values(byType).reduce((s, v) => s + v.paid, 0);
  const totalRemaining = Object.values(byType).reduce((s, v) => s + v.remaining, 0);
  const totalExpenses = data.expenses.reduce((s, e) => s + e.amount, 0);
  const netBalance = totalCollected - totalExpenses;

  return {
    totalStudents: data.students.length,
    totalClasses: data.classes.length,
    byType,
    totalRequired: Math.round(totalRequired * 100) / 100,
    totalCollected: Math.round(totalCollected * 100) / 100,
    totalRemaining: Math.round(totalRemaining * 100) / 100,
    totalExpenses: Math.round(totalExpenses * 100) / 100,
    netBalance: Math.round(netBalance * 100) / 100,
  };
}

export function compressImageFile(file: File, maxSize = 420): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('لم يتم اختيار أي ملف صورة.'));
      return;
    }
    const isImageMime = file.type ? file.type.startsWith('image/') : true;
    if (!isImageMime) {
      reject(new Error('الملف المختار ليس صورة صالحة. يرجى اختيار صورة JPG أو PNG أو WebP.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة من الجهاز.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () =>
        reject(new Error('صيغة الصورة غير مدعومة في المتصفح. يرجى اختيار صورة بصيغة JPG أو PNG.'));
      img.onload = () => {
        try {
          const naturalW = img.naturalWidth || img.width || maxSize;
          const naturalH = img.naturalHeight || img.height || maxSize;
          const scale = Math.min(1, maxSize / Math.max(naturalW, naturalH));
          const width = Math.max(1, Math.round(naturalW * scale));
          const height = Math.max(1, Math.round(naturalH * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('تعذر معالجة الصورة في المتصفح.'));
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          let quality = 0.82;
          let output = canvas.toDataURL('image/jpeg', quality);
          while (output.length > 450_000 && quality > 0.45) {
            quality -= 0.1;
            output = canvas.toDataURL('image/jpeg', quality);
          }
          resolve(output);
        } catch (err) {
          reject(
            new Error(
              err instanceof Error
                ? `تعذر ضغط الصورة: ${err.message}`
                : 'حدث خطأ أثناء تجهيز صورة الطالب.',
            ),
          );
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
