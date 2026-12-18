import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const classes = pgTable('classes', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  teacherName: text('teacher_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  fullName: text('full_name').notNull(),
  birthDate: text('birth_date').default('').notNull(),
  motherName: text('mother_name').default('').notNull(),
  address: text('address').default('').notNull(),
  registrationDate: text('registration_date').default('').notNull(),
  classId: integer('class_id').references(() => classes.id, { onDelete: 'set null' }),
  teacherName: text('teacher_name').default('').notNull(),
  notes: text('notes').default('').notNull(),
  photoData: text('photo_data').default('').notNull(),
  transportEnrolled: boolean('transport_enrolled').default(false).notNull(),
  transportTotalFee: doublePrecision('transport_total_fee').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const feeAccounts = pgTable(
  'fee_accounts',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    feeType: text('fee_type').notNull(), // 'registration' | 'uniform' | 'books' | 'tuition' | 'transport'
    installmentNo: integer('installment_no').default(0).notNull(), // 0 for single, 1..3 for tuition, 1..7 for transport
    requiredAmount: doublePrecision('required_amount').default(0).notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('fee_accounts_student_type_inst_idx').on(
      table.studentId,
      table.feeType,
      table.installmentNo,
    ),
  ],
);

export const feePayments = pgTable('fee_payments', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .references(() => students.id, { onDelete: 'cascade' })
    .notNull(),
  feeType: text('fee_type').notNull(),
  installmentNo: integer('installment_no').default(0).notNull(),
  amount: doublePrecision('amount').notNull(),
  paymentDate: text('payment_date').notNull(),
  notes: text('notes').default('').notNull(),
  isDeleted: boolean('is_deleted').default(false).notNull(),
  deletedAt: timestamp('deleted_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  description: text('description').notNull(),
  amount: doublePrecision('amount').notNull(),
  expenseDate: text('expense_date').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  entityType: text('entity_type').notNull(), // 'student' | 'class' | 'fee' | 'payment' | 'transport' | 'expense' | 'backup'
  entityId: integer('entity_id'),
  action: text('action').notNull(), // 'create' | 'update' | 'delete' | 'unassign' | 'restore'
  summary: text('summary').notNull(),
  details: text('details').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
