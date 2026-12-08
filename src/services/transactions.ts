import { createClient } from '@/lib/supabase/server';
import { TransactionCreateInput, TransactionUpdateInput, TransactionFilterParams } from '@/lib/validations/schemas';
import { createPaginatedResponse } from '@/lib/utils/api';

export async function getTransactions(userId: string, params?: TransactionFilterParams) {
  const supabase = await createClient();
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;

  let query = supabase
    .from('transactions')
    .select(`
      *,
      accounts:account_id (id, name, account_type, currency),
      categories:category_id (id, name, type, icon, color)
    `, { count: 'exact' })
    .eq('user_id', userId)
    .order(params?.sortBy ?? 'transaction_date', { ascending: params?.sortOrder === 'asc' });

  // Apply filters
  if (params?.type) {
    query = query.eq('type', params.type);
  }

  if (params?.category_id) {
    query = query.eq('category_id', params.category_id);
  }

  if (params?.account_id) {
    query = query.eq('account_id', params.account_id);
  }

  if (params?.startDate) {
    query = query.gte('transaction_date', params.startDate);
  }

  if (params?.endDate) {
    query = query.lte('transaction_date', params.endDate);
  }

  if (params?.min_amount) {
    query = query.gte('amount', params.min_amount);
  }

  if (params?.max_amount) {
    query = query.lte('amount', params.max_amount);
  }

  if (params?.search) {
    query = query.or(`description.ilike.%${params.search}%,merchant.ilike.%${params.search}%,notes.ilike.%${params.search}%`);
  }

  const { data: transactions, error, count } = await query
    .range((page - 1) * limit, page * limit - 1);

  if (error) {
    throw error;
  }

  return createPaginatedResponse(transactions ?? [], count ?? 0, page, limit);
}

export async function getTransaction(userId: string, transactionId: string) {
  const supabase = await createClient();

  const { data: transaction, error } = await supabase
    .from('transactions')
    .select(`
      *,
      accounts:account_id (id, name, account_type, currency),
      categories:category_id (id, name, type, icon, color),
      transfer_to_account:transfer_to_account_id (id, name, account_type)
    `)
    .eq('id', transactionId)
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null;
    }
    throw error;
  }

  return transaction;
}

export async function createTransaction(userId: string, input: TransactionCreateInput) {
  const supabase = await createClient();

  // Validate account ownership
  const { data: account } = await supabase
    .from('accounts')
    .select('id, currency')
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

    // Validate category type matches transaction type
    if ((input.type === 'income' && category.type !== 'income') ||
        (input.type === 'expense' && category.type !== 'expense')) {
      throw new Error(`Category type (${category.type}) does not match transaction type (${input.type})`);
    }
  }

  // Validate transfer target account
  if (input.type === 'transfer' && input.transfer_to_account_id) {
    const { data: targetAccount } = await supabase
      .from('accounts')
      .select('id')
      .eq('id', input.transfer_to_account_id)
      .eq('user_id', userId)
      .single();

    if (!targetAccount) {
      throw new Error('Transfer target account not found or access denied');
    }
  }

  // Use the account's currency if not specified
  const currency = input.currency || account.currency;

  const { data: transaction, error } = await supabase
    .from('transactions')
    .insert({
      ...input,
      user_id: userId,
      currency,
    })
    .select(`
      *,
      accounts:account_id (id, name, account_type, currency),
      categories:category_id (id, name, type, icon, color),
      transfer_to_account:transfer_to_account_id (id, name, account_type)
    `)
    .single();

  if (error) {
    throw error;
  }

  // If this is a transfer, create the corresponding incoming transaction
  if (input.type === 'transfer' && input.transfer_to_account_id) {
    await createTransferCounterpart(supabase, userId, transaction, input.transfer_to_account_id);
  }

  return transaction;
}

async function createTransferCounterpart(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  originalTransaction: unknown,
  targetAccountId: string
) {
  const tx = originalTransaction as { id: string; amount: number; currency: string; transaction_date: string; description: string | null };

  // Get target account currency
  const { data: targetAccount } = await supabase
    .from('accounts')
    .select('currency')
    .eq('id', targetAccountId)
    .single();

  if (!targetAccount) return;

  // Create the incoming transfer transaction
  await supabase
    .from('transactions')
    .insert({
      user_id: userId,
      account_id: targetAccountId,
      category_id: null,
      type: 'transfer',
      amount: tx.amount,
      currency: targetAccount.currency,
      transaction_date: tx.transaction_date,
      description: tx.description ? `Transfer from: ${tx.description}` : 'Incoming transfer',
      transfer_to_account_id: (originalTransaction as { account_id: string }).account_id,
      recurring_transaction_id: null,
    });
}

export async function updateTransaction(userId: string, transactionId: string, input: TransactionUpdateInput) {
  const supabase = await createClient();

  // Get existing transaction
  const { data: existing } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', transactionId)
    .eq('user_id', userId)
    .single();

  if (!existing) {
    throw new Error('Transaction not found');
  }

  // Validate account ownership if changing account
  if (input.account_id) {
    const { data: account } = await supabase
      .from('accounts')
      .select('id, currency')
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

    const txType = input.type ?? existing.type;
    if ((txType === 'income' && category.type !== 'income') ||
        (txType === 'expense' && category.type !== 'expense')) {
      throw new Error(`Category type (${category.type}) does not match transaction type (${txType})`);
    }
  }

  // Validate transfer target
  const newType = input.type ?? existing.type;
  const newTransferToAccountId = input.transfer_to_account_id ?? existing.transfer_to_account_id;
  const newAccountId = input.account_id ?? existing.account_id;

  if (newType === 'transfer') {
    if (!newTransferToAccountId) {
      throw new Error('Transfer transactions require transfer_to_account_id');
    }
    if (newTransferToAccountId === newAccountId) {
      throw new Error('Cannot transfer to the same account');
    }

    const { data: targetAccount } = await supabase
      .from('accounts')
      .select('id')
      .eq('id', newTransferToAccountId)
      .eq('user_id', userId)
      .single();

    if (!targetAccount) {
      throw new Error('Transfer target account not found or access denied');
    }
  } else if (newTransferToAccountId) {
    throw new Error('Non-transfer transactions cannot have transfer_to_account_id');
  }

  const { data: transaction, error } = await supabase
    .from('transactions')
    .update(input)
    .eq('id', transactionId)
    .eq('user_id', userId)
    .select(`
      *,
      accounts:account_id (id, name, account_type, currency),
      categories:category_id (id, name, type, icon, color),
      transfer_to_account:transfer_to_account_id (id, name, account_type)
    `)
    .single();

  if (error) {
    throw error;
  }

  // TODO: Handle transfer counterpart updates if needed

  return transaction;
}

export async function deleteTransaction(userId: string, transactionId: string) {
  const supabase = await createClient();

  // Get existing transaction to handle transfer counterpart
  const { data: existing } = await supabase
    .from('transactions')
    .select('type, transfer_to_account_id')
    .eq('id', transactionId)
    .eq('user_id', userId)
    .single();

  if (!existing) {
    throw new Error('Transaction not found');
  }

  // If this is a transfer, also delete the counterpart
  if (existing.type === 'transfer' && existing.transfer_to_account_id) {
    await supabase
      .from('transactions')
      .delete()
      .eq('transfer_to_account_id', transactionId)
      .eq('user_id', userId);
  }

  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', transactionId)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }

  return { success: true };
}

export async function getTransactionSummary(
  userId: string,
  startDate?: string,
  endDate?: string,
  currency?: string
) {
  const supabase = await createClient();

  let query = supabase
    .from('transactions')
    .select('type, amount, currency')
    .eq('user_id', userId);

  if (startDate) {
    query = query.gte('transaction_date', startDate);
  }
  if (endDate) {
    query = query.lte('transaction_date', endDate);
  }
  if (currency) {
    query = query.eq('currency', currency);
  }

  const { data: transactions, error } = await query;

  if (error) {
    throw error;
  }

  const summary = {
    income: 0,
    expense: 0,
    transfer_out: 0,
    transfer_in: 0,
    net: 0,
    transaction_count: transactions?.length ?? 0,
  };

  transactions?.forEach(t => {
    const amount = Number(t.amount);
    switch (t.type) {
      case 'income':
        summary.income += amount;
        break;
      case 'expense':
        summary.expense += amount;
        break;
      case 'transfer':
        // For the source account, it's outgoing
        // We'd need to check which account to determine direction
        summary.transfer_out += amount;
        break;
    }
  });

  summary.net = summary.income - summary.expense;

  return summary;
}

export async function searchTransactions(
  userId: string,
  searchTerm: string,
  params?: TransactionFilterParams
) {
  const supabase = await createClient();
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;

  let query = supabase
    .from('transactions')
    .select(`
      *,
      accounts:account_id (id, name, account_type),
      categories:category_id (id, name, type, icon, color)
    `, { count: 'exact' })
    .eq('user_id', userId)
    .or(`description.ilike.%${searchTerm}%,merchant.ilike.%${searchTerm}%,notes.ilike.%${searchTerm}%`)
    .order('transaction_date', { ascending: false });

  const { data: transactions, error, count } = await query
    .range((page - 1) * limit, page * limit - 1);

  if (error) {
    throw error;
  }

  return createPaginatedResponse(transactions ?? [], count ?? 0, page, limit);
}