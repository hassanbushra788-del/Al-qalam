import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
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
  restoreFullBackup,
  toggleTransportMonthPaid,
  updateClass,
  updateExpense,
  updateFeePayment,
  updateStudent,
  updateTransportEnrollment,
  upsertRequiredFee,
} from './src/db/queries.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '12mb' }));

// Bootstrap endpoint returning synchronized state
app.get('/api/bootstrap', async (_req, res) => {
  try {
    const data = await getBootstrapData();
    res.json(data);
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر تحميل البيانات',
    });
  }
});

// Classes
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
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر إضافة الفصل',
    });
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
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر تحديث الفصل',
    });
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
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر حذف الفصل',
    });
  }
});

// Students
app.post('/api/students', async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!body.fullName || typeof body.fullName !== 'string' || !body.fullName.trim()) {
      res.status(400).json({ error: 'يرجى إدخال اسم الطالب.' });
      return;
    }
    const created = await createStudent({
      fullName: body.fullName,
      birthDate: body.birthDate,
      motherName: body.motherName,
      address: body.address,
      registrationDate: body.registrationDate,
      classId:
        body.classId === null || body.classId === '' || body.classId === undefined
          ? null
          : Number(body.classId),
      teacherName: body.teacherName,
      notes: body.notes,
      photoData: body.photoData,
    });
    res.status(201).json({ item: created });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر تسجيل الطالب',
    });
  }
});

app.put('/api/students/:id', async (req, res) => {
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
      ...body,
      classId:
        body.classId === undefined
          ? undefined
          : body.classId === null || body.classId === ''
            ? null
            : Number(body.classId),
    });
    if (!updated) {
      res.status(404).json({ error: 'الطالب غير موجود.' });
      return;
    }
    res.json({ item: updated });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر تحديث بيانات الطالب',
    });
  }
});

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
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر حذف الطالب',
    });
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
    if (!feeType || !['registration', 'uniform', 'books', 'tuition', 'transport'].includes(feeType)) {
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
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر حفظ المبلغ المطلوب',
    });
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
    if (!feeType || !['registration', 'uniform', 'books', 'tuition', 'transport'].includes(feeType)) {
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
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر تسجيل الدفعة المالية',
    });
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
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر تعديل عملية الدفع',
    });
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
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر حذف عملية الدفع',
    });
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
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر تحديث بيانات الترحيل',
    });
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
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر تحديث حالة قسط الترحيل',
    });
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
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر تسجيل المنصرف',
    });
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
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر تعديل المنصرف',
    });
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
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر حذف المنصرف',
    });
  }
});

// Backup & Restore
app.get('/api/backup', async (_req, res) => {
  try {
    const backup = await exportFullBackup();
    res.json(backup);
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر تصدير النسخة الاحتياطية',
    });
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
    res.status(500).json({
      error: error instanceof Error ? error.message : 'تعذر استعادة النسخة الاحتياطية',
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Al-Qalam Kindergarten server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
