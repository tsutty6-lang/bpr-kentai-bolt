/*
# Tighten grants to least privilege

1. Plain-English summary
- The default table grants exposed more operations than the app uses. This
  change narrows them: users can only read their own quota/subscription data
  (no writes from the client), and the anon role gets no access at all since
  every screen requires sign-in.

2. Security changes
- Revoke broad CRUD from anon/authenticated on ai_usage, subscriptions,
  diary_entries; re-grant only what the app needs.
- authenticated keeps full CRUD on diary_entries (its own rows via RLS) and
  SELECT-only on subscriptions/ai_usage.
- anon loses all privileges on these tables.
- increment_ai_usage stays executable by service_role only.
*/

REVOKE ALL ON ai_usage FROM anon, authenticated;
REVOKE ALL ON subscriptions FROM anon, authenticated;
REVOKE ALL ON diary_entries FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON diary_entries TO authenticated;
GRANT SELECT ON subscriptions TO authenticated;
GRANT SELECT ON ai_usage TO authenticated;
