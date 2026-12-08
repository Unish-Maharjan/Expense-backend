import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { paginationSchema } from '@/lib/validations/schemas';
import { getCategoryTransactionHistory } from '@/services/categories';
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

    const page = searchParams.get('page') ? parseInt(searchParams.get('page')!) : 1;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : 20;
    const sortBy = searchParams.get('sortBy') ?? 'transaction_date';
    const sortOrder = (searchParams.get('sortOrder') as 'asc' | 'desc') ?? 'desc';

    const result = await getCategoryTransactionHistory(user.id, id, { page, limit, sortBy, sortOrder });

    return successResponse(result);
  } catch (error) {
    return handleApiError(error);
  }
}