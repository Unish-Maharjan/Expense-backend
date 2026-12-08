import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { transactionFilterSchema } from '@/lib/validations/schemas';
import { searchTransactions } from '@/services/transactions';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    const { searchParams } = new URL(request.url);
    const searchTerm = searchParams.get('q');

    if (!searchTerm || searchTerm.trim().length < 2) {
      return new Response(
        JSON.stringify({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Search query must be at least 2 characters' } }),
        { status: 400 }
      );
    }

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
    });

    const result = await searchTransactions(user.id, searchTerm.trim(), params);

    return successResponse(result);
  } catch (error) {
    return handleApiError(error);
  }
}