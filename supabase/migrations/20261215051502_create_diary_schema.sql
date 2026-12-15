/*
# ひとこと日記: diary schema, subscriptions, AI usage quotas

1. Plain-English summary
- Each signed-in user can write diary entries. An edge function (calling the
  OpenAI API) attaches a one-line AI comment to each entry. Users on the paid
  Stripe plan get 100 AI comments per month; free users get 5 per month.

2. New Tables
- `diary_entries`
  - `id` (uuid, primary key)
  - `user_id` (uuid, not null, default = the authenticated user)
  - `content` (text, not null) - the diary text
  - `ai_comment` (text, nullable) - AI one-line comment
  - `ai_used` (boolean, default false) - whether an AI comment was requested
  - `created_at`, `updated_at` (timestamps)
- `subscriptions`
  - `user_id` (uuid, primary key, references auth.users)
  - `plan` (text, 'free' or 'premium')
  - `stripe_customer_id` (text, nullable)
  - `stripe_subscription_id` (text, nullable)
  - `status` (text, nullable) - Stripe subscription status
  - `current_period_end` (timestamptz, nullable)
  - `updated_at` (timestamp)
- `ai_usage`
  - `id` (uuid, primary key)
  - `user_id` (uuid, not null)
  - `usage_month` (text, 'YYYY-MM') - month bucket for the quota
  - `count` (integer, default 0)
  - unique on (user_id, usage_month)

3. Security
- RLS enabled on all three tables.
- Owner-scoped CRUD for `diary_entries` (authenticated only).
- `subscriptions` and `ai_usage`: users may SELECT their own rows; writes are
  performed only by edge functions using the service role (no client writes).
- Grants: authenticated gets SELECT/INSERT/UPDATE/DELETE on diary_entries;
  SELECT on subscriptions and ai_usage. service_role gets full access on all.
*/

CREATE TABLE IF NOT EXISTS diary_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL,
  ai_comment text,
  ai_used boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subscriptions (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  plan text NOT NULL DEFAULT 'free',
  stripe_customer_id text,
  stripe_subscription_id text,
  status text,
  current_period_end timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  usage_month text NOT NULL,
  count integer NOT NULL DEFAULT 0,
  UNIQUE (user_id, usage_month)
);

CREATE INDEX IF NOT EXISTS diary_entries_user_created_idx
  ON diary_entries (user_id, created_at DESC);

ALTER TABLE diary_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON diary_entries TO authenticated;
GRANT SELECT ON subscriptions TO authenticated;
GRANT SELECT ON ai_usage TO authenticated;
GRANT ALL ON diary_entries TO service_role;
GRANT ALL ON subscriptions TO service_role;
GRANT ALL ON ai_usage TO service_role;

DROP POLICY IF EXISTS "select_own_diary" ON diary_entries;
CREATE POLICY "select_own_diary" ON diary_entries FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_diary" ON diary_entries;
CREATE POLICY "insert_own_diary" ON diary_entries FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_diary" ON diary_entries;
CREATE POLICY "update_own_diary" ON diary_entries FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_diary" ON diary_entries;
CREATE POLICY "delete_own_diary" ON diary_entries FOR DELETE
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select_own_subscription" ON subscriptions;
CREATE POLICY "select_own_subscription" ON subscriptions FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select_own_ai_usage" ON ai_usage;
CREATE POLICY "select_own_ai_usage" ON ai_usage FOR SELECT
TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION increment_ai_usage(p_user_id uuid, p_month text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_count integer;
BEGIN
  INSERT INTO ai_usage (user_id, usage_month, count)
  VALUES (p_user_id, p_month, 1)
  ON CONFLICT (user_id, usage_month)
  DO UPDATE SET count = ai_usage.count + 1
  RETURNING count INTO new_count;
  RETURN new_count;
END;
$$;

REVOKE EXECUTE ON FUNCTION increment_ai_usage(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION increment_ai_usage(uuid, text) TO service_role;
