import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/utils/api';
import { generateCustomReport, generateMonthlyReport, generateYearlyReport } from '@/services/reports';
import { handleApiError, successResponse } from '@/lib/utils/api';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    const { searchParams } = new URL(request.url);
    const params: {
      startDate?: string;
      endDate?: string;
      currency?: string;
      category_id?: string;
      account_id?: string;
      format?: 'json' | 'csv';
    } = {};

    if (searchParams.get('startDate')) params.startDate = searchParams.get('startDate')!;
    if (searchParams.get('endDate')) params.endDate = searchParams.get('endDate')!;
    if (searchParams.get('currency')) params.currency = searchParams.get('currency')!;
    if (searchParams.get('category_id')) params.category_id = searchParams.get('category_id')!;
    if (searchParams.get('account_id')) params.account_id = searchParams.get('account_id')!;
    if (searchParams.get('format')) params.format = searchParams.get('format') as 'json' | 'csv';

    const report = await generateCustomReport(user.id, params);

    return successResponse(report);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GETmonthly(request: Request) {
  const { searchParams } = new URL(request.url);
  const year = parseInt(searchParams.get('year')) || new Date().getFullYear();
  const month = parseInt(searchParams.get('month')) || new Date().getMonth() + 1;

  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    const report = await generateMonthlyReport(user.id, year, month);

    return successResponse(report);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GETyearly(request: Request) {
  const { searchParams } = new URL(request.url);
  const year = parseInt(searchParams.get('year')) || new Date().getFullYear();

  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);

    const report = await generateYearlyReport(user.id, year);

    return successResponse(report);
  } catch (error) {
    return handleApiError(error);
  }
}