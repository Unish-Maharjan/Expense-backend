import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { transactionUpdateSchema } from '@/lib/validations/schemas';
import { getTransaction, updateTransaction, deleteTransaction } from '@/services/transactions';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);
    const { id } = await params;

    const transaction = await getTransaction(user.id, id);

    if (!transaction) {
      return new Response(JSON.stringify({ success: false, error: { code: 'NOT_FOUND', message: 'Transaction not found' } }), { status: 404 });
    }

    return successResponse(transaction);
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
    const validated = transactionUpdateSchema.parse(body);

    const transaction = await updateTransaction(user.id, id, validated);

    return successResponse(transaction, 'Transaction updated successfully');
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

    await deleteTransaction(user.id, id);

    return successResponse(null, 'Transaction deleted successfully');
  } catch (error) {
    return handleApiError(error);
  }
}