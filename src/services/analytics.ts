import { createClient } from '@/lib/supabase/server';
import { AnalyticsQueryParams } from '@/lib/validations/schemas';

export async function getDashboardOverview(
  userId: string,
  params?: AnalyticsQueryParams
) {
  const supabase = await createClient();

  const startDate = params?.startDate ?? getMonthStart(new Date()).toISOString().split('T')[0];
  const endDate = params?.endDate ?? getMonthEnd(new Date()).toISOString().split('T')[0];
  const currency = params?.currency ?? 'NPR';

  // Get current period transactions
  const { data: currentTransactions } = await supabase
    .from('transactions')
    .select('type, amount, currency')
    .eq('user_id', userId)
    .gte('transaction_date', startDate)
    .lte('transaction_date', endDate);

  // Get previous period transactions for comparison
  const periodStart = new Date(startDate);
  const periodEnd = new Date(endDate);
  const diffDays = Math.ceil((periodEnd.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24));

  const prevStart = new Date(periodStart);
  prevStart.setDate(prevStart.getDate() - diffDays - 1);
  const prevEnd = new Date(periodStart);
  prevEnd.setDate(prevEnd.getDate() - 1);

  const prevStartStr = prevStart.toISOString().split('T')[0];
  const prevEndStr = prevEnd.toISOString().split('T')[0];

  const { data: prevTransactions } = await supabase
    .from('transactions')
    .select('type, amount')
    .eq('user_id', userId)
    .gte('transaction_date', prevStartStr)
    .lte('transaction_date', prevEndStr);

  // Calculate totals
  const current = calculateTotals(currentTransactions ?? []);
  const previous = calculateTotals(prevTransactions ?? []);

  // Get account balances
  const { data: accounts } = await supabase
    .from('accounts')
    .select('id, name, account_type, currency, opening_balance')
    .eq('user_id', userId)
    .eq('is_active', true);

  const accountBalances = await Promise.all(
    (accounts ?? []).map(async (account) => {
      const { data: balance } = await supabase.rpc('get_account_balance', { account_id: account.id });
      return {
        ...account,
        current_balance: balance ?? account.opening_balance,
      };
    })
  );

  const totalBalance = accountBalances.reduce((sum, a) => sum + Number(a.current_balance), 0);

  // Calculate savings rate
  const savingsRate = current.income > 0 ? ((current.income - current.expense) / current.income) * 100 : 0;

  // Get highest spending category
  const categorySpending = await getCategorySpending(userId, startDate, endDate, currency);
  const highestCategory = categorySpending.length > 0 ? categorySpending[0] : null;

  // Get daily trends for current period
  const dailyTrends = await getDailyTrends(userId, startDate, endDate, currency);

  return {
    period: { start: startDate, end: endDate },
    currency,
    totals: {
      income: current.income,
      expense: current.expense,
      balance: current.income - current.expense,
      savings_rate: Math.round(savingsRate * 100) / 100,
    },
    comparison: {
      income_change: previous.income > 0 ? Math.round(((current.income - previous.income) / previous.income) * 10000) / 100 : 0,
      expense_change: previous.expense > 0 ? Math.round(((current.expense - previous.expense) / previous.expense) * 10000) / 100 : 0,
    },
    accounts: accountBalances,
    total_balance: totalBalance,
    highest_spending_category: highestCategory ? { name: highestCategory.category_name, total: highestCategory.total_spent } : null,
    daily_trends,
  };
}

function calculateTotals(transactions: Array<{ type: string; amount: number }>) {
  return transactions.reduce(
    (acc, t) => {
      const amount = Number(t.amount);
      if (t.type === 'income') acc.income += amount;
      else if (t.type === 'expense') acc.expense += amount;
      return acc;
    },
    { income: 0, expense: 0 }
  );
}

async function getCategorySpending(
  userId: string,
  startDate: string,
  endDate: string,
  currency: string
) {
  const supabase = await createClient();

  const { data: transactions } = await supabase
    .from('transactions')
    .select('amount, category_id, categories:category_id (id, name, type, icon, color)')
    .eq('user_id', userId)
    .eq('currency', currency)
    .eq('type', 'expense')
    .gte('transaction_date', startDate)
    .lte('transaction_date', endDate);

  const categoryMap = new Map<string, { total: number }>();

  transactions?.forEach(t => {
    if (!t.categories) return;
    const catId = t.categories.id;
    const existing = categoryMap.get(catId);
    const amount = Number(t.amount);
    if (existing) {
      existing.total += amount;
    } else {
      categoryMap.set(catId, { total: amount });
    }
  });

  const total = Array.from(categoryMap.values()).reduce((sum, c) => sum + c.total, 0);

  return Array.from(categoryMap.entries())
    .sort((a, b) => b[1].total - a[1].total)
    .map(([categoryId, { total }]) => ({
      category_id: categoryId,
      total_spent: total,
    }));
}

async function getDailyTrends(
  userId: string,
  startDate: string,
  endDate: string,
  currency: string
) {
  const supabase = await createClient();

  const { data: transactions } = await supabase
    .from('transactions')
    .select('transaction_date, type, amount')
    .eq('user_id', userId)
    .eq('currency', currency)
    .gte('transaction_date', startDate)
    .lte('transaction_date', endDate);

  const dailyMap = new Map<string, { income: number; expense: number }>();

  transactions?.forEach(t => {
    const date = t.transaction_date;
    const existing = dailyMap.get(date) ?? { income: 0, expense: 0 };
    const amount = Number(t.amount);
    if (t.type === 'income') existing.income += amount;
    else if (t.type === 'expense') existing.expense += amount;
    dailyMap.set(date, existing);
  });

  return Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, values]) => ({ date, ...values }));
}

export async function getSpendingTrends(
  userId: string,
  params?: AnalyticsQueryParams
) {
  const supabase = await createClient();

  const startDate = params?.startDate ?? getYearStart(new Date()).toISOString().split('T')[0];
  const endDate = params?.endDate ?? getYearEnd(new Date()).toISOString().split('T')[0];
  const currency = params?.currency ?? 'NPR';
  const groupBy = params?.group_by ?? 'month';

  const { data: transactions } = await supabase
    .from('transactions')
    .select('transaction_date, type, amount')
    .eq('user_id', userId)
    .eq('currency', currency)
    .gte('transaction_date', startDate)
    .lte('transaction_date', endDate);

  const grouped = groupTransactionsByPeriod(transactions ?? [], groupBy);

  return {
    period: { start: startDate, end: endDate },
    currency,
    group_by: groupBy,
    data: grouped,
  };
}

export async function getCategoryBreakdown(
  userId: string,
  params?: AnalyticsQueryParams
) {
  const supabase = await createClient();

  const startDate = params?.startDate ?? getMonthStart(new Date()).toISOString().split('T')[0];
  const endDate = params?.endDate ?? getMonthEnd(new Date()).toISOString().split('T')[0];
  const currency = params?.currency ?? 'NPR';

  const [expenseBreakdown, incomeBreakdown] = await Promise.all([
    getCategoryBreakdownByType(userId, 'expense', startDate, endDate, currency),
    getCategoryBreakdownByType(userId, 'income', startDate, endDate, currency),
  ]);

  return {
    period: { start: startDate, end: endDate },
    currency,
    expenses: expenseBreakdown,
    income: incomeBreakdown,
  };
}

export async function getIncomeVsExpense(
  userId: string,
  params?: AnalyticsQueryParams
) {
  const supabase = await createClient();

  const startDate = params?.startDate ?? getYearStart(new Date()).toISOString().split('T')[0];
  const endDate = params?.endDate ?? getYearEnd(new Date()).toISOString().split('T')[0];
  const currency = params?.currency ?? 'NPR';
  const groupBy = params?.group_by ?? 'month';

  const { data: transactions } = await supabase
    .from('transactions')
    .select('transaction_date, type, amount')
    .eq('user_id', userId)
    .eq('currency', currency)
    .gte('transaction_date', startDate)
    .lte('transaction_date', endDate);

  const grouped = groupTransactionsByPeriod(transactions ?? [], groupBy);

  return {
    period: { start: startDate, end: endDate },
    currency,
    group_by: groupBy,
    data: grouped,
  };
}

function getCategoryBreakdownByType(
  userId: string,
  type: 'income' | 'expense',
  startDate: string,
  endDate: string,
  currency: string
) {
  const supabase = await createClient();

  const { data: transactions } = await supabase
    .from('transactions')
    .select('amount, category_id, categories:category_id (id, name, type, icon, color)')
    .eq('user_id', userId)
    .eq('currency', currency)
    .eq('type', type)
    .gte('transaction_date', startDate)
    .lte('transaction_date', endDate);

  const categoryMap = new Map<string, { total: number; count: number }>();

  transactions?.forEach(t => {
    if (!t.categories) return;
    const catId = t.categories.id;
    const existing = categoryMap.get(catId);
    const amount = Number(t.amount);
    if (existing) {
      existing.total += amount;
      existing.count += 1;
    } else {
      categoryMap.set(catId, { total: amount, count: 1 });
    }
  });

  const total = Array.from(categoryMap.values()).reduce((sum, c) => sum + c.total, 0);

  return Array.from(categoryMap.values())
    .sort((a, b) => b.total - a.total)
    .map(({ total, count }) => ({
      total,
      count,
      percentage: total > 0 ? Math.round((total / total) * 10000) / 100 : 0,
    }));
}

function getMonthStart(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function getMonthEnd(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}

function getYearStart(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), 0, 1);
}

function getYearEnd(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), 11, 31, 23, 59, 59, 999);
}