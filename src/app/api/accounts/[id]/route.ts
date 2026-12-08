import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { accountUpdateSchema } from '@/lib/validations/schemas';
import { getAccount, updateAccount, deleteAccount } from '@/services/accounts';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);
    const { id } = await params;

    const account = await getAccount(user.id, id);

    if (!account) {
      return new Response(JSON.stringify({ success: false, error: { code: 'NOT_FOUND', message: 'Account not found' } }), { status: 404 });
    }

    return successResponse(account);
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
    const validated = accountUpdateSchema.parse(body);

    const account = await updateAccount(user.id, id, validated);

    return successResponse(account, 'Account updated successfully');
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

    await deleteAccount(user.id, id);

    return successResponse(null, 'Account deleted successfully');
  } catch (error) {
    return handleApiError(error);
  }
}