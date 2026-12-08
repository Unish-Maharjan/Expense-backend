# Expense Tracker Backend

A complete, production-ready backend for a personal expense tracker application built with Next.js, TypeScript, and Supabase PostgreSQL.

## Technology Stack

- **Framework**: Next.js App Router (TypeScript)
- **Database**: Supabase PostgreSQL with Row Level Security (RLS)
- **Authentication**: Supabase Auth (email/password, OAuth, session management)
- **ORM**: Raw SQL queries via Supabase JS client (no Prisma)
- **Validation**: Zod
- **API**: RESTful Next.js Route Handlers
- **Testing**: Vitest + Integration tests
- **Date/Time**: date-fns with timezone handling
- **Currency**: Numeric(14,2) with ISO 4217 codes

## Table of Contents

1. [Project Structure](#project-structure)
2. [Prerequisites](#prerequisites)
3. [Installation](#installation)
4. [Environment Configuration](#environment-configuration)
5. [Database Migrations](#database-migrations)
6. [Authentication Setup](#authentication-setup)
7. [API Endpoints](#api-endpoints)
8. [Frontend Integration](#frontend-integration)
9. [Testing](#testing)
10. [Deployment](#deployment)
11. [Security Considerations](#security-considerations)

## Project Structure

```
src/
  app/
    api/                    # REST API Route Handlers
      profile/
      accounts/
      accounts/[id]/
      accounts/[id]/balance/
      accounts/[id]/transactions/
      categories/
      categories/[id]/
      categories/[id]/transactions/
      categories/[id]/spending/
      transactions/
      transactions/[id]/
      transactions/search/
      budgets/
      budgets/[id]/
      recurring/
      recurring/[id]/
      recurring/cron/
      analytics/
      analytics/overview/
      analytics/trends/
      reports/
      notifications/
      notifications/[id]/
      notifications/read-all/
    layout.tsx
    page.tsx
  lib/
    supabase/              # Supabase client integrations
    validations/           # Zod schemas
    utils/                 # Utility functions
    constants/             # Constants
    services/              # Business logic services
  types/                   # TypeScript types
  middleware.ts            # Auth middleware
tests/
  unit/                    # Unit tests
  integration/             # Integration tests
supabase/
  migrations/              # Database schema migrations
  seed.sql                 # Seed data
```

## Prerequisites

- Node.js >= 18.x
- npm or pnpm
- Supabase project (free tier sufficient for development)

## Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd expense-tracker/backend

# Install dependencies
npm install

# Install dev dependencies
npm install -D typescript @types/node @types/react @types/react-dom @vitest/ui supabase @next/eslint-plugin-next eslint prettier
```

## Environment Configuration

1. Create a Supabase project at [supabase.com](https://supabase.com)
2. Go to **Settings > API** and note:
   - Project URL
   - anon (public) key
   - service_role key (keep this secret!)
3. Copy `.env.example` and fill in your values:

```bash
cp .env.example .env
```

4. Edit `.env` with your Supabase credentials:

```
NEXT_PUBLIC_SUPABASE_URL=your_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
CRON_SECRET=your_cron_secret_here
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

5. Initialize Supabase:

```bash
npm exec supabase login
supabase init
```

## Database Migrations

The project uses Supabase migrations. Run migrations with:

```bash
# Apply pending migrations
supabase migration up

# Create a new migration
supabase migration add initial_schema

# Reset database (development only)
supabase db reset
```

Migration files are located in `supabase/migrations/`. The initial migration creates all tables:

- `profiles` - User profiles (extends auth.users)
- `accounts` - Bank/digital wallet accounts
- `categories` - Income/expense categories (system + user-created)
- `transactions` - Income, expense, and transfer transactions
- `budgets` - Monthly/yearly budgets per category
- `recurring_transactions` - Recurring transaction templates
- `notifications` - User notifications

## Authentication Setup

1. In Supabase Dashboard, go to **Authentication > Settings**
2. Enable **Email authentication** (recommended)
3. Configure **Redirect URLs** for:
   - Sign in: `http://localhost:3000/auth/callback`
   - Sign out: `http://localhost:3000`
4. Set up **Email templates** for verification and password reset
5. The backend uses the Supabase SSR integration for secure server-side sessions

## API Endpoints

### Profile

- `GET /api/profile` - Get current user profile
- `PATCH /api/profile` - Update profile
- `DELETE /api/profile` - Delete account

### Accounts

- `GET /api/accounts` - List all accounts with pagination
- `POST /api/accounts` - Create new account
- `GET /api/accounts/[id]` - Get account details
- `PATCH /api/accounts/[id]` - Update account
- `DELETE /api/accounts/[id]` - Delete account (if no transactions)
- `GET /api/accounts/[id]/balance` - Get account balance
- `GET /api/accounts/[id]/transactions` - Get transaction history

### Categories

- `GET /api/categories` - List categories (own + system defaults)
- `POST /api/categories` - Create custom category
- `GET /api/categories/[id]` - Get category details
- `PATCH /api/categories/[id]` - Update category (not default)
- `DELETE /api/categories/[id]` - Delete category (no transactions/budgets/recurring)
- `GET /api/categories/[id]/transactions` - Category transaction history
- `GET /api/categories/[id]/spending` - Category spending totals

### Transactions

- `GET /api/transactions` - List transactions with filters
- `POST /api/transactions` - Create transaction (income/expense/transfer)
- `GET /api/transactions/[id]` - Get transaction details
- `PATCH /api/transactions/[id]` - Update transaction
- `DELETE /api/transactions/[id]` - Delete transaction
- `GET /api/transactions/search?q=term` - Search transactions

### Filters & Sorting

All transaction endpoints support:
- `type`: income | expense | transfer
- `category_id`: Filter by category
- `account_id`: Filter by account
- `startDate`/`endDate`: Date range
- `min_amount`/`max_amount`: Amount range
- `search`: Search in description, merchant, notes
- `page`/`limit`: Pagination
- `sortBy`: transaction_date | amount | created_at
- `sortOrder`: asc | desc

### Budgets

- `GET /api/budgets` - List budgets with usage
- `POST /api/budgets` - Create budget (expense categories only)
- `GET /api/budgets/[id]` - Get budget details
- `PATCH /api/budgets/[id]` - Update budget
- `DELETE /api/budgets/[id]` - Delete budget
- `GET /api/budgets/near-limit?threshold=80` - Budgets at warning level
- `GET /api/budgets/exceeded` - Exceeded budgets
- `POST /api/budgets/check-notifications` - Check and create notifications

### Recurring Transactions

- `GET /api/recurring` - List recurring templates
- `POST /api/recurring` - Create recurring template
- `GET /api/recurring/[id]` - Get recurring template
- `PATCH /api/recurring/[id]` - Update recurring template
- `DELETE /api/recurring/[id]` - Delete recurring template
- `POST /api/recurring/[id]/pause` - Pause recurring
- `POST /api/recurring/[id]/resume` - Resume recurring
- `POST /api/recurring/cron` - Process recurring (scheduled job)

### Analytics & Trends

- `GET /api/analytics/overview` - Dashboard overview with totals and comparison
- `GET /api/analytics/trends` - Spending, income vs expense, category breakdown
- `GET /api/analytics/trends?group_by=month` - Grouped trends
- `GET /api/analytics/trends?group_by=week` - Weekly trends
- `GET /api/analytics/trends?group_by=day` - Daily trends

### Reports

- `GET /api/reports` - Custom date-range report (JSON or CSV)
- `GET /api/reports?year=2024&month=5` - Monthly report
- `GET /api/reports?year=2024` - Yearly report
- `GET /api/reports/export?format=csv` - CSV export (authenticated user only)

### Notifications

- `GET /api/notifications` - List notifications with pagination
- `PATCH /api/notifications/[id]` - Mark as read
- `DELETE /api/notifications/[id]` - Delete notification
- `POST /api/notifications/read-all` - Mark all as read

## Security

### Row Level Security (RLS)

All user-owned tables have RLS enabled:

- **profiles**: Users can CRUD their own profile only
- **accounts**: Users can CRUD their own accounts only
- **categories**: Users can view own + system defaults; can CRUD own non-default categories
- **transactions**: Users can CRUD their own transactions only
- **budgets**: Users can CRUD their own budgets only
- **recurring_transactions**: Users can CRUD their own recurring templates only
- **notifications**: Users can CRUD their own notifications only

### Validation

All API endpoints use Zod schemas for request body/query parameter validation. Invalid requests return 400 with detailed error messages.

### Rate Limiting

Sensitive endpoints should be rate-limited at the edge (Vercel, Cloudflare, etc.). Consider adding rate limiting for:
- Authentication endpoints
- Transaction creation
- Budget operations

### Database Security

- Never expose the `service_role` key to clients
- All queries derive user ID from the verified Supabase session
- RLS is the primary isolation layer - do not rely on frontend controls alone
- Use parameterized queries via Supabase JS client

## Testing

### Unit Tests

```bash
# Run unit tests
npm test

# Run with coverage
npm test -- --coverage
```

### Integration Tests

Integration tests verify end-to-end flows including:
- Authentication flow (register, login, session persistence)
- Transaction lifecycle (create, read, update, delete)
- Account balance calculations
- Budget calculations and notifications
- Recurring transaction idempotency
- Cross-user data isolation

Run integration tests:

```bash
npm run test:integration
```

### Test Coverage

Key test categories:
- Registration and login flows
- Authentication protection (unauthorized access prevention)
- Transaction creation with validation
- Transaction updates and deletions
- Account balance calculations (opening + income - expenses ± transfers)
- Transfer handling (source + counterpart)
- Category validation (system vs user categories)
- Budget calculations and remaining amounts
- Recurring transaction idempotency (running cron twice produces no duplicates)
- Analytics calculations (totals, comparisons)
- Unauthorized access to protected endpoints
- Cross-user data isolation
- Date-range filtering
- Currency handling

## Deployment

### Vercel

1. Push to GitHub
2. Import project on Vercel
3. Add environment variables in Vercel dashboard:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `CRON_SECRET`
4. Deploy

### Manual Deployment

```bash
# Build
npm run build

# Start production server
npm start
```

### Cron Job for Recurring Transactions

Set up a cron job to process recurring transactions:

```bash
# Example: Run every 6 hours
0 */6 * * * curl -X POST "https://your-app.vercel.app/api/recurring/cron?cron_secret=${CRON_SECRET}"

# Or via Vercel cron
# Add to vercel.json
{
  "cron": {
    "0 */6 * * *": "curl -X POST https://your-app.vercel.app/api/recurring/cron?cron_secret=${CRON_SECRET}"
  }
}
```

## Seed Data

Run the seed SQL to populate default categories:

```bash
supabase db execute < supabase/seed.sql
```

This creates:
- 12 default expense categories (Food, Transport, Housing, etc.)
- 7 default income categories (Salary, Freelance, Investments, etc.)

## API Response Format

### Successful Response

```json
{
  "success": true,
  "data": { ... },
  "message": "Operation completed successfully"
}
```

### Error Response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data"
  }
}
```

HTTP status codes:
- 200: Success (GET, PATCH)
- 201: Created (POST)
- 400: Validation error
- 401: Unauthorized
- 403: Forbidden
- 404: Not found
- 409: Conflict (duplicate)
- 500: Internal server error

## Security Considerations

1. **RLS is primary isolation**: Never assume frontend controls provide security
2. **Service role key**: Only use in trusted server-side operations, never expose to clients
3. **Session verification**: Always derive user ID from verified Supabase session
4. **Input validation**: Zod schemas validate all request bodies and query parameters
5. **Rate limiting**: Protect sensitive endpoints from abuse
6. **CSRF protection**: Next.js App Router has built-in CSRF protection
7. **Secure cookies**: Session cookies are httpOnly and secure
8. **No hardcoded credentials**: All credentials from environment variables
9. **Database constraints**: CHECK constraints prevent invalid data at the DB level
10. **Audit trail**: Consider adding created_by/updated_by fields for enterprise use

## Development Commands

```bash
# Start dev server
npm run dev

# Build for production
npm run build

# Type check
npx tsc --noEmit

# Run unit tests
npm test

# Run lint
npm run lint

# Format code
npx prettier --write .

# Run supabase commands
supabase migration up
supabase db reset
supabase login
```

## License

MIT