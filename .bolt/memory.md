# Project memory

## Product intent & audience

- 「ひとこと日記」: journaling app; user writes short diary entries, AI (OpenAI) replies with one-line comments.
- Audience: Japanese-speaking users; freemium model — free tier 5 AI comments/month, paid plan ¥500/month via Stripe with 100 AI comments/month.
- Targets both web browser and mobile (Expo / React Native), backed by Supabase (Auth + Postgres).

## Brand personality & voice

- Warm, encouraging tone; AI comments framed as gentle "ひとこと" (kind one-liners).
- Japanese UI copy; friendly onboarding copy ("はじめての方はこちら").

## Visual design & UX direction

- Tab-based navigation: 「書く」 (write), 「日記」 (list), 「アップグレード」 (subscription).
- Diary list shows entries with their AI comments inline; usage count for the month shown on upgrade screen.
- Flow: save entry → explicit button 「AIのひとことをもらう」 triggers AI comment (user-initiated, not automatic).
- Auth: email + password, with registration entry point on the login screen.

## Decisions, constraints & rationale

- Supabase Auth (email/password) for auth; Supabase Postgres for diary storage.
- AI comments and Stripe integration run via Supabase Edge Functions; secrets live in Edge Function secrets, not in client code. Required secrets (names only, user fills values later): `OPENAI_API_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET`.
- Stripe subscription via checkout + webhook; monthly usage counted server-side against free (5) / premium (100) limits.
- RLS enabled so users only see their own diaries; default grants tightened to least privilege. Usage counting handled in DB/edge layer.
- OpenAI key and Stripe keys intentionally unset; app surfaces "キーが設定されていません" errors until configured. Stripe account creation pending (user to register and supply keys).
- Web build and typecheck pass; runtime UI verification pending in preview.

## Open questions & assumptions

- Assumed monthly usage resets per calendar month; reset mechanism (e.g., usage table keyed by month) implemented but reset timing edge cases unverified.
- Stripe webhook delivery to Supabase Edge Function endpoint needs configuration once keys are added.
- Actual runtime flows (login, save, AI comment, checkout) untested with real keys; confirmation awaited after user supplies secrets.
- Whether web deployment/hosting target beyond browser preview is needed is undecided.