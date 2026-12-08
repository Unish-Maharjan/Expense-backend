import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser, getUserProfile } from '@/lib/utils/api';
import { profileUpdateSchema } from '@/lib/validations/schemas';
import { updateProfile, deleteProfile } from '@/services/profile';
import { handleApiError, successResponse, errorResponse } from '@/lib/utils/api';

export async function GET() {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);
    const profile = await getUserProfile(supabase, user.id);

    return successResponse(profile);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    const body = await request.json();
    const validated = profileUpdateSchema.parse(body);

    const profile = await updateProfile(user.id, validated);

    return successResponse(profile, 'Profile updated successfully');
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE() {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    await deleteProfile(user.id);

    return successResponse(null, 'Account deleted successfully');
  } catch (error) {
    return handleApiError(error);
  }
}