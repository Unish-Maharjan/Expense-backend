import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { markAsRead, deleteNotification } from '@/services/notifications';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);
    const { id } = await params;

    const notification = await markAsRead(user.id, id);

    return successResponse(notification, 'Notification marked as read');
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

    await deleteNotification(user.id, id);

    return successResponse(null, 'Notification deleted successfully');
  } catch (error) {
    return handleApiError(error);
  }
}