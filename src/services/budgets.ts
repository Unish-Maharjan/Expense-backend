import { createClient } from '@/lib/supabase/server';
import { BudgetCreateInput, BudgetUpdateInput, BudgetFilterParams } from '@/lib/validations/schemas';
import { createPaginatedResponse } from '@/lib/utils/api';

export async function getBudgets(userId: string, params?: BudgetFilterParams) {
  const supabase = await createClient();
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;

  let query = supabase
    .from('budgets')
    .select(`
      *,
      categories:category_id (id, name, type, icon, color)
    `, { count: 'exact' })
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (params?.category_id) {
    query = query.eq('category_id', params.category_id);
  }

  if (params?.period) {
    query = query.eq('period', params.period);
  }

  if (params?.sortBy) {
    query = query.order(params.sortBy, { ascending: params.sortOrder === 'asc' });
  }

  const { data: budgets, error, count } = await query
    .range((page - 1) * limit, page * limit - 1);

  if (error) {
    throw error;
  }

  // Calculate usage for each budget
  const budgetsWithUsage = await Promise.all(
    (budgets ?? []).map(async (budget) => {
      const usage = await calculateBudgetUsage(userId, budget.id);
      return { ...budget, ...usage };
    })
  );

  // Filter by is_exceeded if requested
  let filteredBudgets = budgetsWithUsage;
  if (params?.is_exceeded !== undefined) {
    filteredBudgets = budgetsWithUsage.filter(b => b.is_exceeded === params.is_exceeded);
  }

  return createPaginatedResponse(filteredBudgets, count ?? 0, page, limit);
}

export async function getBudget(userId: string, budgetId: string) {
  const supabase = await createClient();

  const { data: budget, error } = await supabase
    .from('budgets')
    .select(`
      *,
      categories:category_id (id, name, type, icon, color)
    `)
    .eq('id', budgetId)
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null;
    }
    throw error;
  }

  const usage = await calculateBudgetUsage(userId, budgetId);

  return { ...budget, ...usage };
}

async function calculateBudgetUsage(userId: string, budgetId: string) {
  const supabase = await createClient();

  const { data: budget } = await supabase
    .from('budgets')
    .select('category_id, amount, start_date, end_date')
    .eq('id', budgetId)
    .eq('user_id', userId)
    .single();

  if (!budget) {
    return {
      spent_amount: 0,
      remaining_amount: 0,
      percentage_used: 0,
      is_exceeded: false,
    };
  }

  const { data: transactions } = await supabase
    .from('transactions')
    .select('amount')
    .eq('user_id', userId)
    .eq('category_id', budget.category_id)
    .eq('type', 'expense')
    .gte('transaction_date', budget.start_date)
    .lte('transaction_date', budget.end_date);

  const spent = transactions?.reduce((sum, t) => sum + Number(t.amount), 0) ?? 0;
  const budgetAmount = Number(budget.amount);

  return {
    spent_amount: spent,
    remaining_amount: Math.max(0, budgetAmount - spent),
    percentage_used: budgetAmount > 0 ? Math.round((spent / budgetAmount) * 10000) / 100 : 0,
    is_exceeded: spent > budgetAmount,
  };
}

export async function createBudget(userId: string, input: BudgetCreateInput) {
  const supabase = await createClient();

  // Validate category ownership
  const { data: category } = await supabase
    .from('categories')
    .select('id, type')
    .eq('id', input.category_id)
    .or(`user_id.eq.${userId},user_id.is.null`)
    .single();

  if (!category) {
    throw new Error('Category not found or access denied');
  }

  if (category.type !== 'expense') {
    throw new Error('Budgets can only be created for expense categories');
  }

  const { data: budget, error } = await supabase
    .from('budgets')
    .insert({ ...input, user_id: userId })
    .select(`
      *,
      categories:category_id (id, name, type, icon, color)
    `)
    .single();

  if (error) {
    throw error;
  }

  const usage = await calculateBudgetUsage(userId, budget.id);

  return { ...budget, ...usage };
}

export async function updateBudget(userId: string, budgetId: string, input: BudgetUpdateInput) {
  const supabase = await createClient();

  // Validate category ownership if changing
  if (input.category_id) {
    const { data: category } = await supabase
      .from('categories')
      .select('id, type')
      .eq('id', input.category_id)
      .or(`user_id.eq.${userId},user_id.is.null`)
      .single();

    if (!category) {
      throw new Error('Category not found or access denied');
    }

    if (category.type !== 'expense') {
      throw new Error('Budgets can only be created for expense categories');
    }
  }

  const { data: budget, error } = await supabase
    .from('budgets')
    .update(input)
    .eq('id', budgetId)
    .eq('user_id', userId)
    .select(`
      *,
      categories:category_id (id, name, type, icon, color)
    `)
    .single();

  if (error) {
    throw error;
  }

  const usage = await calculateBudgetUsage(userId, budgetId);

  return { ...budget, ...usage };
}

export async function deleteBudget(userId: string, budgetId: string) {
  const supabase = await createClient();

  const { error } = await supabase
    .from('budgets')
    .delete()
    .eq('id', budgetId)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }

  return { success: true };
}

export async function getExceededBudgets(userId: string) {
  const supabase = await createClient();

  const { data: budgets } = await supabase
    .from('budgets')
    .select(`
      *,
      categories:category_id (id, name, type, icon, color)
    `)
    .eq('user_id', userId);

  if (!budgets) return [];

  const exceededBudgets = [];

  for (const budget of budgets) {
    const usage = await calculateBudgetUsage(userId, budget.id);
    if (usage.is_exceeded) {
      exceededBudgets.push({ ...budget, ...usage });
    }
  }

  return exceededBudgets;
}

export async function getBudgetsNearLimit(userId: string, threshold: number = 80) {
  const supabase = await createClient();

  const { data: budgets } = await supabase
    .from('budgets')
    .select(`
      *,
      categories:category_id (id, name, type, icon, color)
    `)
    .eq('user_id', userId);

  if (!budgets) return [];

  const nearLimitBudgets = [];

  for (const budget of budgets) {
    const usage = await calculateBudgetUsage(userId, budget.id);
    if (usage.percentage_used >= threshold && !usage.is_exceeded) {
      nearLimitBudgets.push({ ...budget, ...usage });
    }
  }

  return nearLimitBudgets;
}

export async function checkAndCreateBudgetNotifications(userId: string) {
  const supabase = await createClient();

  // Get budgets at or above 80%
  const budgets = await getBudgetsNearLimit(userId, 80);

  for (const budget of budgets) {
    // Check if notification already exists for this budget at this threshold
    const { data: existing } = await supabase
      .from('notifications')
      .select('id')
      .eq('user_id', userId)
      .eq('type', 'budget_warning')
      .ilike('title', `%${budget.categories?.name}%`)
      .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()) // Last 24 hours
      .limit(1);

    if (existing && existing.length > 0) continue;

    let title: string;
    let message: string;

    if (budget.is_exceeded || budget.percentage_used >= 100) {
      title = `Budget Exceeded: ${budget.categories?.name}`;
      message = `You've exceeded your budget for ${budget.categories?.name}. Spent ${budget.percentage_used}% of ${budget.amount} ${budget.currency}.`;
    } else if (budget.percentage_used >= 80) {
      title = `Budget Warning: ${budget.categories?.name}`;
      message = `You've used ${budget.percentage_used}% of your budget for ${budget.categories?.name}. Remaining: ${budget.remaining_amount} ${budget.currency}.`;
    } else {
      continue;
    }

    await supabase
      .from('notifications')
      .insert({
        user_id: userId,
        title,
        message,
        type: budget.is_exceeded ? 'budget_exceeded' : 'budget_warning',
      });
  }
}