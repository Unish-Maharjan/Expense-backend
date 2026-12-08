import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { markAllAsRead } from '@/services/notifications';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function POST() {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    await markAllAsRead(user.id);

    return successResponse(null, 'All notifications marked as read');
  } catch (error) {
    return handleApiError(error);
  }
}