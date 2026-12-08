import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { budgetCreateSchema, budgetFilterSchema } from '@/lib/validations/schemas';
import { getBudgets, createBudget } from '@/services/budgets';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    const { searchParams } = new URL(request.url);
    const params = budgetFilterSchema.parse({
      page: searchParams.get('page'),
      limit: searchParams.get('limit'),
      sortBy: searchParams.get('sortBy'),
      sortOrder: searchParams.get('sortOrder'),
      category_id: searchParams.get('category_id'),
      period: searchParams.get('period'),
      is_exceeded: searchParams.get('is_exceeded'),
    });

    const result = await getBudgets(user.id, params);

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
    const validated = budgetCreateSchema.parse(body);

    const budget = await createBudget(user.id, validated);

    return successResponse(budget, 'Budget created successfully', 201);
  } catch (error) {
    return handleApiError(error);
  }
}