import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { budgetUpdateSchema } from '@/lib/validations/schemas';
import { getBudget, updateBudget, deleteBudget } from '@/services/budgets';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);
    const { id } = await params;

    const budget = await getBudget(user.id, id);

    if (!budget) {
      return new Response(JSON.stringify({ success: false, error: { code: 'NOT_FOUND', message: 'Budget not found' } }), { status: 404 });
    }

    return successResponse(budget);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);
    const { id } = await params;

    const body = await request.json();
    const validated = budgetUpdateSchema.parse(body);

    const budget = await updateBudget(user.id, id, validated);

    return successResponse(budget, 'Budget updated successfully');
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);
    const { id } = await params;

    await deleteBudget(user.id, id);

    return successResponse(null, 'Budget deleted successfully');
  } catch (error) {
    return handleApiError(error);
  }
}