# MAWID (موعد) — Production Deployment & Operations Guide

## 1. Environment Variables
Copy `.env.example` to `.env.local` (for local dev) or configure them in your hosting provider (Vercel / etc.). **Never commit real `.env` files.**

| Variable | Scope | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Supabase service-role secret (never expose to browser) |
| `NEXT_PUBLIC_APP_URL` | Public | Production canonical URL (e.g. `https://mawid.com`) |
| `CRON_SECRET` | **Server-only** | Random bearer token used by Supabase Cron & Edge Functions |
| `META_WA_GRAPH_VERSION` | Server-only | Meta Graph API version (default `v21.0`) |
| `META_WA_PHONE_NUMBER_ID` | Server-only | MAWID central WhatsApp Business Phone Number ID |
| `META_WA_ACCESS_TOKEN` | **Server-only** | Meta System User permanent access token |
| `META_WA_WEBHOOK_VERIFY_TOKEN` | Server-only | Verify token configured in Meta Webhook settings |

## 2. Database Migrations (Run in Exact Order)
Apply all migrations in the Supabase SQL Editor (or via `supabase db push`):

1. `supabase/migrations/20260101000000_initial_schema.sql`
2. `supabase/migrations/20260102000000_phase3_subscription_lifecycle.sql`
3. `supabase/migrations/20260103000000_phase4_business_and_storage.sql`
4. `supabase/migrations/20260104000000_phase5_public_booking.sql`
5. `supabase/migrations/20260105000000_phase6_booking_management.sql`
6. `supabase/migrations/20260106000000_phase7_whatsapp_integration.sql`
7. `supabase/migrations/20260107000000_phase8_analytics_indexes.sql`
8. `supabase/migrations/20260108000000_phase9_customer_portal.sql`
9. `supabase/migrations/20260109000000_phase10_subscription_requests.sql`

> **Do not run destructive resets against production data.** Always create a backup before applying schema changes.

## 3. Initial Super Admin Account
1. In **Supabase Auth → Users**, create the owner's email & password account.
2. In the SQL Editor, grant the `super_admin` role:
```sql
INSERT INTO public.profiles (id, full_name, email, role, preferred_locale)
VALUES ('<AUTH_USER_UUID>', 'Platform Owner', 'admin@mawid.com', 'super_admin', 'ar');
```

## 4. Supabase Auth URLs
Configure in **Supabase Auth → URL Configuration**:
- **Site URL**: `https://mawid.com`
- **Redirect URLs**: `https://mawid.com/**`, `http://localhost:3000/**`

## 5. Edge Function & Cron Configuration
Deploy the WhatsApp worker Edge Function:
```bash
supabase functions deploy process-whatsapp-notifications
supabase secrets set CRON_SECRET="<YOUR_CRON_SECRET>" MAWID_APP_URL="https://mawid.com"
```

Schedule hourly jobs via **Supabase SQL Editor** (`pg_cron` + `pg_net`):
```sql
-- 1. Hourly subscription expiration check
SELECT cron.schedule(
  'expire-subscriptions-hourly',
  '0 * * * *',
  $$
  SELECT public.expire_overdue_subscriptions();
  $$
);

-- 2. Hourly WhatsApp notification processor
SELECT cron.schedule(
  'process-whatsapp-hourly',
  '5 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/process-whatsapp-notifications',
    headers := jsonb_build_object(
      'Authorization', 'Bearer <CRON_SECRET>',
      'Content-Type', 'application/json'
    )
  );
  $$
);
```

## 6. Meta WhatsApp Cloud API Setup
1. Create a Meta Business App with the **WhatsApp** product enabled.
2. Configure the Webhook Callback URL: `https://mawid.com/api/webhooks/whatsapp` using `META_WA_WEBHOOK_VERIFY_TOKEN` and subscribe to `messages`.
3. Submit & approve these Arabic templates:
   - `booking_confirmation` (7 body params)
   - `appointment_reminder_24h` (6 body params)
   - `post_visit_thank_you` (2 or 3 body params)
4. Test delivery from `/dashboard/whatsapp` before enabling production traffic.

## 7. Backup & Recovery Procedure
- **Daily Automated Backups**: Enable Supabase daily backups / Point-in-Time Recovery (PITR) in **Supabase Dashboard → Database → Backups**.
- **Pre-Migration Manual Dump**:
```bash
pg_dump "$DATABASE_URL" --format=custom --file=mawid_backup_$(date +%F).dump
```
- **Restore**: Use Supabase Dashboard backup restore (preferred) or `pg_restore --clean --if-exists -d "$DATABASE_URL" mawid_backup_YYYY-MM-DD.dump` into a staging project first, then verify row counts across `businesses`, `subscriptions`, and `bookings`.

## 8. Post-Launch Monitoring Checklist
- Monitor `/admin/analytics` and `/admin/whatsapp` daily for `failed` or `blocked` notifications.
- Monitor hosting logs (e.g. Vercel Runtime Logs) for `401`/`403`/`500` spikes on `/api/public/businesses/*/book` and `/api/webhooks/whatsapp`.
- Verify `cron.job_run_details` shows hourly success for `expire-subscriptions-hourly` and `process-whatsapp-hourly`.
- Note: For multi-instance horizontal scaling, replace the in-memory sliding-window limiter in `src/lib/booking/security.ts` with Redis/Upstash.
