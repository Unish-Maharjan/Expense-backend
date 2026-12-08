import { createClient } from '@/lib/supabase/server';
import { RecurringCreateInput, RecurringUpdateInput, PaginationParams } from '@/lib/validations/schemas';
import { createPaginatedResponse } from '@/lib/utils/api';

export async function getRecurringTransactions(userId: string, params?: PaginationParams) {
  const supabase = await createClient();
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;

  let query = supabase
    .from('recurring_transactions')
    .select(`
      *,
      accounts:account_id (id, name, account_type),
      categories:category_id (id, name, type, icon, color)
    `, { count: 'exact' })
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (params?.sortBy) {
    query = query.order(params.sortBy, { ascending: params.sortOrder === 'asc' });
  }

  const { data: recurring, error, count } = await query
    .range((page - 1) * limit, page * limit - 1);

  if (error) {
    throw error;
  }

  return createPaginatedResponse(recurring ?? [], count ?? 0, page, limit);
}

export async function getRecurringTransaction(userId: string, recurringId: string) {
  const supabase = await createClient();

  const { data: recurring, error } = await supabase
    .from('recurring_transactions')
    .select(`
      *,
      accounts:account_id (id, name, account_type),
      categories:category_id (id, name, type, icon, color)
    `)
    .eq('id', recurringId)
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null;
    }
    throw error;
  }

  return recurring;
}

export async function createRecurringTransaction(userId: string, input: RecurringCreateInput) {
  const supabase = await createClient();

  // Validate account ownership
  const { data: account } = await supabase
    .from('accounts')
    .select('id')
    .eq('id', input.account_id)
    .eq('user_id', userId)
    .single();

  if (!account) {
    throw new Error('Account not found or access denied');
  }

  // Validate category if provided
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

    if ((input.type === 'income' && category.type !== 'income') ||
        (input.type === 'expense' && category.type !== 'expense')) {
      throw new Error(`Category type (${category.type}) does not match transaction type (${input.type})`);
    }
  }

  const { data: recurring, error } = await supabase
    .from('recurring_transactions')
    .insert({ ...input, user_id: userId })
    .select(`
      *,
      accounts:account_id (id, name, account_type),
      categories:category_id (id, name, type, icon, color)
    `)
    .single();

  if (error) {
    throw error;
  }

  return recurring;
}

export async function updateRecurringTransaction(userId: string, recurringId: string, input: RecurringUpdateInput) {
  const supabase = await createClient();

  // Validate account ownership if changing
  if (input.account_id) {
    const { data: account } = await supabase
      .from('accounts')
      .select('id')
      .eq('id', input.account_id)
      .eq('user_id', userId)
      .single();

    if (!account) {
      throw new Error('Account not found or access denied');
    }
  }

  // Validate category if changing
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

    const txType = input.type ?? (await supabase
      .from('recurring_transactions')
      .select('type')
      .eq('id', recurringId)
      .single()).data?.type;

    if (txType && ((txType === 'income' && category.type !== 'income') ||
        (txType === 'expense' && category.type !== 'expense'))) {
      throw new Error(`Category type (${category.type}) does not match transaction type (${txType})`);
    }
  }

  const { data: recurring, error } = await supabase
    .from('recurring_transactions')
    .update(input)
    .eq('id', recurringId)
    .eq('user_id', userId)
    .select(`
      *,
      accounts:account_id (id, name, account_type),
      categories:category_id (id, name, type, icon, color)
    `)
    .single();

  if (error) {
    throw error;
  }

  return recurring;
}

export async function deleteRecurringTransaction(userId: string, recurringId: string) {
  const supabase = await createClient();

  const { error } = await supabase
    .from('recurring_transactions')
    .delete()
    .eq('id', recurringId)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }

  return { success: true };
}

export async function pauseRecurringTransaction(userId: string, recurringId: string) {
  const supabase = await createClient();

  const { data: recurring, error } = await supabase
    .from('recurring_transactions')
    .update({ is_active: false })
    .eq('id', recurringId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return recurring;
}

export async function resumeRecurringTransaction(userId: string, recurringId: string) {
  const supabase = await createClient();

  // Verify the recurring transaction is not past its end date
  const { data: existing } = await supabase
    .from('recurring_transactions')
    .select('end_date')
    .eq('id', recurringId)
    .eq('user_id', userId)
    .single();

  if (!existing) {
    throw new Error('Recurring transaction not found');
  }

  if (existing.end_date && new Date(existing.end_date) < new Date()) {
    throw new Error('Cannot resume a recurring transaction that has ended');
  }

  const { data: recurring, error } = await supabase
    .from('recurring_transactions')
    .update({ is_active: true })
    .eq('id', recurringId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return recurring;
}

export async function getDueRecurringTransactions() {
  const supabase = await createClient();

  const { data: recurring, error } = await supabase
    .from('recurring_transactions')
    .select('*')
    .eq('is_active', true)
    .lte('next_due_date', new Date().toISOString().split('T')[0]);

  if (error) {
    throw error;
  }

  return recurring ?? [];
}

// This function should be called by a scheduled job (cron)
// It's idempotent - running multiple times won't create duplicate transactions
export async function processRecurringTransactions(cronSecret: string) {
  const supabase = await createClient();

  const { data: count, error } = await supabase
    .rpc('generate_recurring_transactions', { p_cron_secret: cronSecret });

  if (error) {
    throw error;
  }

  return { generated_count: count };
}

export async function getRecurringTransactionHistory(userId: string, recurringId: string, params?: PaginationParams) {
  const supabase = await createClient();
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;

  // Verify ownership
  const { data: recurring } = await supabase
    .from('recurring_transactions')
    .select('id')
    .eq('id', recurringId)
    .eq('user_id', userId)
    .single();

  if (!recurring) {
    throw new Error('Recurring transaction not found');
  }

  let query = supabase
    .from('transactions')
    .select(`
      *,
      accounts:account_id (id, name, account_type)
    `, { count: 'exact' })
    .eq('recurring_transaction_id', recurringId)
    .order('transaction_date', { ascending: false });

  const { data: transactions, error, count } = await query
    .range((page - 1) * limit, page * limit - 1);

  if (error) {
    throw error;
  }

  return createPaginatedResponse(transactions ?? [], count ?? 0, page, limit);
}