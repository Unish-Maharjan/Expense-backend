import { createClient } from '@/lib/supabase/server';
import { ProfileUpdateInput } from '@/lib/validations/schemas';

export async function getProfile(userId: string) {
  const supabase = await createClient();

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null;
    }
    throw error;
  }

  return profile;
}

export async function updateProfile(userId: string, input: ProfileUpdateInput) {
  const supabase = await createClient();

  const { data: profile, error } = await supabase
    .from('profiles')
    .update(input)
    .eq('id', userId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return profile;
}

export async function deleteProfile(userId: string) {
  const supabase = await createClient();

  // Delete user from auth (this will cascade delete profile due to FK)
  const { error } = await supabase.auth.admin.deleteUser(userId);

  if (error) {
    throw error;
  }

  return { success: true };
}