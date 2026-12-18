export type FeeType = 'registration' | 'uniform' | 'books' | 'tuition' | 'transport';

export type PaymentStatus = 'paid' | 'partial' | 'unpaid' | 'none';

export type AppSection =
  | 'home'
  | 'register'
  | 'fees'
  | 'classes'
  | 'dashboard'
  | 'transport'
  | 'expenses'
  | 'ledger'
  | 'reports'
  | 'audit';

export interface ClassRoom {
  id: number;
  name: string;
  teacherName: string;
  createdAt: string;
  updatedAt: string;
}

export interface Student {
  id: number;
  fullName: string;
  birthDate: string;
  motherName: string;
  address: string;
  registrationDate: string;
  classId: number | null;
  teacherName: string;
  notes: string;
  photoData: string;
  transportEnrolled: boolean;
  transportTotalFee: number;
  createdAt: string;
  updatedAt: string;
}

export interface FeeAccount {
  id: number;
  studentId: number;
  feeType: FeeType;
  installmentNo: number;
  requiredAmount: number;
  updatedAt: string;
}

export interface FeePayment {
  id: number;
  studentId: number;
  feeType: FeeType;
  installmentNo: number;
  amount: number;
  paymentDate: string;
  notes: string;
  isDeleted: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: number;
  description: string;
  amount: number;
  expenseDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: number;
  entityType: string;
  entityId: number | null;
  action: string;
  summary: string;
  details: string;
  createdAt: string;
}

export interface BootstrapData {
  classes: ClassRoom[];
  students: Student[];
  feeAccounts: FeeAccount[];
  feePayments: FeePayment[];
  expenses: Expense[];
  auditLogs: AuditLog[];
}

export interface FeeSlotSummary {
  feeType: FeeType;
  installmentNo: number;
  label: string;
  required: number;
  paid: number;
  remaining: number;
  status: PaymentStatus;
  payments: FeePayment[];
}

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}
