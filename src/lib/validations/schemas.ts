import { z } from 'zod';

// ============================================
// COMMON SCHEMAS
// ============================================

export const uuidSchema = z.string().uuid('Invalid UUID format');

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const dateRangeSchema = z.object({
  startDate: z.string().date().optional(),
  endDate: z.string().date().optional(),
}).refine(
  (data) => !data.startDate || !data.endDate || data.startDate <= data.endDate,
  { message: 'startDate must be before or equal to endDate', path: ['endDate'] }
);

export const currencySchema = z.string().length(3, 'Currency must be a 3-letter ISO code').toUpperCase();

// ============================================
// PROFILE SCHEMAS
// ============================================

export const profileUpdateSchema = z.object({
  full_name: z.string().min(1).max(100).optional(),
  avatar_url: z.string().url().optional().nullable(),
  default_currency: currencySchema.optional(),
  timezone: z.string().min(1).max(50).optional(),
});

// ============================================
// ACCOUNT SCHEMAS
// ============================================

export const accountTypeSchema = z.enum(['cash', 'bank', 'digital_wallet', 'other']);

export const accountCreateSchema = z.object({
  name: z.string().min(1).max(100),
  account_type: accountTypeSchema,
  opening_balance: z.number().default(0),
  currency: currencySchema.default('NPR'),
  description: z.string().max(500).optional().nullable(),
});

export const accountUpdateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  account_type: accountTypeSchema.optional(),
  opening_balance: z.number().optional(),
  currency: currencySchema.optional(),
  description: z.string().max(500).optional().nullable(),
  is_active: z.boolean().optional(),
});

// ============================================
// CATEGORY SCHEMAS
// ============================================

export const categoryTypeSchema = z.enum(['income', 'expense']);

export const categoryCreateSchema = z.object({
  name: z.string().min(1).max(100),
  type: categoryTypeSchema,
  icon: z.string().max(50).optional().nullable(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().nullable(),
});

export const categoryUpdateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  icon: z.string().max(50).optional().nullable(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().nullable(),
});

// ============================================
// TRANSACTION SCHEMAS
// ============================================

export const transactionTypeSchema = z.enum(['income', 'expense', 'transfer']);

export const transactionCreateSchema = z.object({
  account_id: uuidSchema,
  category_id: uuidSchema.nullable().optional(),
  type: transactionTypeSchema,
  amount: z.number().positive('Amount must be positive'),
  currency: currencySchema.default('NPR'),
  transaction_date: z.string().date(),
  description: z.string().max(500).optional().nullable(),
  merchant: z.string().max(200).optional().nullable(),
  payment_method: z.string().max(100).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  transfer_to_account_id: uuidSchema.nullable().optional(),
}).refine(
  (data) => {
    if (data.type === 'transfer') {
      return data.transfer_to_account_id !== null && data.transfer_to_account_id !== undefined;
    }
    return true;
  },
  { message: 'Transfer transactions require transfer_to_account_id', path: ['transfer_to_account_id'] }
).refine(
  (data) => {
    if (data.type === 'transfer' && data.transfer_to_account_id) {
      return data.transfer_to_account_id !== data.account_id;
    }
    return true;
  },
  { message: 'Cannot transfer to the same account', path: ['transfer_to_account_id'] }
).refine(
  (data) => {
    if (data.type !== 'transfer') {
      return data.transfer_to_account_id === null || data.transfer_to_account_id === undefined;
    }
    return true;
  },
  { message: 'Non-transfer transactions cannot have transfer_to_account_id', path: ['transfer_to_account_id'] }
);

export const transactionUpdateSchema = z.object({
  account_id: uuidSchema.optional(),
  category_id: uuidSchema.nullable().optional(),
  type: transactionTypeSchema.optional(),
  amount: z.number().positive().optional(),
  currency: currencySchema.optional(),
  transaction_date: z.string().date().optional(),
  description: z.string().max(500).optional().nullable(),
  merchant: z.string().max(200).optional().nullable(),
  payment_method: z.string().max(100).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  transfer_to_account_id: uuidSchema.nullable().optional(),
}).refine(
  (data) => {
    if (data.type === 'transfer') {
      return data.transfer_to_account_id !== null && data.transfer_to_account_id !== undefined;
    }
    return true;
  },
  { message: 'Transfer transactions require transfer_to_account_id', path: ['transfer_to_account_id'] }
).refine(
  (data) => {
    if (data.type === 'transfer' && data.transfer_to_account_id && data.account_id) {
      return data.transfer_to_account_id !== data.account_id;
    }
    return true;
  },
  { message: 'Cannot transfer to the same account', path: ['transfer_to_account_id'] }
);

export const transactionFilterSchema = z.object({
  ...paginationSchema.shape,
  ...dateRangeSchema.shape,
  type: transactionTypeSchema.optional(),
  category_id: uuidSchema.optional(),
  account_id: uuidSchema.optional(),
  min_amount: z.coerce.number().positive().optional(),
  max_amount: z.coerce.number().positive().optional(),
  search: z.string().max(200).optional(),
  sortBy: z.enum(['transaction_date', 'amount', 'created_at']).default('transaction_date'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
}).refine(
  (data) => !data.min_amount || !data.max_amount || data.min_amount <= data.max_amount,
  { message: 'min_amount must be less than or equal to max_amount', path: ['max_amount'] }
);

// ============================================
// BUDGET SCHEMAS
// ============================================

export const budgetPeriodSchema = z.enum(['monthly', 'yearly']);

export const budgetCreateSchema = z.object({
  category_id: uuidSchema,
  amount: z.number().positive('Budget amount must be positive'),
  currency: currencySchema.default('NPR'),
  period: budgetPeriodSchema,
  start_date: z.string().date(),
  end_date: z.string().date(),
}).refine(
  (data) => data.start_date <= data.end_date,
  { message: 'start_date must be before or equal to end_date', path: ['end_date'] }
);

export const budgetUpdateSchema = z.object({
  category_id: uuidSchema.optional(),
  amount: z.number().positive().optional(),
  currency: currencySchema.optional(),
  period: budgetPeriodSchema.optional(),
  start_date: z.string().date().optional(),
  end_date: z.string().date().optional(),
}).refine(
  (data) => !data.start_date || !data.end_date || data.start_date <= data.end_date,
  { message: 'start_date must be before or equal to end_date', path: ['end_date'] }
);

export const budgetFilterSchema = z.object({
  ...paginationSchema.shape,
  category_id: uuidSchema.optional(),
  period: budgetPeriodSchema.optional(),
  is_exceeded: z.coerce.boolean().optional(),
});

// ============================================
// RECURRING TRANSACTION SCHEMAS
// ============================================

export const frequencySchema = z.enum(['daily', 'weekly', 'monthly', 'yearly']);

export const recurringCreateSchema = z.object({
  account_id: uuidSchema,
  category_id: uuidSchema.nullable().optional(),
  type: transactionTypeSchema,
  amount: z.number().positive('Amount must be positive'),
  currency: currencySchema.default('NPR'),
  description: z.string().max(500).optional().nullable(),
  frequency: frequencySchema,
  start_date: z.string().date(),
  next_due_date: z.string().date(),
  end_date: z.string().date().optional().nullable(),
  is_active: z.boolean().default(true),
}).refine(
  (data) => data.start_date <= data.next_due_date,
  { message: 'start_date must be before or equal to next_due_date', path: ['next_due_date'] }
).refine(
  (data) => !data.end_date || data.start_date <= data.end_date,
  { message: 'start_date must be before or equal to end_date', path: ['end_date'] }
);

export const recurringUpdateSchema = z.object({
  account_id: uuidSchema.optional(),
  category_id: uuidSchema.nullable().optional(),
  type: transactionTypeSchema.optional(),
  amount: z.number().positive().optional(),
  currency: currencySchema.optional(),
  description: z.string().max(500).optional().nullable(),
  frequency: frequencySchema.optional(),
  start_date: z.string().date().optional(),
  next_due_date: z.string().date().optional(),
  end_date: z.string().date().optional().nullable(),
  is_active: z.boolean().optional(),
}).refine(
  (data) => !data.start_date || !data.next_due_date || data.start_date <= data.next_due_date,
  { message: 'start_date must be before or equal to next_due_date', path: ['next_due_date'] }
).refine(
  (data) => !data.start_date || !data.end_date || data.start_date <= data.end_date,
  { message: 'start_date must be before or equal to end_date', path: ['end_date'] }
);

// ============================================
// ANALYTICS/REPORTS SCHEMAS
// ============================================

export const analyticsQuerySchema = z.object({
  ...dateRangeSchema.shape,
  currency: currencySchema.optional(),
  group_by: z.enum(['day', 'week', 'month', 'year']).default('month'),
});

export const reportQuerySchema = z.object({
  ...dateRangeSchema.shape,
  currency: currencySchema.optional(),
  category_id: uuidSchema.optional(),
  account_id: uuidSchema.optional(),
  format: z.enum(['json', 'csv']).default('json'),
});

// ============================================
// NOTIFICATION SCHEMAS
// ============================================

export const notificationUpdateSchema = z.object({
  is_read: z.boolean().optional(),
});

// ============================================
// TYPE EXPORTS
// ============================================

export type PaginationParams = z.infer<typeof paginationSchema>;
export type DateRangeParams = z.infer<typeof dateRangeSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type AccountCreateInput = z.infer<typeof accountCreateSchema>;
export type AccountUpdateInput = z.infer<typeof accountUpdateSchema>;
export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;
export type TransactionCreateInput = z.infer<typeof transactionCreateSchema>;
export type TransactionUpdateInput = z.infer<typeof transactionUpdateSchema>;
export type TransactionFilterParams = z.infer<typeof transactionFilterSchema>;
export type BudgetCreateInput = z.infer<typeof budgetCreateSchema>;
export type BudgetUpdateInput = z.infer<typeof budgetUpdateSchema>;
export type BudgetFilterParams = z.infer<typeof budgetFilterSchema>;
export type RecurringCreateInput = z.infer<typeof recurringCreateSchema>;
export type RecurringUpdateInput = z.infer<typeof recurringUpdateSchema>;
export type AnalyticsQueryParams = z.infer<typeof analyticsQuerySchema>;
export type ReportQueryParams = z.infer<typeof reportQuerySchema>;