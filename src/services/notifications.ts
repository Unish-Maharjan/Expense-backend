import { createClient } from '@/lib/supabase/server';
import { PaginationParams } from '@/lib/validations/schemas';
import { createPaginatedResponse } from '@/lib/utils/api';

export async function getNotifications(userId: string, params?: PaginationParams & { is_read?: boolean }) {
  const supabase = await createClient();
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;

  let query = supabase
    .from('notifications')
    .select('*', { count: 'exact' })
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (params?.is_read !== undefined) {
    query = query.eq('is_read', params.is_read);
  }

  const { data: notifications, error, count } = await query
    .range((page - 1) * limit, page * limit - 1);

  if (error) {
    throw error;
  }

  return createPaginatedResponse(notifications ?? [], count ?? 0, page, limit);
}

export async function getUnreadCount(userId: string) {
  const supabase = await createClient();

  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) {
    throw error;
  }

  return { unread_count: count ?? 0 };
}

export async function markAsRead(userId: string, notificationId: string) {
  const supabase = await createClient();

  const { data: notification, error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return notification;
}

export async function markAllAsRead(userId: string) {
  const supabase = await createClient();

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) {
    throw error;
  }

  return { success: true };
}

export async function deleteNotification(userId: string, notificationId: string) {
  const supabase = await createClient();

  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', notificationId)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }

  return { success: true };
}