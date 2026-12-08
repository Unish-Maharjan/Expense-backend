import { createClient } from '@/lib/supabase/server';
import { ReportQueryParams } from '@/lib/validations/schemas';

export async function generateMonthlyReport(
  userId: string,
  year: number,
  month: number
) {
  const supabase = await createClient();

  const startDate = new Date(year, month - 1, 1).toISOString().split('T')[0];
  const endDate = new Date(year, month, 0, 23, 59, 59).toISOString().split('T')[0];

  return generateReport(userId, { startDate, endDate, format: 'json' });
}

export async function generateYearlyReport(
  userId: string,
  year: number
) {
  const supabase = await createClient();

  const startDate = new Date(year, 0, 1).toISOString().split('T')[0];
  const endDate = new Date(year, 11, 31, 23, 59, 59).toISOString().split('T')[0];

  return generateReport(userId, { startDate, endDate, format: 'json' });
}

export async function generateCustomReport(
  userId: string,
  params: ReportQueryParams
) {
  return generateReport(userId, params);
}

async function generateReport(
  userId: string,
  params: { startDate: string; endDate: string; format?: 'json' | 'csv'; currency?: string; category_id?: string; account_id?: string }
) {
  const supabase = await createClient();

  const startDate = params.startDate;
  const endDate = params.endDate;
  const currency = params.currency ?? 'NPR';

  // Get all transactions for the period
  let query = supabase
    .from('transactions')
    .select(`
      id,
      type,
      amount,
      currency,
      transaction_date,
      description,
      merchant,
      payment_method,
      notes,
      accounts:account_id (name),
      categories:category_id (name)
    `)
    .eq('user_id', userId)
    .gte('transaction_date', startDate)
    .lte('transaction_date', endDate)
    .order('transaction_date', { ascending: true });

  if (currency) {
    query = query.eq('currency', currency);
  }

  if (params.category_id) {
    query = query.eq('category_id', params.category_id);
  }

  if (params.account_id) {
    query = query.eq('account_id', params.account_id);
  }

  const { data: transactions, error } = await query;

  if (error) {
    throw error;
  }

  // Calculate summary
  const summary = calculateSummary(transactions ?? [], currency);

  // Category breakdown
  const categoryBreakdown = calculateCategoryBreakdown(transactions ?? []);

  // Account summary
  const accountSummary = calculateAccountSummary(transactions ?? []);

  // Monthly breakdown if period spans multiple months
  const monthlyBreakdown = calculateMonthlyBreakdown(transactions ?? []);

  const report = {
    period: { start: startDate, end: endDate },
    currency,
    generated_at: new Date().toISOString(),
    summary,
    category_breakdown: categoryBreakdown,
    account_summary: accountSummary,
    monthly_breakdown: monthlyBreakdown,
    transactions: params.format === 'csv' ? undefined : transactions,
  } as {
    period: { start: string; end: string };
    currency: string;
    generated_at: string;
    summary: {
      total_income: number;
      total_expenses: number;
      total_transfers: number;
      net_savings: number;
      savings_rate: number;
      transaction_count: number;
      currency: string;
    };
    category_breakdown: {
      expenses: Array<{ category: unknown; total: number; count: number; percentage: number }>;
      income: Array<{ category: unknown; total: number; count: number; percentage: number }>;
    };
    account_summary: Array<{ account: unknown; total_income: number; total_expenses: number; total_transfers_out: number; net_change: number }>;
    monthly_breakdown: Array<{ month: string; income: number; expense: number; transfers: number; net: number }>;
  };

  return report;
}

function calculateSummary(
  transactions: Array<{ type: string; amount: number; currency?: string }>,
  currency: string
) {
  const totals = transactions.reduce(
    (acc, t) => {
      const amount = Number(t.amount);
      if (t.type === 'income') acc.income += amount;
      else if (t.type === 'expense') acc.expense += amount;
      else if (t.type === 'transfer') acc.transfers += amount;
      return acc;
    },
    { income: 0, expense: 0, transfers: 0 }
  );

  return {
    total_income: totals.income,
    total_expenses: totals.expense,
    total_transfers: totals.transfers,
    net_savings: totals.income - totals.expense,
    savings_rate: totals.income > 0 ? ((totals.income - totals.expense) / totals.income) * 100 : 0,
    transaction_count: transactions.length,
    currency,
  };
}

function calculateCategoryBreakdown(
  transactions: Array<{ type: string; amount: number; category_id: string | null; categories: { name: string } | null }>
) {
  const expenseByCategory = new Map<string, { total: number; count: number }>();
  const incomeByCategory = new Map<string, { total: number; count: number }>();

  transactions.forEach(t => {
    if (!t.categories) return;
    const catName = t.categories.name ?? 'Uncategorized';
    const key = catName;
    const amount = Number(t.amount);

    if (t.type === 'expense') {
      const existing = expenseByCategory.get(key);
      if (existing) {
        existing.total += amount;
        existing.count += 1;
      } else {
        expenseByCategory.set(key, { total: amount, count: 1 });
      }
    } else if (t.type === 'income') {
      const existing = incomeByCategory.get(key);
      if (existing) {
        existing.total += amount;
        existing.count += 1;
      } else {
        incomeByCategory.set(key, { total: amount, count: 1 });
      }
    }
  });

  const totalExpense = Array.from(expenseByCategory.values()).reduce((sum, c) => sum + c.total, 0);
  const totalIncome = Array.from(incomeByCategory.values()).reduce((sum, c) => sum + c.total, 0);

  return {
    expenses: Array.from(expenseByCategory.values())
      .sort((a, b) => b.total - a.total)
      .map(({ total, count }) => ({
        category: { name: '', total, count, percentage: totalExpense > 0 ? Math.round((total / totalExpense) * 10000) / 100 : 0 },
      })),
    income: Array.from(incomeByCategory.values())
      .sort((a, b) => b.total - a.total)
      .map(({ total, count }) => ({
        category: { name: '', total, count, percentage: totalIncome > 0 ? Math.round((total / totalIncome) * 10000) / 100 : 0 },
      })),
  };
}

function calculateAccountSummary(
  transactions: Array<{ type: string; amount: number; account_id: string | null; accounts: { name: string } | null }>
) {
  const accountMap = new Map<string, { income: number; expense: number; transfer_out: number }>();

  transactions.forEach(t => {
    if (!t.accounts) return;
    const accName = t.accounts.name ?? 'Uncategorized';
    const key = accName;
    const amount = Number(t.amount);

    const existing = accountMap.get(key) ?? { income: 0, expense: 0, transfer_out: 0 };

    if (t.type === 'income') existing.income += amount;
    else if (t.type === 'expense') existing.expense += amount;
    else if (t.type === 'transfer') existing.transfer_out += amount;

    accountMap.set(key, existing);
  });

  return Array.from(accountMap.values()).map(({ income, expense, transfer_out }) => ({
    account: { name: '' },
    total_income: income,
    total_expenses: expense,
    total_transfers_out: transfer_out,
    net_change: income - expense - transfer_out,
  }));
}

function calculateMonthlyBreakdown(
  transactions: Array<{ type: string; amount: number; transaction_date: string }>
) {
  const monthlyMap = new Map<string, { income: number; expense: number; transfers: number }>();

  transactions.forEach(t => {
    const date = new Date(t.transaction_date);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const existing = monthlyMap.get(key) ?? { income: 0, expense: 0, transfers: 0 };
    const amount = Number(t.amount);

    if (t.type === 'income') existing.income += amount;
    else if (t.type === 'expense') existing.expense += amount;
    else if (t.type === 'transfer') existing.transfers += amount;

    monthlyMap.set(key, existing);
  });

  return Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, values]) => ({
      month,
      income: values.income,
      expense: values.expense,
      transfers: values.transfers,
      net: values.income - values.expense,
    }));
}