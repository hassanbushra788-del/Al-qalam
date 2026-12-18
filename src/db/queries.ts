import { and, desc, eq, sql } from 'drizzle-orm';
import { db, isDatabaseConfigured } from './index';
import {
  auditLogs,
  classes,
  expenses,
  feeAccounts,
  feePayments,
  students,
} from './schema';

export class AppError extends Error {
  statusCode: number;
  code: string;
  details?: string;

  constructor(statusCode: number, message: string, code = 'APP_ERROR', details?: string) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

type PgLikeError = {
  code?: string;
  message?: string;
  detail?: string;
  constraint?: string;
  column?: string;
  table?: string;
  errno?: number;
  syscall?: string;
  cause?: unknown;
};

function extractPgError(error: unknown): PgLikeError {
  if (!error || typeof error !== 'object') {
    return { message: String(error ?? 'Unknown error') };
  }
  const err = error as PgLikeError;
  if (err.cause && typeof err.cause === 'object') {
    const causeErr = err.cause as PgLikeError;
    if (causeErr.code || causeErr.detail || causeErr.constraint || causeErr.column) {
      return {
        ...causeErr,
        message: causeErr.message || err.message,
      };
    }
  }
  return err;
}

const cleanText = (val: unknown): string => {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  return String(val).trim();
};

const cleanPhoto = (val: unknown): string => {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  return '';
};

const sanitizeDbError = (context: string, error: unknown): never => {
  if (error instanceof AppError) {
    throw error;
  }

  if (!isDatabaseConfigured()) {
    throw new AppError(
      500,
      'لم يتم ضبط متغيرات الاتصال بقاعدة البيانات (DATABASE_URL أو SQL_HOST) في إعدادات الخادم.',
      'DB_NOT_CONFIGURED',
    );
  }

  const pgErr = extractPgError(error);
  const code = pgErr.code || '';
  const detail = pgErr.detail || '';
  const constraint = pgErr.constraint || '';
  const column = pgErr.column || '';
  const table = pgErr.table || '';
  const rawMessage = pgErr.message || (error instanceof Error ? error.message : String(error));

  console.error(`[DB Error] ${context}:`, {
    code,
    table,
    column,
    constraint,
    detail,
    message: rawMessage,
  });

  let userMessage = `خطأ في قاعدة البيانات أثناء (${context}): ${rawMessage}`;
  let statusCode = 500;

  if (code === 'ENOENT' || code === 'ECONNREFUSED' || code === 'ETIMEDOUT' || code === '57P01') {
    userMessage = `تعذر الاتصال بقاعدة البيانات (${code}): ${rawMessage}`;
  } else if (code === '42501') {
    userMessage = `صلاحيات قاعدة البيانات غير كافية لتنفيذ العملية (${code}): ${rawMessage}`;
  } else if (code === '23503') {
    statusCode = 400;
    userMessage = `مرجع غير صالح في قاعدة البيانات (${constraint || table || code}): ${detail || rawMessage}`;
  } else if (code === '23502') {
    statusCode = 400;
    userMessage = `يوجد حقل مطلوب فارغ في قاعدة البيانات (${column || code}): ${rawMessage}`;
  } else if (code === '23505') {
    statusCode = 409;
    userMessage = `قيمة مكررة تخالف قيد التفرد (${constraint || code}): ${detail || rawMessage}`;
  } else if (code === '22P02') {
    statusCode = 400;
    userMessage = `صيغة أحد الحقول غير متوافقة مع نوع العمود (${code}): ${rawMessage}`;
  } else if (code === '42P01' || code === '42703') {
    userMessage = `عدم تطابق في بنية جدول أو عمود قاعدة البيانات (${code}): ${rawMessage}`;
  }

  throw new AppError(
    statusCode,
    userMessage,
    code || 'DB_ERROR',
    [table && `table=${table}`, column && `column=${column}`, constraint && `constraint=${constraint}`, detail]
      .filter(Boolean)
      .join(' | ') || rawMessage,
  );
};

export async function logAudit(params: {
  entityType: string;
  entityId?: number | null;
  action: string;
  summary: string;
  details?: unknown;
}) {
  try {
    await db.insert(auditLogs).values({
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      action: params.action,
      summary: params.summary,
      details: params.details ? JSON.stringify(params.details) : '',
    });
  } catch (error) {
    console.error('[Audit Log Warning]:', error);
  }
}

export async function getBootstrapData() {
  try {
    const [
      allClasses,
      allStudents,
      allFeeAccounts,
      allFeePayments,
      allExpenses,
      recentAuditLogs,
    ] = await Promise.all([
      db.select().from(classes).orderBy(classes.id),
      db.select().from(students).orderBy(desc(students.id)),
      db.select().from(feeAccounts).orderBy(feeAccounts.id),
      db.select().from(feePayments).orderBy(desc(feePayments.id)),
      db.select().from(expenses).orderBy(desc(expenses.expenseDate), desc(expenses.id)),
      db.select().from(auditLogs).orderBy(desc(auditLogs.id)).limit(250),
    ]);

    return {
      classes: allClasses,
      students: allStudents,
      feeAccounts: allFeeAccounts,
      feePayments: allFeePayments,
      expenses: allExpenses,
      auditLogs: recentAuditLogs,
    };
  } catch (error) {
    return sanitizeDbError('getBootstrapData', error);
  }
}

export async function createClass(input: { name: string; teacherName: string }) {
  try {
    const cleanName = cleanText(input.name);
    const cleanTeacher = cleanText(input.teacherName);
    if (!cleanName) {
      throw new AppError(400, 'يرجى إدخال اسم الفصل.', 'VALIDATION_ERROR');
    }
    if (!cleanTeacher) {
      throw new AppError(400, 'يرجى إدخال اسم المدرسة المسؤولة عن الفصل.', 'VALIDATION_ERROR');
    }

    const [created] = await db
      .insert(classes)
      .values({
        name: cleanName,
        teacherName: cleanTeacher,
      })
      .returning();

    await logAudit({
      entityType: 'class',
      entityId: created.id,
      action: 'create',
      summary: `إضافة فصل جديد: ${created.name} (المدرسة: ${created.teacherName})`,
      details: created,
    });

    return created;
  } catch (error) {
    return sanitizeDbError('createClass', error);
  }
}

export async function updateClass(
  id: number,
  input: { name: string; teacherName: string },
) {
  try {
    const [existing] = await db.select().from(classes).where(eq(classes.id, id));
    if (!existing) {
      return null;
    }

    const cleanName = cleanText(input.name);
    const cleanTeacher = cleanText(input.teacherName);
    if (!cleanName) {
      throw new AppError(400, 'يرجى إدخال اسم الفصل.', 'VALIDATION_ERROR');
    }
    if (!cleanTeacher) {
      throw new AppError(400, 'يرجى إدخال اسم المدرسة المسؤولة.', 'VALIDATION_ERROR');
    }

    const [updated] = await db
      .update(classes)
      .set({
        name: cleanName,
        teacherName: cleanTeacher,
        updatedAt: new Date(),
      })
      .where(eq(classes.id, id))
      .returning();

    // Sync teacherName for students assigned to this class if they matched the previous teacher or had no custom override
    await db
      .update(students)
      .set({
        teacherName: updated.teacherName,
        updatedAt: new Date(),
      })
      .where(eq(students.classId, id));

    await logAudit({
      entityType: 'class',
      entityId: id,
      action: 'update',
      summary: `تعديل بيانات الفصل: ${existing.name} ← ${updated.name} (المدرسة: ${updated.teacherName})`,
      details: { before: existing, after: updated },
    });

    return updated;
  } catch (error) {
    return sanitizeDbError('updateClass', error);
  }
}

export async function deleteClass(id: number): Promise<{
  deleted: boolean;
  reason?: string;
}> {
  try {
    const [existing] = await db.select().from(classes).where(eq(classes.id, id));
    if (!existing) {
      return { deleted: false, reason: 'الفصل غير موجود.' };
    }

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(students)
      .where(eq(students.classId, id));

    if (count > 0) {
      return {
        deleted: false,
        reason: `لا يمكن حذف فصل "${existing.name}" لوجود ${count} طالب مسجل فيه. يرجى نقل الطلاب إلى فصل آخر أو إخراجهم من الفصل أولاً.`,
      };
    }

    await db.delete(classes).where(eq(classes.id, id));
    await logAudit({
      entityType: 'class',
      entityId: id,
      action: 'delete',
      summary: `حذف الفصل: ${existing.name}`,
      details: existing,
    });

    return { deleted: true };
  } catch (error) {
    return sanitizeDbError('deleteClass', error);
  }
}

export async function listStudents() {
  try {
    return await db.select().from(students).orderBy(desc(students.id));
  } catch (error) {
    return sanitizeDbError('listStudents', error);
  }
}

export async function getStudentById(id: number) {
  try {
    const [student] = await db.select().from(students).where(eq(students.id, id));
    return student ?? null;
  } catch (error) {
    return sanitizeDbError('getStudentById', error);
  }
}

export async function createStudent(input: {
  fullName: string;
  birthDate?: string | null;
  motherName?: string | null;
  address?: string | null;
  registrationDate?: string | null;
  classId?: number | null;
  teacherName?: string | null;
  notes?: string | null;
  photoData?: string | null;
}) {
  try {
    const fullName = cleanText(input.fullName);
    if (!fullName) {
      throw new AppError(400, 'يرجى إدخال اسم الطالب.', 'VALIDATION_ERROR');
    }

    let resolvedClassId: number | null = null;
    let resolvedTeacher = cleanText(input.teacherName);

    if (input.classId !== null && input.classId !== undefined) {
      if (!Number.isInteger(input.classId) || input.classId <= 0) {
        throw new AppError(400, 'معرف الفصل المحدد غير صالح.', 'VALIDATION_ERROR');
      }
      const [cls] = await db.select().from(classes).where(eq(classes.id, input.classId));
      if (!cls) {
        throw new AppError(
          400,
          'الفصل المحدد غير موجود في قاعدة البيانات. يرجى تحديث الصفحة أو اختيار فصل صالح.',
          'CLASS_NOT_FOUND',
        );
      }
      resolvedClassId = cls.id;
      if (!resolvedTeacher) {
        resolvedTeacher = cls.teacherName;
      }
    }

    const [created] = await db
      .insert(students)
      .values({
        fullName,
        birthDate: cleanText(input.birthDate),
        motherName: cleanText(input.motherName),
        address: cleanText(input.address),
        registrationDate: cleanText(input.registrationDate),
        classId: resolvedClassId,
        teacherName: resolvedTeacher,
        notes: cleanText(input.notes),
        photoData: cleanPhoto(input.photoData),
      })
      .returning();

    await logAudit({
      entityType: 'student',
      entityId: created.id,
      action: 'create',
      summary: `تسجيل طالب جديد: ${created.fullName}`,
      details: { ...created, photoData: created.photoData ? '[صورة مرفقة]' : '' },
    });

    return created;
  } catch (error) {
    return sanitizeDbError('createStudent', error);
  }
}

export async function updateStudent(
  id: number,
  input: {
    fullName?: string | null;
    birthDate?: string | null;
    motherName?: string | null;
    address?: string | null;
    registrationDate?: string | null;
    classId?: number | null;
    teacherName?: string | null;
    notes?: string | null;
    photoData?: string | null;
    transportEnrolled?: boolean;
    transportTotalFee?: number;
    actionHint?: string;
  },
) {
  try {
    const [existing] = await db.select().from(students).where(eq(students.id, id));
    if (!existing) return null;

    if (input.fullName !== undefined && !cleanText(input.fullName)) {
      throw new AppError(400, 'اسم الطالب لا يمكن أن يكون فارغاً.', 'VALIDATION_ERROR');
    }

    let resolvedClassId = existing.classId;
    let resolvedTeacher =
      input.teacherName !== undefined ? cleanText(input.teacherName) : existing.teacherName;

    if (input.classId !== undefined) {
      if (input.classId === null) {
        resolvedClassId = null;
        if (input.teacherName === undefined) {
          resolvedTeacher = '';
        }
      } else {
        if (!Number.isInteger(input.classId) || input.classId <= 0) {
          throw new AppError(400, 'معرف الفصل المحدد غير صالح.', 'VALIDATION_ERROR');
        }
        const [cls] = await db.select().from(classes).where(eq(classes.id, input.classId));
        if (!cls) {
          throw new AppError(
            400,
            'الفصل المحدد غير موجود في قاعدة البيانات. يرجى اختيار فصل صالح.',
            'CLASS_NOT_FOUND',
          );
        }
        resolvedClassId = cls.id;
        if (input.teacherName === undefined) {
          resolvedTeacher = cls.teacherName;
        }
      }
    }

    const [updated] = await db
      .update(students)
      .set({
        fullName: input.fullName !== undefined ? cleanText(input.fullName) : existing.fullName,
        birthDate: input.birthDate !== undefined ? cleanText(input.birthDate) : existing.birthDate,
        motherName:
          input.motherName !== undefined ? cleanText(input.motherName) : existing.motherName,
        address: input.address !== undefined ? cleanText(input.address) : existing.address,
        registrationDate:
          input.registrationDate !== undefined
            ? cleanText(input.registrationDate)
            : existing.registrationDate,
        classId: resolvedClassId,
        teacherName: resolvedTeacher,
        notes: input.notes !== undefined ? cleanText(input.notes) : existing.notes,
        photoData: input.photoData !== undefined ? cleanPhoto(input.photoData) : existing.photoData,
        transportEnrolled:
          input.transportEnrolled !== undefined
            ? Boolean(input.transportEnrolled)
            : existing.transportEnrolled,
        transportTotalFee:
          input.transportTotalFee !== undefined && Number.isFinite(Number(input.transportTotalFee))
            ? Math.max(0, Number(input.transportTotalFee))
            : existing.transportTotalFee,
        updatedAt: new Date(),
      })
      .where(eq(students.id, id))
      .returning();

    const actionType = input.actionHint === 'unassign' ? 'unassign' : 'update';
    const summary =
      input.actionHint === 'unassign'
        ? `إزالة الطالب "${updated.fullName}" من الفصل مع الاحتفاظ بملفه وسجلاته المالية`
        : `تحديث بيانات الطالب: ${updated.fullName}`;

    await logAudit({
      entityType: 'student',
      entityId: id,
      action: actionType,
      summary,
      details: {
        before: { ...existing, photoData: existing.photoData ? '[صورة]' : '' },
        after: { ...updated, photoData: updated.photoData ? '[صورة]' : '' },
      },
    });

    return updated;
  } catch (error) {
    return sanitizeDbError('updateStudent', error);
  }
}

export async function deleteStudent(id: number) {
  try {
    const [existing] = await db.select().from(students).where(eq(students.id, id));
    if (!existing) return null;

    const existingAccounts = await db
      .select()
      .from(feeAccounts)
      .where(eq(feeAccounts.studentId, id));
    const existingPayments = await db
      .select()
      .from(feePayments)
      .where(eq(feePayments.studentId, id));

    await db.delete(students).where(eq(students.id, id));

    await logAudit({
      entityType: 'student',
      entityId: id,
      action: 'delete',
      summary: `حذف ملف الطالب بالكامل: ${existing.fullName}`,
      details: {
        student: { ...existing, photoData: existing.photoData ? '[صورة]' : '' },
        archivedFeeAccountsCount: existingAccounts.length,
        archivedPaymentsCount: existingPayments.length,
        archivedPayments: existingPayments,
      },
    });

    return existing;
  } catch (error) {
    return sanitizeDbError('deleteStudent', error);
  }
}

export async function upsertRequiredFee(input: {
  studentId: number;
  feeType: string;
  installmentNo: number;
  requiredAmount: number;
}) {
  try {
    const [student] = await db
      .select()
      .from(students)
      .where(eq(students.id, input.studentId));
    if (!student) return null;

    const [account] = await db
      .insert(feeAccounts)
      .values({
        studentId: input.studentId,
        feeType: input.feeType,
        installmentNo: input.installmentNo,
        requiredAmount: Math.max(0, input.requiredAmount),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [feeAccounts.studentId, feeAccounts.feeType, feeAccounts.installmentNo],
        set: {
          requiredAmount: Math.max(0, input.requiredAmount),
          updatedAt: new Date(),
        },
      })
      .returning();

    await logAudit({
      entityType: 'fee',
      entityId: account.id,
      action: 'update',
      summary: `تحديد المبلغ المطلوب (${input.feeType}${input.installmentNo ? ` #${input.installmentNo}` : ''}) للطالب ${student.fullName}: ${account.requiredAmount}`,
      details: account,
    });

    return account;
  } catch (error) {
    return sanitizeDbError('upsertRequiredFee', error);
  }
}

export async function createFeePayment(input: {
  studentId: number;
  feeType: string;
  installmentNo: number;
  amount: number;
  paymentDate: string;
  notes?: string;
}) {
  try {
    const [student] = await db
      .select()
      .from(students)
      .where(eq(students.id, input.studentId));
    if (!student) return null;

    const [payment] = await db
      .insert(feePayments)
      .values({
        studentId: input.studentId,
        feeType: input.feeType,
        installmentNo: input.installmentNo,
        amount: input.amount,
        paymentDate: input.paymentDate,
        notes: cleanText(input.notes),
      })
      .returning();

    await logAudit({
      entityType: 'payment',
      entityId: payment.id,
      action: 'create',
      summary: `تحصيل دفعة مالية (${input.feeType}${input.installmentNo ? ` #${input.installmentNo}` : ''}) للطالب ${student.fullName} بمبلغ ${payment.amount}`,
      details: payment,
    });

    return payment;
  } catch (error) {
    return sanitizeDbError('createFeePayment', error);
  }
}

export async function updateFeePayment(
  id: number,
  input: { amount: number; paymentDate: string; notes?: string },
) {
  try {
    const [existing] = await db.select().from(feePayments).where(eq(feePayments.id, id));
    if (!existing) return null;

    const [updated] = await db
      .update(feePayments)
      .set({
        amount: input.amount,
        paymentDate: input.paymentDate,
        notes: input.notes !== undefined ? cleanText(input.notes) : existing.notes,
        updatedAt: new Date(),
      })
      .where(eq(feePayments.id, id))
      .returning();

    await logAudit({
      entityType: 'payment',
      entityId: id,
      action: 'update',
      summary: `تعديل عملية دفع #${id} من مبلغ ${existing.amount} إلى ${updated.amount}`,
      details: { before: existing, after: updated },
    });

    return updated;
  } catch (error) {
    return sanitizeDbError('updateFeePayment', error);
  }
}

export async function deleteFeePayment(id: number) {
  try {
    const [existing] = await db.select().from(feePayments).where(eq(feePayments.id, id));
    if (!existing) return null;

    const [updated] = await db
      .update(feePayments)
      .set({
        isDeleted: true,
        deletedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(feePayments.id, id))
      .returning();

    await logAudit({
      entityType: 'payment',
      entityId: id,
      action: 'delete',
      summary: `إلغاء عملية دفع #${id} بمبلغ ${existing.amount} (تم الاحتفاظ بالسجل في الأرشيف)`,
      details: existing,
    });

    return updated;
  } catch (error) {
    return sanitizeDbError('deleteFeePayment', error);
  }
}

export async function updateTransportEnrollment(input: {
  studentId: number;
  transportEnrolled: boolean;
  transportTotalFee: number;
  distributeMonthly?: boolean;
}) {
  try {
    const [existing] = await db
      .select()
      .from(students)
      .where(eq(students.id, input.studentId));
    if (!existing) return null;

    const totalFee = Math.max(0, input.transportTotalFee);

    const [updated] = await db
      .update(students)
      .set({
        transportEnrolled: input.transportEnrolled,
        transportTotalFee: totalFee,
        updatedAt: new Date(),
      })
      .where(eq(students.id, input.studentId))
      .returning();

    if (input.transportEnrolled && input.distributeMonthly && totalFee > 0) {
      const basePerMonth = Math.floor((totalFee / 7) * 100) / 100;
      const remainder = Math.round((totalFee - basePerMonth * 7) * 100) / 100;

      for (let month = 1; month <= 7; month++) {
        const monthAmount =
          month === 7 ? Math.round((basePerMonth + remainder) * 100) / 100 : basePerMonth;
        await db
          .insert(feeAccounts)
          .values({
            studentId: input.studentId,
            feeType: 'transport',
            installmentNo: month,
            requiredAmount: monthAmount,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [feeAccounts.studentId, feeAccounts.feeType, feeAccounts.installmentNo],
            set: {
              requiredAmount: monthAmount,
              updatedAt: new Date(),
            },
          });
      }
    }

    await logAudit({
      entityType: 'transport',
      entityId: input.studentId,
      action: 'update',
      summary: input.transportEnrolled
        ? `تسجيل/تحديث ترحيل الطالب ${existing.fullName} (المبلغ الكلي: ${totalFee})`
        : `إلغاء تسجيل ترحيل الطالب ${existing.fullName}`,
      details: {
        transportEnrolled: input.transportEnrolled,
        transportTotalFee: totalFee,
        distributeMonthly: Boolean(input.distributeMonthly),
      },
    });

    return updated;
  } catch (error) {
    return sanitizeDbError('updateTransportEnrollment', error);
  }
}

export async function toggleTransportMonthPaid(input: {
  studentId: number;
  monthNo: number;
  paid: boolean;
  paymentDate: string;
}) {
  try {
    const [student] = await db
      .select()
      .from(students)
      .where(eq(students.id, input.studentId));
    if (!student) return null;

    const [account] = await db
      .select()
      .from(feeAccounts)
      .where(
        and(
          eq(feeAccounts.studentId, input.studentId),
          eq(feeAccounts.feeType, 'transport'),
          eq(feeAccounts.installmentNo, input.monthNo),
        ),
      );

    const activePayments = await db
      .select()
      .from(feePayments)
      .where(
        and(
          eq(feePayments.studentId, input.studentId),
          eq(feePayments.feeType, 'transport'),
          eq(feePayments.installmentNo, input.monthNo),
          eq(feePayments.isDeleted, false),
        ),
      );

    const paidSum = activePayments.reduce((acc, p) => acc + p.amount, 0);
    const defaultMonthly =
      student.transportTotalFee > 0 ? Math.round((student.transportTotalFee / 7) * 100) / 100 : 0;
    const required = account?.requiredAmount ?? defaultMonthly;

    if (input.paid) {
      if (!account && required > 0) {
        await db
          .insert(feeAccounts)
          .values({
            studentId: input.studentId,
            feeType: 'transport',
            installmentNo: input.monthNo,
            requiredAmount: required,
            updatedAt: new Date(),
          })
          .onConflictDoNothing();
      }

      const toPay = Math.max(0, Math.round((required - paidSum) * 100) / 100);
      if (toPay > 0) {
        const [created] = await db
          .insert(feePayments)
          .values({
            studentId: input.studentId,
            feeType: 'transport',
            installmentNo: input.monthNo,
            amount: toPay,
            paymentDate: input.paymentDate,
            notes: `سداد قسط الترحيل - الشهر ${input.monthNo}`,
          })
          .returning();

        await logAudit({
          entityType: 'transport',
          entityId: created.id,
          action: 'create',
          summary: `تأكيد سداد ترحيل الشهر ${input.monthNo} للطالب ${student.fullName} بمبلغ ${toPay}`,
          details: created,
        });
      }
    } else {
      for (const p of activePayments) {
        await db
          .update(feePayments)
          .set({ isDeleted: true, deletedAt: new Date(), updatedAt: new Date() })
          .where(eq(feePayments.id, p.id));
      }

      await logAudit({
        entityType: 'transport',
        entityId: input.studentId,
        action: 'delete',
        summary: `إلغاء حالة سداد ترحيل الشهر ${input.monthNo} للطالب ${student.fullName}`,
        details: { cancelledPayments: activePayments },
      });
    }

    return { ok: true };
  } catch (error) {
    return sanitizeDbError('toggleTransportMonthPaid', error);
  }
}

export async function createExpense(input: {
  description: string;
  amount: number;
  expenseDate: string;
}) {
  try {
    const [created] = await db
      .insert(expenses)
      .values({
        description: cleanText(input.description),
        amount: input.amount,
        expenseDate: input.expenseDate,
      })
      .returning();

    await logAudit({
      entityType: 'expense',
      entityId: created.id,
      action: 'create',
      summary: `تسجيل منصرف جديد: ${created.description} (${created.amount})`,
      details: created,
    });

    return created;
  } catch (error) {
    return sanitizeDbError('createExpense', error);
  }
}

export async function updateExpense(
  id: number,
  input: { description: string; amount: number; expenseDate: string },
) {
  try {
    const [existing] = await db.select().from(expenses).where(eq(expenses.id, id));
    if (!existing) return null;

    const [updated] = await db
      .update(expenses)
      .set({
        description: cleanText(input.description),
        amount: input.amount,
        expenseDate: input.expenseDate,
        updatedAt: new Date(),
      })
      .where(eq(expenses.id, id))
      .returning();

    await logAudit({
      entityType: 'expense',
      entityId: id,
      action: 'update',
      summary: `تعديل منصرف #${id}: ${updated.description} (${updated.amount})`,
      details: { before: existing, after: updated },
    });

    return updated;
  } catch (error) {
    return sanitizeDbError('updateExpense', error);
  }
}

export async function deleteExpense(id: number) {
  try {
    const [existing] = await db.select().from(expenses).where(eq(expenses.id, id));
    if (!existing) return null;

    await db.delete(expenses).where(eq(expenses.id, id));

    await logAudit({
      entityType: 'expense',
      entityId: id,
      action: 'delete',
      summary: `حذف منصرف: ${existing.description} (${existing.amount})`,
      details: existing,
    });

    return existing;
  } catch (error) {
    return sanitizeDbError('deleteExpense', error);
  }
}

export async function exportFullBackup() {
  try {
    const data = await getBootstrapData();
    return {
      version: 1,
      schoolName: 'روضة القلم النموذجية',
      exportedAt: new Date().toISOString(),
      data,
    };
  } catch (error) {
    return sanitizeDbError('exportFullBackup', error);
  }
}

export async function restoreFullBackup(payload: {
  classes?: Array<typeof classes.$inferSelect>;
  students?: Array<typeof students.$inferSelect>;
  feeAccounts?: Array<typeof feeAccounts.$inferSelect>;
  feePayments?: Array<typeof feePayments.$inferSelect>;
  expenses?: Array<typeof expenses.$inferSelect>;
}) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(feePayments);
      await tx.delete(feeAccounts);
      await tx.delete(students);
      await tx.delete(classes);
      await tx.delete(expenses);

      if (payload.classes?.length) {
        await tx.insert(classes).values(
          payload.classes.map((c) => ({
            id: c.id,
            name: c.name,
            teacherName: c.teacherName,
            createdAt: c.createdAt ? new Date(c.createdAt) : new Date(),
            updatedAt: c.updatedAt ? new Date(c.updatedAt) : new Date(),
          })),
        );
      }

      if (payload.students?.length) {
        await tx.insert(students).values(
          payload.students.map((s) => ({
            id: s.id,
            fullName: s.fullName,
            birthDate: s.birthDate ?? '',
            motherName: s.motherName ?? '',
            address: s.address ?? '',
            registrationDate: s.registrationDate ?? '',
            classId: s.classId ?? null,
            teacherName: s.teacherName ?? '',
            notes: s.notes ?? '',
            photoData: s.photoData ?? '',
            transportEnrolled: Boolean(s.transportEnrolled),
            transportTotalFee: Number(s.transportTotalFee ?? 0),
            createdAt: s.createdAt ? new Date(s.createdAt) : new Date(),
            updatedAt: s.updatedAt ? new Date(s.updatedAt) : new Date(),
          })),
        );
      }

      if (payload.feeAccounts?.length) {
        await tx.insert(feeAccounts).values(
          payload.feeAccounts.map((f) => ({
            id: f.id,
            studentId: f.studentId,
            feeType: f.feeType,
            installmentNo: Number(f.installmentNo ?? 0),
            requiredAmount: Number(f.requiredAmount ?? 0),
            updatedAt: f.updatedAt ? new Date(f.updatedAt) : new Date(),
          })),
        );
      }

      if (payload.feePayments?.length) {
        await tx.insert(feePayments).values(
          payload.feePayments.map((p) => ({
            id: p.id,
            studentId: p.studentId,
            feeType: p.feeType,
            installmentNo: Number(p.installmentNo ?? 0),
            amount: Number(p.amount),
            paymentDate: p.paymentDate,
            notes: p.notes ?? '',
            isDeleted: Boolean(p.isDeleted),
            deletedAt: p.deletedAt ? new Date(p.deletedAt) : null,
            createdAt: p.createdAt ? new Date(p.createdAt) : new Date(),
            updatedAt: p.updatedAt ? new Date(p.updatedAt) : new Date(),
          })),
        );
      }

      if (payload.expenses?.length) {
        await tx.insert(expenses).values(
          payload.expenses.map((e) => ({
            id: e.id,
            description: e.description,
            amount: Number(e.amount),
            expenseDate: e.expenseDate,
            createdAt: e.createdAt ? new Date(e.createdAt) : new Date(),
            updatedAt: e.updatedAt ? new Date(e.updatedAt) : new Date(),
          })),
        );
      }

      // Sync serial sequences so new inserts never collide with restored IDs
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('classes', 'id'), COALESCE((SELECT MAX(id) FROM classes), 0) + 1, false)`,
      );
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('students', 'id'), COALESCE((SELECT MAX(id) FROM students), 0) + 1, false)`,
      );
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('fee_accounts', 'id'), COALESCE((SELECT MAX(id) FROM fee_accounts), 0) + 1, false)`,
      );
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('fee_payments', 'id'), COALESCE((SELECT MAX(id) FROM fee_payments), 0) + 1, false)`,
      );
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('expenses', 'id'), COALESCE((SELECT MAX(id) FROM expenses), 0) + 1, false)`,
      );
    });

    await logAudit({
      entityType: 'backup',
      action: 'restore',
      summary: 'استعادة نسخة احتياطية كاملة لقاعدة البيانات',
      details: {
        classesCount: payload.classes?.length ?? 0,
        studentsCount: payload.students?.length ?? 0,
        expensesCount: payload.expenses?.length ?? 0,
      },
    });

    return { ok: true };
  } catch (error) {
    return sanitizeDbError('restoreFullBackup', error);
  }
}
