import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { getDashboardOverview } from '@/services/analytics';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    const { searchParams } = new URL(request.url);
    const params = {
      startDate: searchParams.get('startDate') ?? undefined,
      endDate: searchParams.get('endDate') ?? undefined,
      currency: searchParams.get('currency') ?? undefined,
      group_by: (searchParams.get('group_by') as 'day' | 'month' | 'week' | 'year') ?? 'month',
    };

    const overview = await getDashboardOverview(user.id, params);

    return successResponse(overview);
  } catch (error) {
    return handleApiError(error);
  }
}