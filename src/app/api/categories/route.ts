import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { categoryCreateSchema, paginationSchema } from '@/lib/validations/schemas';
import { getCategories, createCategory } from '@/services/categories';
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
      type: searchParams.get('type'),
    });

    const result = await getCategories(user.id, params);

    return successResponse(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    const body = await request.json();
    const validated = categoryCreateSchema.parse(body);

    const category = await createCategory(user.id, validated);

    return successResponse(category, 'Category created successfully', 201);
  } catch (error) {
    return handleApiError(error);
  }
}