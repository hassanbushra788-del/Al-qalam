import express from 'express';
import { createPool, isDatabaseConfigured } from '../db/index';
import {
  AppError,
  createClass,
  createExpense,
  createFeePayment,
  createStudent,
  deleteClass,
  deleteExpense,
  deleteFeePayment,
  deleteStudent,
  exportFullBackup,
  getBootstrapData,
  getStudentById,
  listStudents,
  restoreFullBackup,
  toggleTransportMonthPaid,
  updateClass,
  updateExpense,
  updateFeePayment,
  updateStudent,
  updateTransportEnrollment,
  upsertRequiredFee,
} from '../db/queries';

function sendRouteError(
  res: express.Response,
  context: string,
  error: unknown,
  fallback: string,
) {
  if (error instanceof AppError) {
    console.error(
      `[API Error] ${context} (${error.statusCode} / ${error.code}):`,
      error.message,
      error.details ?? '',
    );
    res.status(error.statusCode).json({
      error: error.message,
      code: error.code,
      details: error.details,
    });
    return;
  }
  const message = error instanceof Error ? error.message : fallback;
  console.error(`[API Error] ${context} (500):`, error);
  res.status(500).json({
    error: message || fallback,
    code: 'INTERNAL_ERROR',
    details: error instanceof Error ? error.message : String(error),
  });
}

function parseOptionalClassId(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') {
    return null;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError(400, 'معرف الفصل المحدد غير صالح.', 'INVALID_CLASS_ID');
  }
  return parsed;
}

function validatePhotoData(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') {
    return '';
  }
  if (typeof raw !== 'string') {
    throw new AppError(400, 'صيغة بيانات صورة الطالب غير صالحة.', 'INVALID_PHOTO_TYPE');
  }
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 6 * 1024 * 1024) {
    throw new AppError(400, 'حجم صورة الطالب كبير جداً. يرجى اختيار صورة أصغر.', 'PHOTO_TOO_LARGE');
  }
  const isSafeImage =
    /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(trimmed) ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/');
  if (!isSafeImage) {
    throw new AppError(
      400,
      'صيغة الصورة غير مدعومة. يرجى اختيار صورة بصيغة JPG أو PNG أو WebP.',
      'UNSUPPORTED_PHOTO_FORMAT',
    );
  }
  return trimmed;
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      if (!isDatabaseConfigured()) {
        throw new AppError(
          500,
          'لم يتم ضبط متغيرات الاتصال بقاعدة البيانات (DATABASE_URL أو SQL_HOST).',
          'DB_NOT_CONFIGURED',
        );
      }
      const pool = createPool();
      await pool.query('SELECT 1');
      res.json({ ok: true, database: 'connected' });
    } catch (error) {
      sendRouteError(res, 'GET /api/health', error, 'تعذر التحقق من اتصال قاعدة البيانات.');
    }
  });

  // Bootstrap endpoint returning synchronized state
  app.get('/api/bootstrap', async (_req, res) => {
    try {
      const data = await getBootstrapData();
      res.json(data);
    } catch (error) {
      sendRouteError(res, 'GET /api/bootstrap', error, 'تعذر تحميل البيانات');
    }
  });

  // Classes
  app.get('/api/classes', async (_req, res) => {
    try {
      const data = await getBootstrapData();
      res.json({ items: data.classes });
    } catch (error) {
      sendRouteError(res, 'GET /api/classes', error, 'تعذر تحميل الفصول');
    }
  });

  app.post('/api/classes', async (req, res) => {
    try {
      const { name, teacherName } = req.body ?? {};
      if (!name || typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ error: 'يرجى إدخال اسم الفصل.' });
        return;
      }
      if (!teacherName || typeof teacherName !== 'string' || !teacherName.trim()) {
        res.status(400).json({ error: 'يرجى إدخال اسم المدرسة المسؤولة عن الفصل.' });
        return;
      }
      const created = await createClass({ name, teacherName });
      res.status(201).json({ item: created });
    } catch (error) {
      sendRouteError(res, 'POST /api/classes', error, 'تعذر إضافة الفصل');
    }
  });

  app.put('/api/classes/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { name, teacherName } = req.body ?? {};
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'معرف الفصل غير صالح.' });
        return;
      }
      if (!name || typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ error: 'يرجى إدخال اسم الفصل.' });
        return;
      }
      if (!teacherName || typeof teacherName !== 'string' || !teacherName.trim()) {
        res.status(400).json({ error: 'يرجى إدخال اسم المدرسة المسؤولة.' });
        return;
      }
      const updated = await updateClass(id, { name, teacherName });
      if (!updated) {
        res.status(404).json({ error: 'الفصل غير موجود.' });
        return;
      }
      res.json({ item: updated });
    } catch (error) {
      sendRouteError(res, `PUT /api/classes/${req.params.id}`, error, 'تعذر تحديث الفصل');
    }
  });

  app.delete('/api/classes/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'معرف الفصل غير صالح.' });
        return;
      }
      const result = await deleteClass(id);
      if (!result.deleted) {
        res.status(400).json({ error: result.reason ?? 'تعذر حذف الفصل.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      sendRouteError(res, `DELETE /api/classes/${req.params.id}`, error, 'تعذر حذف الفصل');
    }
  });

  // Students
  app.get('/api/students', async (_req, res) => {
    try {
      const items = await listStudents();
      res.json({ items });
    } catch (error) {
      sendRouteError(res, 'GET /api/students', error, 'تعذر تحميل قائمة الطلاب');
    }
  });

  app.get('/api/students/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'معرف الطالب غير صالح.' });
        return;
      }
      const item = await getStudentById(id);
      if (!item) {
        res.status(404).json({ error: 'الطالب غير موجود.' });
        return;
      }
      res.json({ item });
    } catch (error) {
      sendRouteError(res, `GET /api/students/${req.params.id}`, error, 'تعذر تحميل بيانات الطالب');
    }
  });

  app.post('/api/students', async (req, res) => {
    try {
      const body = req.body ?? {};
      if (!body.fullName || typeof body.fullName !== 'string' || !body.fullName.trim()) {
        res.status(400).json({ error: 'يرجى إدخال اسم الطالب.' });
        return;
      }

      const parsedClassId = parseOptionalClassId(body.classId);
      const validatedPhoto = validatePhotoData(body.photoData);

      const created = await createStudent({
        fullName: body.fullName,
        birthDate: body.birthDate ?? '',
        motherName: body.motherName ?? '',
        address: body.address ?? '',
        registrationDate: body.registrationDate ?? '',
        classId: parsedClassId,
        teacherName: body.teacherName ?? '',
        notes: body.notes ?? '',
        photoData: validatedPhoto,
      });
      res.status(201).json({ item: created });
    } catch (error) {
      sendRouteError(res, 'POST /api/students', error, 'تعذر تسجيل الطالب');
    }
  });

  const handleUpdateStudentRoute = async (req: express.Request, res: express.Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'معرف الطالب غير صالح.' });
        return;
      }
      const body = req.body ?? {};
      if (body.fullName !== undefined && (!body.fullName || !String(body.fullName).trim())) {
        res.status(400).json({ error: 'اسم الطالب لا يمكن أن يكون فارغاً.' });
        return;
      }

      const updated = await updateStudent(id, {
        fullName: body.fullName,
        birthDate: body.birthDate,
        motherName: body.motherName,
        address: body.address,
        registrationDate: body.registrationDate,
        classId: body.classId === undefined ? undefined : parseOptionalClassId(body.classId),
        teacherName: body.teacherName,
        notes: body.notes,
        photoData: body.photoData === undefined ? undefined : validatePhotoData(body.photoData),
        transportEnrolled: body.transportEnrolled,
        transportTotalFee: body.transportTotalFee,
        actionHint: typeof body.actionHint === 'string' ? body.actionHint : undefined,
      });
      if (!updated) {
        res.status(404).json({ error: 'الطالب غير موجود.' });
        return;
      }
      res.json({ item: updated });
    } catch (error) {
      sendRouteError(
        res,
        `${req.method} /api/students/${req.params.id}`,
        error,
        'تعذر تحديث بيانات الطالب',
      );
    }
  };

  app.put('/api/students/:id', handleUpdateStudentRoute);
  app.patch('/api/students/:id', handleUpdateStudentRoute);

  app.delete('/api/students/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'معرف الطالب غير صالح.' });
        return;
      }
      const deleted = await deleteStudent(id);
      if (!deleted) {
        res.status(404).json({ error: 'الطالب غير موجود.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      sendRouteError(res, `DELETE /api/students/${req.params.id}`, error, 'تعذر حذف الطالب');
    }
  });

  // Fees & Payments
  app.put('/api/fees/required', async (req, res) => {
    try {
      const { studentId, feeType, installmentNo, requiredAmount } = req.body ?? {};
      const parsedStudentId = Number(studentId);
      const parsedInstallment = Number(installmentNo ?? 0);
      const parsedAmount = Number(requiredAmount);
      if (!Number.isInteger(parsedStudentId) || parsedStudentId <= 0) {
        res.status(400).json({ error: 'الطالب غير محدد.' });
        return;
      }
      if (
        !feeType ||
        !['registration', 'uniform', 'books', 'tuition', 'transport'].includes(feeType)
      ) {
        res.status(400).json({ error: 'نوع الرسوم غير صالح.' });
        return;
      }
      if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
        res.status(400).json({ error: 'المبلغ المطلوب غير صالح.' });
        return;
      }
      const account = await upsertRequiredFee({
        studentId: parsedStudentId,
        feeType,
        installmentNo: parsedInstallment,
        requiredAmount: parsedAmount,
      });
      if (!account) {
        res.status(404).json({ error: 'الطالب غير موجود.' });
        return;
      }
      res.json({ item: account });
    } catch (error) {
      sendRouteError(res, 'PUT /api/fees/required', error, 'تعذر حفظ المبلغ المطلوب');
    }
  });

  app.post('/api/fees/payments', async (req, res) => {
    try {
      const { studentId, feeType, installmentNo, amount, paymentDate, notes } = req.body ?? {};
      const parsedStudentId = Number(studentId);
      const parsedInstallment = Number(installmentNo ?? 0);
      const parsedAmount = Number(amount);
      if (!Number.isInteger(parsedStudentId) || parsedStudentId <= 0) {
        res.status(400).json({ error: 'الطالب غير محدد.' });
        return;
      }
      if (
        !feeType ||
        !['registration', 'uniform', 'books', 'tuition', 'transport'].includes(feeType)
      ) {
        res.status(400).json({ error: 'نوع الرسوم غير صالح.' });
        return;
      }
      if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
        res.status(400).json({ error: 'يرجى إدخال مبلغ دفع أكبر من صفر.' });
        return;
      }
      const dateStr =
        typeof paymentDate === 'string' && paymentDate.trim()
          ? paymentDate.trim()
          : new Date().toISOString().slice(0, 10);

      const payment = await createFeePayment({
        studentId: parsedStudentId,
        feeType,
        installmentNo: parsedInstallment,
        amount: parsedAmount,
        paymentDate: dateStr,
        notes,
      });
      if (!payment) {
        res.status(404).json({ error: 'الطالب غير موجود.' });
        return;
      }
      res.status(201).json({ item: payment });
    } catch (error) {
      sendRouteError(res, 'POST /api/fees/payments', error, 'تعذر تسجيل الدفعة المالية');
    }
  });

  app.put('/api/fees/payments/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { amount, paymentDate, notes } = req.body ?? {};
      const parsedAmount = Number(amount);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'معرف العملية غير صالح.' });
        return;
      }
      if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
        res.status(400).json({ error: 'يرجى إدخال مبلغ صحيح أكبر من صفر.' });
        return;
      }
      if (!paymentDate || typeof paymentDate !== 'string') {
        res.status(400).json({ error: 'يرجى تحديد تاريخ الدفع.' });
        return;
      }
      const updated = await updateFeePayment(id, {
        amount: parsedAmount,
        paymentDate,
        notes,
      });
      if (!updated) {
        res.status(404).json({ error: 'عملية الدفع غير موجودة.' });
        return;
      }
      res.json({ item: updated });
    } catch (error) {
      sendRouteError(
        res,
        `PUT /api/fees/payments/${req.params.id}`,
        error,
        'تعذر تعديل عملية الدفع',
      );
    }
  });

  app.delete('/api/fees/payments/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'معرف العملية غير صالح.' });
        return;
      }
      const deleted = await deleteFeePayment(id);
      if (!deleted) {
        res.status(404).json({ error: 'عملية الدفع غير موجودة.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      sendRouteError(
        res,
        `DELETE /api/fees/payments/${req.params.id}`,
        error,
        'تعذر حذف عملية الدفع',
      );
    }
  });

  // Transport
  app.put('/api/transport/enroll', async (req, res) => {
    try {
      const { studentId, transportEnrolled, transportTotalFee, distributeMonthly } = req.body ?? {};
      const parsedStudentId = Number(studentId);
      const parsedFee = Number(transportTotalFee ?? 0);
      if (!Number.isInteger(parsedStudentId) || parsedStudentId <= 0) {
        res.status(400).json({ error: 'الطالب غير محدد.' });
        return;
      }
      const updated = await updateTransportEnrollment({
        studentId: parsedStudentId,
        transportEnrolled: Boolean(transportEnrolled),
        transportTotalFee: Number.isNaN(parsedFee) ? 0 : parsedFee,
        distributeMonthly: Boolean(distributeMonthly),
      });
      if (!updated) {
        res.status(404).json({ error: 'الطالب غير موجود.' });
        return;
      }
      res.json({ item: updated });
    } catch (error) {
      sendRouteError(res, 'PUT /api/transport/enroll', error, 'تعذر تحديث بيانات الترحيل');
    }
  });

  app.post('/api/transport/toggle-month', async (req, res) => {
    try {
      const { studentId, monthNo, paid, paymentDate } = req.body ?? {};
      const parsedStudentId = Number(studentId);
      const parsedMonth = Number(monthNo);
      if (!Number.isInteger(parsedStudentId) || parsedStudentId <= 0) {
        res.status(400).json({ error: 'الطالب غير محدد.' });
        return;
      }
      if (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 7) {
        res.status(400).json({ error: 'رقم الشهر غير صالح (1-7).' });
        return;
      }
      const result = await toggleTransportMonthPaid({
        studentId: parsedStudentId,
        monthNo: parsedMonth,
        paid: Boolean(paid),
        paymentDate:
          typeof paymentDate === 'string' && paymentDate.trim()
            ? paymentDate.trim()
            : new Date().toISOString().slice(0, 10),
      });
      if (!result) {
        res.status(404).json({ error: 'الطالب غير موجود.' });
        return;
      }
      res.json(result);
    } catch (error) {
      sendRouteError(
        res,
        'POST /api/transport/toggle-month',
        error,
        'تعذر تحديث حالة قسط الترحيل',
      );
    }
  });

  // Expenses
  app.post('/api/expenses', async (req, res) => {
    try {
      const { description, amount, expenseDate } = req.body ?? {};
      const parsedAmount = Number(amount);
      if (!description || typeof description !== 'string' || !description.trim()) {
        res.status(400).json({ error: 'يرجى كتابة الملاحظات / سبب الصرف.' });
        return;
      }
      if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
        res.status(400).json({ error: 'يرجى إدخال مبلغ صحيح أكبر من صفر.' });
        return;
      }
      const dateStr =
        typeof expenseDate === 'string' && expenseDate.trim()
          ? expenseDate.trim()
          : new Date().toISOString().slice(0, 10);

      const created = await createExpense({
        description,
        amount: parsedAmount,
        expenseDate: dateStr,
      });
      res.status(201).json({ item: created });
    } catch (error) {
      sendRouteError(res, 'POST /api/expenses', error, 'تعذر تسجيل المنصرف');
    }
  });

  app.put('/api/expenses/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { description, amount, expenseDate } = req.body ?? {};
      const parsedAmount = Number(amount);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'معرف المنصرف غير صالح.' });
        return;
      }
      if (!description || typeof description !== 'string' || !description.trim()) {
        res.status(400).json({ error: 'يرجى كتابة سبب الصرف.' });
        return;
      }
      if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
        res.status(400).json({ error: 'يرجى إدخال مبلغ صحيح.' });
        return;
      }
      if (!expenseDate || typeof expenseDate !== 'string') {
        res.status(400).json({ error: 'يرجى تحديد تاريخ الصرف.' });
        return;
      }
      const updated = await updateExpense(id, {
        description,
        amount: parsedAmount,
        expenseDate,
      });
      if (!updated) {
        res.status(404).json({ error: 'المنصرف غير موجود.' });
        return;
      }
      res.json({ item: updated });
    } catch (error) {
      sendRouteError(res, `PUT /api/expenses/${req.params.id}`, error, 'تعذر تعديل المنصرف');
    }
  });

  app.delete('/api/expenses/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'معرف المنصرف غير صالح.' });
        return;
      }
      const deleted = await deleteExpense(id);
      if (!deleted) {
        res.status(404).json({ error: 'المنصرف غير موجود.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      sendRouteError(res, `DELETE /api/expenses/${req.params.id}`, error, 'تعذر حذف المنصرف');
    }
  });

  // Backup & Restore
  app.get('/api/backup', async (_req, res) => {
    try {
      const backup = await exportFullBackup();
      res.json(backup);
    } catch (error) {
      sendRouteError(res, 'GET /api/backup', error, 'تعذر تصدير النسخة الاحتياطية');
    }
  });

  app.post('/api/restore', async (req, res) => {
    try {
      const body = req.body ?? {};
      const payload = body.data ?? body;
      if (!payload || typeof payload !== 'object') {
        res.status(400).json({ error: 'ملف النسخة الاحتياطية غير صالح.' });
        return;
      }
      await restoreFullBackup(payload);
      res.json({ ok: true });
    } catch (error) {
      sendRouteError(res, 'POST /api/restore', error, 'تعذر استعادة النسخة الاحتياطية');
    }
  });

  // Ensure unknown /api/* paths return JSON instead of SPA HTML
  app.all('/api/*', (req, res) => {
    res.status(404).json({
      error: `نقطة النهاية غير موجودة: ${req.method} ${req.originalUrl}`,
      code: 'API_NOT_FOUND',
    });
  });

  // Global Express JSON error handler (catches body-parser 413/400 and unexpected middleware errors)
  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (res.headersSent) {
        next(err);
        return;
      }
      const errObj = (err && typeof err === 'object' ? err : {}) as {
        type?: string;
        status?: number;
        statusCode?: number;
        message?: string;
      };

      if (errObj.type === 'entity.too.large' || errObj.status === 413) {
        console.error('[Express PayloadTooLarge]', req.method, req.originalUrl, errObj.message);
        res.status(413).json({
          error: 'حجم البيانات المرسلة (أو الصورة) أكبر من الحد المسموح به.',
          code: 'PAYLOAD_TOO_LARGE',
        });
        return;
      }

      if (errObj.type === 'entity.parse.failed' || err instanceof SyntaxError) {
        console.error('[Express BadJSON]', req.method, req.originalUrl, errObj.message);
        res.status(400).json({
          error: 'صيغة البيانات المرسلة (JSON) غير صالحة.',
          code: 'INVALID_JSON',
        });
        return;
      }

      sendRouteError(res, `${req.method} ${req.originalUrl}`, err, 'حدث خطأ داخلي في الخادم.');
    },
  );

  return app;
}
