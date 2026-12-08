import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createClient } from '@/lib/supabase/server';
import { getAccounts, createAccount, getAccount, updateAccount } from '@/services/accounts';

describe('Accounts Service', () => {
  const mockUserId = 'test-user-123';

  beforeEach(async () => {
    const supabase = await createClient();
  });

  afterEach(async () => {
    // Clean up created accounts
  });

  it('should get accounts for user', async () => {
    const result = await getAccounts(mockUserId);
    expect(result.data).toBeDefined();
    expect(result.pagination.total).toBeDefined();
  });

  it('should create account', async () => {
    const newAccount = await createAccount(mockUserId, {
      name: 'Checking Account',
      account_type: 'cash',
      opening_balance: 1000,
      currency: 'NPR',
    });
    expect(newAccount.name).toBe('Checking Account');
    expect(newAccount.opening_balance).toBe(1000);
  });

  it('should get account balance', async () => {
    const account = await createAccount(mockUserId, {
      name: 'Test Account',
      account_type: 'cash',
      opening_balance: 500,
    });
    const balance = await getAccountBalance(mockUserId, account.id);
    expect(balance.current_balance).toBeGreaterThanOrEqual(balance.opening_balance);
  });
});