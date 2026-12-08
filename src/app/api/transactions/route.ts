import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { transactionCreateSchema, transactionFilterSchema } from '@/lib/validations/schemas';
import { getTransactions, createTransaction } from '@/services/transactions';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    const { searchParams } = new URL(request.url);
    const params = transactionFilterSchema.parse({
      page: searchParams.get('page'),
      limit: searchParams.get('limit'),
      sortBy: searchParams.get('sortBy'),
      sortOrder: searchParams.get('sortOrder'),
      type: searchParams.get('type'),
      category_id: searchParams.get('category_id'),
      account_id: searchParams.get('account_id'),
      startDate: searchParams.get('startDate'),
      endDate: searchParams.get('endDate'),
      min_amount: searchParams.get('min_amount'),
      max_amount: searchParams.get('max_amount'),
      search: searchParams.get('search'),
    });

    const result = await getTransactions(user.id, params);

    return successResponse(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    const body = await request.json();
    const validated = transactionCreateSchema.parse(body);

    const transaction = await createTransaction(user.id, validated);

    return successResponse(transaction, 'Transaction created successfully', 201);
  } catch (error) {
    return handleApiError(error);
  }
}