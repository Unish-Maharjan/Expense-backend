import { createClient } from '@/lib/supabase/server';
import { AccountCreateInput, AccountUpdateInput, PaginationParams } from '@/lib/validations/schemas';
import { createPaginatedResponse } from '@/lib/utils/api';

export async function getAccounts(userId: string, params?: PaginationParams) {
  const supabase = await createClient();
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;

  let query = supabase
    .from('accounts')
    .select('*', { count: 'exact' })
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (params?.sortBy) {
    query = query.order(params.sortBy, { ascending: params.sortOrder === 'asc' });
  }

  const { data: accounts, error, count } = await query
    .range((page - 1) * limit, page * limit - 1);

  if (error) {
    throw error;
  }

  return createPaginatedResponse(accounts ?? [], count ?? 0, page, limit);
}

export async function getAccount(userId: string, accountId: string) {
  const supabase = await createClient();

  const { data: account, error } = await supabase
    .from('accounts')
    .select('*')
    .eq('id', accountId)
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null;
    }
    throw error;
  }

  return account;
}

export async function createAccount(userId: string, input: AccountCreateInput) {
  const supabase = await createClient();

  const { data: account, error } = await supabase
    .from('accounts')
    .insert({ ...input, user_id: userId })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return account;
}

export async function updateAccount(userId: string, accountId: string, input: AccountUpdateInput) {
  const supabase = await createClient();

  const { data: account, error } = await supabase
    .from('accounts')
    .update(input)
    .eq('id', accountId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return account;
}

export async function deleteAccount(userId: string, accountId: string) {
  const supabase = await createClient();

  // Check if account has transactions
  const { count: transactionCount } = await supabase
    .from('transactions')
    .select('*', { count: 'exact', head: true })
    .eq('account_id', accountId);

  if (transactionCount && transactionCount > 0) {
    throw new Error('Cannot delete account with existing transactions. Consider deactivating instead.');
  }

  const { error } = await supabase
    .from('accounts')
    .delete()
    .eq('id', accountId)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }

  return { success: true };
}

export async function getAccountBalance(userId: string, accountId: string) {
  const supabase = await createClient();

  // Verify account ownership first
  const { data: account, error: accountError } = await supabase
    .from('accounts')
    .select('id, opening_balance, currency')
    .eq('id', accountId)
    .eq('user_id', userId)
    .single();

  if (accountError || !account) {
    throw new Error('Account not found');
  }

  // Calculate balance using the database function
  const { data: balance, error } = await supabase
    .rpc('get_account_balance', { account_id: accountId });

  if (error) {
    throw error;
  }

  return {
    account_id: accountId,
    currency: account.currency,
    opening_balance: account.opening_balance,
    current_balance: balance ?? account.opening_balance,
  };
}

export async function getAccountTransactionHistory(
  userId: string,
  accountId: string,
  params?: PaginationParams
) {
  const supabase = await createClient();
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;

  // Verify account ownership
  const { data: account } = await supabase
    .from('accounts')
    .select('id')
    .eq('id', accountId)
    .eq('user_id', userId)
    .single();

  if (!account) {
    throw new Error('Account not found');
  }

  let query = supabase
    .from('transactions')
    .select(`
      *,
      categories:category_id (id, name, type, icon, color)
    `, { count: 'exact' })
    .eq('account_id', accountId)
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