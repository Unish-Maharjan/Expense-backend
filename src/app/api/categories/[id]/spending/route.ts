import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { getCategorySpending } from '@/services/categories';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);
    const { id } = await params;
    const { searchParams } = new URL(request.url);

    const startDate = searchParams.get('startDate') ?? undefined;
    const endDate = searchParams.get('endDate') ?? undefined;

    const spending = await getCategorySpending(user.id, id, startDate, endDate);

    return successResponse(spending);
  } catch (error) {
    return handleApiError(error);
  }
}