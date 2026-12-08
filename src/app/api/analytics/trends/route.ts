import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { getSpendingTrends, getIncomeVsExpense, getCategoryBreakdown } from '@/services/analytics';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate') ?? undefined;
    const endDate = searchParams.get('endDate') ?? undefined;
    const currency = searchParams.get('currency') ?? undefined;
    const group_by = (searchParams.get('group_by') as 'day' | 'month' | 'week' | 'year') ?? 'month';

    const { data: trends } = await getSpendingTrends(user.id, { startDate, endDate, currency, group_by });
    const { data: incomeVsExpense } = await getIncomeVsExpense(user.id, { startDate, endDate, currency, group_by });
    const { data: categoryBreakdown } = await getCategoryBreakdown(user.id, { startDate, endDate, currency, group_by });

    return successResponse({
      trends,
      income_vs_expense: incomeVsExpense,
      category_breakdown,
    });
  } catch (error) {
    return handleApiError(error);
  }
}