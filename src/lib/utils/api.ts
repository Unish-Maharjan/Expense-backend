import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

// ============================================
// API RESPONSE HELPERS
// ============================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function successResponse<T>(data: T, message: string = 'Operation completed successfully', status: number = 200): NextResponse<ApiResponse<T>> {
  return NextResponse.json(
    { success: true, data, message },
    { status }
  );
}

export function errorResponse(
  code: string,
  message: string,
  status: number = 400,
  details?: unknown
): NextResponse<ApiResponse<never>> {
  return NextResponse.json(
    { success: false, error: { code, message, details } },
    { status }
  );
}

export function validationErrorResponse(error: ZodError): NextResponse<ApiResponse<never>> {
  return errorResponse(
    'VALIDATION_ERROR',
    'Invalid request data',
    400,
    error.flatten().fieldErrors
  );
}

export function unauthorizedResponse(message: string = 'Unauthorized'): NextResponse<ApiResponse<never>> {
  return errorResponse('UNAUTHORIZED', message, 401);
}

export function forbiddenResponse(message: string = 'Forbidden'): NextResponse<ApiResponse<never>> {
  return errorResponse('FORBIDDEN', message, 403);
}

export function notFoundResponse(message: string = 'Resource not found'): NextResponse<ApiResponse<never>> {
  return errorResponse('NOT_FOUND', message, 404);
}

export function internalErrorResponse(message: string = 'Internal server error'): NextResponse<ApiResponse<never>> {
  return errorResponse('INTERNAL_ERROR', message, 500);
}

export function conflictResponse(message: string = 'Resource conflict'): NextResponse<ApiResponse<never>> {
  return errorResponse('CONFLICT', message, 409);
}

// ============================================
// ERROR HANDLING
// ============================================

export function handleApiError(error: unknown): NextResponse<ApiResponse<never>> {
  console.error('API Error:', error);

  if (error instanceof ZodError) {
    return validationErrorResponse(error);
  }

  if (error instanceof Response) {
    return error;
  }

  if (error instanceof Error) {
    // Supabase/PostgreSQL errors
    if (error.message.includes('duplicate key') || error.message.includes('unique constraint')) {
      return conflictResponse('A record with this data already exists');
    }
    if (error.message.includes('foreign key') || error.message.includes('violates foreign key')) {
      return errorResponse('INVALID_REFERENCE', 'Referenced resource does not exist', 400);
    }
    if (error.message.includes('row-level security') || error.message.includes('RLS')) {
      return forbiddenResponse('Access denied');
    }
    if (error.message.includes('Invalid cron secret')) {
      return unauthorizedResponse('Invalid cron secret');
    }
    return internalErrorResponse(error.message);
  }

  return internalErrorResponse();
}

// ============================================
// PAGINATION HELPERS
// ============================================

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export function createPaginatedResponse<T>(
  data: T[],
  total: number,
  page: number,
  limit: number
): PaginatedResult<T> {
  const totalPages = Math.ceil(total / limit);
  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };
}

// ============================================
// DATE HELPERS
// ============================================

export function parseDate(dateString: string): Date {
  const date = new Date(dateString);
  if (isNaN(date.getTime())) {
    throw new Error('Invalid date format');
  }
  return date;
}

export function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

export function getMonthStart(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function getMonthEnd(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}

export function getYearStart(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), 0, 1);
}

export function getYearEnd(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), 11, 31, 23, 59, 59, 999);
}

// ============================================
// CURRENCY HELPERS
// ============================================

export function formatCurrency(amount: number, currency: string = 'NPR'): string {
  return new Intl.NumberFormat('en-NP', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function parseCurrency(amount: string | number): number {
  if (typeof amount === 'number') return amount;
  return parseFloat(amount.replace(/[^0-9.-]/g, ''));
}

// ============================================
// AUTH HELPERS
// ============================================

export async function getAuthenticatedUser(supabase: Awaited<ReturnType<typeof import('@/lib/supabase/server').createClient>>) {
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error('UNAUTHORIZED');
  }

  return user;
}

export async function getUserProfile(supabase: Awaited<ReturnType<typeof import('@/lib/supabase/server').createClient>>, userId: string) {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error || !profile) {
    throw new Error('PROFILE_NOT_FOUND');
  }

  return profile;
}