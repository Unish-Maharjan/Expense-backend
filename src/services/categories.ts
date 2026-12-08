import { createClient } from '@/lib/supabase/server';
import { CategoryCreateInput, CategoryUpdateInput, PaginationParams } from '@/lib/validations/schemas';
import { createPaginatedResponse } from '@/lib/utils/api';

export async function getCategories(userId: string, params?: PaginationParams & { type?: 'income' | 'expense' }) {
  const supabase = await createClient();
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 50;

  let query = supabase
    .from('categories')
    .select('*', { count: 'exact' })
    .or(`user_id.eq.${userId},user_id.is.null`)
    .order('is_default', { ascending: false })
    .order('name', { ascending: true });

  if (params?.type) {
    query = query.eq('type', params.type);
  }

  if (params?.sortBy) {
    query = query.order(params.sortBy, { ascending: params.sortOrder === 'asc' });
  }

  const { data: categories, error, count } = await query
    .range((page - 1) * limit, page * limit - 1);

  if (error) {
    throw error;
  }

  return createPaginatedResponse(categories ?? [], count ?? 0, page, limit);
}

export async function getCategory(userId: string, categoryId: string) {
  const supabase = await createClient();

  const { data: category, error } = await supabase
    .from('categories')
    .select('*')
    .eq('id', categoryId)
    .or(`user_id.eq.${userId},user_id.is.null`)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null;
    }
    throw error;
  }

  return category;
}

export async function createCategory(userId: string, input: CategoryCreateInput) {
  const supabase = await createClient();

  const { data: category, error } = await supabase
    .from('categories')
    .insert({ ...input, user_id: userId, is_default: false })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return category;
}

export async function updateCategory(userId: string, categoryId: string, input: CategoryUpdateInput) {
  const supabase = await createClient();

  // First verify the category belongs to the user and is not a default category
  const { data: existing } = await supabase
    .from('categories')
    .select('is_default, user_id')
    .eq('id', categoryId)
    .single();

  if (!existing) {
    throw new Error('Category not found');
  }

  if (existing.is_default) {
    throw new Error('Cannot modify default system categories');
  }

  if (existing.user_id !== userId) {
    throw new Error('Cannot modify categories owned by other users');
  }

  const { data: category, error } = await supabase
    .from('categories')
    .update(input)
    .eq('id', categoryId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return category;
}

export async function deleteCategory(userId: string, categoryId: string) {
  const supabase = await createClient();

  // Verify category ownership and not default
  const { data: existing } = await supabase
    .from('categories')
    .select('is_default, user_id')
    .eq('id', categoryId)
    .single();

  if (!existing) {
    throw new Error('Category not found');
  }

  if (existing.is_default) {
    throw new Error('Cannot delete default system categories');
  }

  if (existing.user_id !== userId) {
    throw new Error('Cannot delete categories owned by other users');
  }

  // Check if category has transactions
  const { count: transactionCount } = await supabase
    .from('transactions')
    .select('*', { count: 'exact', head: true })
    .eq('category_id', categoryId);

  if (transactionCount && transactionCount > 0) {
    throw new Error('Cannot delete category with existing transactions. Reassign transactions first.');
  }

  // Check if category has budgets
  const { count: budgetCount } = await supabase
    .from('budgets')
    .select('*', { count: 'exact', head: true })
    .eq('category_id', categoryId);

  if (budgetCount && budgetCount > 0) {
    throw new Error('Cannot delete category with existing budgets. Delete budgets first.');
  }

  // Check if category has recurring transactions
  const { count: recurringCount } = await supabase
    .from('recurring_transactions')
    .select('*', { count: 'exact', head: true })
    .eq('category_id', categoryId);

  if (recurringCount && recurringCount > 0) {
    throw new Error('Cannot delete category with existing recurring transactions. Update recurring transactions first.');
  }

  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('id', categoryId)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }

  return { success: true };
}

export async function getCategorySpending(
  userId: string,
  categoryId: string,
  startDate?: string,
  endDate?: string
) {
  const supabase = await createClient();

  let query = supabase
    .from('transactions')
    .select('amount')
    .eq('user_id', userId)
    .eq('category_id', categoryId)
    .eq('type', 'expense');

  if (startDate) {
    query = query.gte('transaction_date', startDate);
  }
  if (endDate) {
    query = query.lte('transaction_date', endDate);
  }

  const { data: transactions, error } = await query;

  if (error) {
    throw error;
  }

  const total = transactions?.reduce((sum, t) => sum + Number(t.amount), 0) ?? 0;

  return {
    category_id: categoryId,
    total_spent: total,
    transaction_count: transactions?.length ?? 0,
    currency: 'NPR', // Would be better to get from category or user profile
  };
}

export async function getCategoryTransactionHistory(
  userId: string,
  categoryId: string,
  params?: PaginationParams
) {
  const supabase = await createClient();
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;

  let query = supabase
    .from('transactions')
    .select(`
      *,
      accounts:account_id (id, name, account_type)
    `, { count: 'exact' })
    .eq('user_id', userId)
    .eq('category_id', categoryId)
    .order('transaction_date', { ascending: false });

  if (params?.sortBy) {
    query = query.order(params.sortBy, { ascending: params.sortOrder === 'asc' });
  }

  const { data: transactions, error, count } = await query
    .range((page - 1) * limit, page * limit - 1);

  if (error) {
    throw error;
  }

  return createPaginatedResponse(transactions ?? [], count ?? 0, page, limit);
}