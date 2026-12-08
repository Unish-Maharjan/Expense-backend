import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser, getUserProfile } from '@/lib/utils/api';
import { accountCreateSchema, paginationSchema } from '@/lib/validations/schemas';
import { getAccounts, createAccount } from '@/services/accounts';
import { handleApiError, successResponse, errorResponse } from '@/lib/utils/api';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    const { searchParams } = new URL(request.url);
    const params = paginationSchema.parse({
      page: searchParams.get('page'),
      limit: searchParams.get('limit'),
      sortBy: searchParams.get('sortBy'),
      sortOrder: searchParams.get('sortOrder'),
    });

    const result = await getAccounts(user.id, params);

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
    const validated = accountCreateSchema.parse(body);

    const account = await createAccount(user.id, validated);

    return successResponse(account, 'Account created successfully', 201);
  } catch (error) {
    return handleApiError(error);
  }
}