import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { categoryUpdateSchema } from '@/lib/validations/schemas';
import { getCategory, updateCategory, deleteCategory } from '@/services/categories';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);
    const { id } = await params;

    const category = await getCategory(user.id, id);

    if (!category) {
      return new Response(JSON.stringify({ success: false, error: { code: 'NOT_FOUND', message: 'Category not found' } }), { status: 404 });
    }

    return successResponse(category);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);
    const { id } = await params;

    const body = await request.json();
    const validated = categoryUpdateSchema.parse(body);

    const category = await updateCategory(user.id, id, validated);

    return successResponse(category, 'Category updated successfully');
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

    await deleteCategory(user.id, id);

    return successResponse(null, 'Category deleted successfully');
  } catch (error) {
    return handleApiError(error);
  }
}