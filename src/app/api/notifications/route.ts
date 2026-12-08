import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { paginationSchema } from '@/lib/validations/schemas';
import { getNotifications, getUnreadCount } from '@/services/notifications';
import { handleApiError, successResponse } from '@/lib/utils/api';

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

    const isRead = searchParams.get('is_read');
    const result = await getNotifications(user.id, {
      ...params,
      is_read: isRead !== null ? isRead === 'true' : undefined,
    });

    const unreadCount = await getUnreadCount(user.id);

    return successResponse({ ...result, unread_count: unreadCount.unread_count });
  } catch (error) {
    return handleApiError(error);
  }
}