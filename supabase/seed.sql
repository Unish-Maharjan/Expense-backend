-- Seed data for Expense Tracker
-- Run with: supabase db seed

-- ============================================
-- DEFAULT CATEGORIES (System-provided, user_id = NULL, is_default = TRUE)
-- ============================================

-- Default Expense Categories
INSERT INTO public.categories (user_id, name, type, icon, color, is_default) VALUES
  (NULL, 'Food & Dining', 'expense', 'utensils', '#ef4444', TRUE),
  (NULL, 'Transportation', 'expense', 'car', '#f97316', TRUE),
  (NULL, 'Housing & Utilities', 'expense', 'home', '#eab308', TRUE),
  (NULL, 'Shopping', 'expense', 'shopping-bag', '#ec4899', TRUE),
  (NULL, 'Entertainment', 'expense', 'film', '#8b5cf6', TRUE),
  (NULL, 'Health & Medical', 'expense', 'heart-pulse', '#14b8a6', TRUE),
  (NULL, 'Education', 'expense', 'graduation-cap', '#06b6d4', TRUE),
  (NULL, 'Personal Care', 'expense', 'sparkles', '#f43f5e', TRUE),
  (NULL, 'Gifts & Donations', 'expense', 'gift', '#84cc16', TRUE),
  (NULL, 'Insurance', 'expense', 'shield', '#64748b', TRUE),
  (NULL, 'Travel', 'expense', 'plane', '#0ea5e9', TRUE),
  (NULL, 'Other Expenses', 'expense', 'more-horizontal', '#94a3b8', TRUE)
ON CONFLICT DO NOTHING;

-- Default Income Categories
INSERT INTO public.categories (user_id, name, type, icon, color, is_default) VALUES
  (NULL, 'Salary', 'income', 'briefcase', '#22c55e', TRUE),
  (NULL, 'Freelance', 'income', 'laptop', '#16a34a', TRUE),
  (NULL, 'Investments', 'income', 'trending-up', '#15803d', TRUE),
  (NULL, 'Business Income', 'income', 'building', '#166534', TRUE),
  (NULL, 'Rental Income', 'income', 'home', '#14532d', TRUE),
  (NULL, 'Gifts Received', 'income', 'gift', '#15803d', TRUE),
  (NULL, 'Refunds', 'income', 'rotate-ccw', '#166534', TRUE),
  (NULL, 'Other Income', 'income', 'plus-circle', '#14532d', TRUE)
ON CONFLICT DO NOTHING;

-- ============================================
-- VIEWS FOR ANALYTICS (Optional - can be used for complex queries)
-- ============================================

-- View: Monthly spending by category
CREATE OR REPLACE VIEW public.monthly_spending_by_category AS
SELECT
  t.user_id,
  DATE_TRUNC('month', t.transaction_date)::DATE AS month,
  c.name AS category_name,
  c.type AS category_type,
  c.icon AS category_icon,
  c.color AS category_color,
  SUM(t.amount) AS total_amount,
  COUNT(*) AS transaction_count
FROM public.transactions t
LEFT JOIN public.categories c ON t.category_id = c.id
WHERE t.type IN ('expense', 'income')
GROUP BY t.user_id, DATE_TRUNC('month', t.transaction_date), c.id, c.name, c.type, c.icon, c.color;

-- View: Account balances with details
CREATE OR REPLACE VIEW public.account_balances AS
SELECT
  a.id,
  a.user_id,
  a.name,
  a.account_type,
  a.currency,
  a.opening_balance,
  public.get_account_balance(a.id) AS current_balance,
  a.is_active,
  a.created_at
FROM public.accounts a
WHERE a.is_active = TRUE;

-- View: Budget usage
CREATE OR REPLACE VIEW public.budget_usage AS
SELECT
  b.id,
  b.user_id,
  b.category_id,
  b.amount AS budget_amount,
  b.currency,
  b.period,
  b.start_date,
  b.end_date,
  c.name AS category_name,
  c.icon AS category_icon,
  c.color AS category_color,
  COALESCE(SUM(t.amount), 0) AS spent_amount,
  CASE
    WHEN b.amount > 0 THEN ROUND((COALESCE(SUM(t.amount), 0) / b.amount) * 100, 2)
    ELSE 0
  END AS percentage_used,
  CASE
    WHEN COALESCE(SUM(t.amount), 0) > b.amount THEN TRUE
    ELSE FALSE
  END AS is_exceeded
FROM public.budgets b
JOIN public.categories c ON b.category_id = c.id
LEFT JOIN public.transactions t
  ON t.user_id = b.user_id
  AND t.category_id = b.category_id
  AND t.type = 'expense'
  AND t.transaction_date >= b.start_date
  AND t.transaction_date <= b.end_date
GROUP BY b.id, b.user_id, b.category_id, b.amount, b.currency, b.period, b.start_date, b.end_date, c.name, c.icon, c.color;