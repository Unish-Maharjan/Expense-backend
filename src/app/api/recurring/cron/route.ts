import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    // Get cron secret from secure header or environment
    const authHeader = request.headers.get('authorization') ?? '';
    const cronSecret = authHeader.startsWith('Bearer ') ? authHeader.substring(7) : '';

    if (!cronSecret) {
      return new Response(
        JSON.stringify({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Cron secret required' } }),
        { status: 400 }
      );
    }

    const { data: count, error } = await supabase.rpc('generate_recurring_transactions', {
      p_cron_secret: cronSecret,
    });

    if (error) {
      return handleApiError(error);
    }

    return successResponse({ generated_count: count }, 'Recurring transactions processed');
  } catch (error) {
    return handleApiError(error);
  }
}