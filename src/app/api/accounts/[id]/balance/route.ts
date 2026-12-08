import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { getAccountBalance } from '@/services/accounts';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);
    const { id } = await params;

    const balance = await getAccountBalance(user.id, id);

    return successResponse(balance);
  } catch (error) {
    return handleApiError(error);
  }
}