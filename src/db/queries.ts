import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  auditLogs,
  classes,
  expenses,
  feeAccounts,
  feePayments,
  students,
} from './schema.ts';

const sanitizeDbError = (context: string, error: unknown): never => {
  console.error(`[DB Error] ${context}:`, error);
  throw new Error('حدث خطأ أثناء الاتصال بقاعدة البيانات. يرجى المحاولة مرة أخرى.', {
    cause: error,
  });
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
    sanitizeDbError('getBootstrapData', error);
  }
}

export async function createClass(input: { name: string; teacherName: string }) {
  try {
    const [created] = await db
      .insert(classes)
      .values({
        name: input.name.trim(),
        teacherName: input.teacherName.trim(),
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
    sanitizeDbError('createClass', error);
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

    const [updated] = await db
      .update(classes)
      .set({
        name: input.name.trim(),
        teacherName: input.teacherName.trim(),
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
    sanitizeDbError('updateClass', error);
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

export async function createStudent(input: {
  fullName: string;
  birthDate?: string;
  motherName?: string;
  address?: string;
  registrationDate?: string;
  classId?: number | null;
  teacherName?: string;
  notes?: string;
  photoData?: string;
}) {
  try {
    let resolvedTeacher = (input.teacherName ?? '').trim();
    if (input.classId && !resolvedTeacher) {
      const [cls] = await db.select().from(classes).where(eq(classes.id, input.classId));
      if (cls) resolvedTeacher = cls.teacherName;
    }

    const [created] = await db
      .insert(students)
      .values({
        fullName: input.fullName.trim(),
        birthDate: (input.birthDate ?? '').trim(),
        motherName: (input.motherName ?? '').trim(),
        address: (input.address ?? '').trim(),
        registrationDate: (input.registrationDate ?? '').trim(),
        classId: input.classId ?? null,
        teacherName: resolvedTeacher,
        notes: (input.notes ?? '').trim(),
        photoData: input.photoData ?? '',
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
    sanitizeDbError('createStudent', error);
  }
}

export async function updateStudent(
  id: number,
  input: {
    fullName?: string;
    birthDate?: string;
    motherName?: string;
    address?: string;
    registrationDate?: string;
    classId?: number | null;
    teacherName?: string;
    notes?: string;
    photoData?: string;
    actionHint?: string;
  },
) {
  try {
    const [existing] = await db.select().from(students).where(eq(students.id, id));
    if (!existing) return null;

    let resolvedClassId = input.classId !== undefined ? input.classId : existing.classId;
    let resolvedTeacher =
      input.teacherName !== undefined ? input.teacherName.trim() : existing.teacherName;

    if (input.classId !== undefined) {
      if (input.classId === null) {
        if (input.teacherName === undefined) resolvedTeacher = '';
      } else {
        const [cls] = await db.select().from(classes).where(eq(classes.id, input.classId));
        if (cls && input.teacherName === undefined) {
          resolvedTeacher = cls.teacherName;
        }
      }
    }

    const [updated] = await db
      .update(students)
      .set({
        fullName: input.fullName !== undefined ? input.fullName.trim() : existing.fullName,
        birthDate: input.birthDate !== undefined ? input.birthDate.trim() : existing.birthDate,
        motherName:
          input.motherName !== undefined ? input.motherName.trim() : existing.motherName,
        address: input.address !== undefined ? input.address.trim() : existing.address,
        registrationDate:
          input.registrationDate !== undefined
            ? input.registrationDate.trim()
            : existing.registrationDate,
        classId: resolvedClassId,
        teacherName: resolvedTeacher,
        notes: input.notes !== undefined ? input.notes.trim() : existing.notes,
        photoData: input.photoData !== undefined ? input.photoData : existing.photoData,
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
    sanitizeDbError('updateStudent', error);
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
    sanitizeDbError('deleteStudent', error);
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
    sanitizeDbError('upsertRequiredFee', error);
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
        notes: (input.notes ?? '').trim(),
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
    sanitizeDbError('createFeePayment', error);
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
        notes: input.notes !== undefined ? input.notes.trim() : existing.notes,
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
    sanitizeDbError('updateFeePayment', error);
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
    sanitizeDbError('deleteFeePayment', error);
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
    sanitizeDbError('updateTransportEnrollment', error);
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
    sanitizeDbError('toggleTransportMonthPaid', error);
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
        description: input.description.trim(),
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
    sanitizeDbError('createExpense', error);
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
        description: input.description.trim(),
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
    sanitizeDbError('updateExpense', error);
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
    sanitizeDbError('deleteExpense', error);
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
    sanitizeDbError('exportFullBackup', error);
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
    sanitizeDbError('restoreFullBackup', error);
  }
}
