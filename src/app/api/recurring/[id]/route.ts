import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { RecurringUpdateInput } from '@/lib/validations/schemas';
import { updateRecurringTransaction, deleteRecurringTransaction, pauseRecurringTransaction, resumeRecurringTransaction } from '@/services/recurring';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);
    const { id } = await params;

    const recurring = await getRecurringTransaction(user.id, id);

    if (!recurring) {
      return new Response(JSON.stringify({ success: false, error: { code: 'NOT_FOUND', message: 'Recurring transaction not found' } }), { status: 404 });
    }

    return successResponse(recurring);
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
    const validated = RecurringUpdateInput.parse(body);

    const recurring = await updateRecurringTransaction(user.id, id, validated);

    return successResponse(recurring, 'Recurring transaction updated successfully');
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

    await deleteRecurringTransaction(user.id, id);

    return successResponse(null, 'Recurring transaction deleted successfully');
  } catch (error) {
    return handleApiError(error);
  }
}