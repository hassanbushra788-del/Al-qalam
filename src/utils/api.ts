import type { BootstrapData, ClassRoom, Expense, FeeAccount, FeePayment, Student } from '../types/kindergarten';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || 'حدث خطأ غير متوقع في الخادم.');
  }
  return payload as T;
}

export const api = {
  getBootstrap: () => request<BootstrapData>('/api/bootstrap'),

  createClass: (data: { name: string; teacherName: string }) =>
    request<{ item: ClassRoom }>('/api/classes', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateClass: (id: number, data: { name: string; teacherName: string }) =>
    request<{ item: ClassRoom }>(`/api/classes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteClass: (id: number) =>
    request<{ ok: boolean }>(`/api/classes/${id}`, {
      method: 'DELETE',
    }),

  createStudent: (data: {
    fullName: string;
    birthDate?: string;
    motherName?: string;
    address?: string;
    registrationDate?: string;
    classId?: number | null;
    teacherName?: string;
    notes?: string;
    photoData?: string;
  }) =>
    request<{ item: Student }>('/api/students', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateStudent: (
    id: number,
    data: Partial<Omit<Student, 'id' | 'createdAt' | 'updatedAt'>> & { actionHint?: string },
  ) =>
    request<{ item: Student }>(`/api/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteStudent: (id: number) =>
    request<{ ok: boolean }>(`/api/students/${id}`, {
      method: 'DELETE',
    }),

  upsertRequiredFee: (data: {
    studentId: number;
    feeType: string;
    installmentNo: number;
    requiredAmount: number;
  }) =>
    request<{ item: FeeAccount }>('/api/fees/required', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  createFeePayment: (data: {
    studentId: number;
    feeType: string;
    installmentNo: number;
    amount: number;
    paymentDate: string;
    notes?: string;
  }) =>
    request<{ item: FeePayment }>('/api/fees/payments', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateFeePayment: (
    id: number,
    data: { amount: number; paymentDate: string; notes?: string },
  ) =>
    request<{ item: FeePayment }>(`/api/fees/payments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteFeePayment: (id: number) =>
    request<{ ok: boolean }>(`/api/fees/payments/${id}`, {
      method: 'DELETE',
    }),

  updateTransportEnrollment: (data: {
    studentId: number;
    transportEnrolled: boolean;
    transportTotalFee: number;
    distributeMonthly?: boolean;
  }) =>
    request<{ item: Student }>('/api/transport/enroll', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  toggleTransportMonth: (data: {
    studentId: number;
    monthNo: number;
    paid: boolean;
    paymentDate: string;
  }) =>
    request<{ ok: boolean }>('/api/transport/toggle-month', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  createExpense: (data: { description: string; amount: number; expenseDate: string }) =>
    request<{ item: Expense }>('/api/expenses', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateExpense: (
    id: number,
    data: { description: string; amount: number; expenseDate: string },
  ) =>
    request<{ item: Expense }>(`/api/expenses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteExpense: (id: number) =>
    request<{ ok: boolean }>(`/api/expenses/${id}`, {
      method: 'DELETE',
    }),

  exportBackup: () =>
    request<{ version: number; schoolName: string; exportedAt: string; data: BootstrapData }>(
      '/api/backup',
    ),

  restoreBackup: (payload: unknown) =>
    request<{ ok: boolean }>('/api/restore', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
