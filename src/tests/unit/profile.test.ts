import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createClient } from '@/lib/supabase/server';
import { getProfile, updateProfile, deleteProfile } from '@/services/profile';

describe('Profile Service', () => {
  const mockUserId = 'test-user-123';

  beforeEach(async () => {
    // Set up mock user session
    const supabase = await createClient();
    // Mock the session
    const { data: { session } } = await supabase.auth.signInWithPassword({
      email: 'test@example.com',
      password: 'test123',
    });
    // Store session
    const cookieStore = (await import('next/head')).default;
  });

  afterEach(async () => {
    // Clean up after each test
  });

  it('should get profile for authenticated user', async () => {
    const profile = await getProfile(mockUserId);
    expect(profile).not.toBeNull();
    expect(profile?.id).toBe(mockUserId);
  });

  it('should update profile', async () => {
    const updatedProfile = await updateProfile(mockUserId, {
      full_name: 'Test User',
    });
    expect(updatedProfile?.full_name).toBe('Test User');
  });

  it('should delete profile', async () => {
    const result = await deleteProfile(mockUserId);
    expect(result.success).toBe(true);
  });
});