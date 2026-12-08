import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { pauseRecurringTransaction } from '@/services/recurring';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    const { recurringId } = await request.json();

    await pauseRecurringTransaction(user.id, recurringId);

    return successResponse(null, 'Recurring transaction paused');
  } catch (error) {
    return handleApiError(error);
  }
}