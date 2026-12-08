import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { resumeRecurringTransaction } from '@/services/recurring';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    const { recurringId } = await request.json();

    await resumeRecurringTransaction(user.id, recurringId);

    return successResponse(null, 'Recurring transaction resumed');
  } catch (error) {
    return handleApiError(error);
  }
}