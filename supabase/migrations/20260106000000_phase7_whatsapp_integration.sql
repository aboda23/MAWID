-- MAWID Phase 7: Complete WhatsApp Integration & Business Contact Management

-- 1. Extend notification_status enum with delivery tracking & safe processing states
ALTER TYPE notification_status ADD VALUE IF NOT EXISTS 'processing';
ALTER TYPE notification_status ADD VALUE IF NOT EXISTS 'delivered';
ALTER TYPE notification_status ADD VALUE IF NOT EXISTS 'read';
ALTER TYPE notification_status ADD VALUE IF NOT EXISTS 'cancelled';
ALTER TYPE notification_status ADD VALUE IF NOT EXISTS 'blocked';

-- 2. Extend businesses with owner WhatsApp contact (normalized E.164 + click-to-chat link)
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS owner_whatsapp_number text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS owner_whatsapp_link text NOT NULL DEFAULT '';

-- 3. Extend business_settings with WhatsApp sender config & toggles
-- NOTE: Never expose whatsapp_access_token_encrypted to the browser.
ALTER TABLE public.business_settings
  ADD COLUMN IF NOT EXISTS whatsapp_sender_type text NOT NULL DEFAULT 'platform'
    CHECK (whatsapp_sender_type IN ('platform', 'business')),
  ADD COLUMN IF NOT EXISTS whatsapp_connection_status text NOT NULL DEFAULT 'not_connected'
    CHECK (whatsapp_connection_status IN ('not_connected', 'pending', 'connected', 'error')),
  ADD COLUMN IF NOT EXISTS whatsapp_template_status text NOT NULL DEFAULT 'pending'
    CHECK (whatsapp_template_status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS whatsapp_connected_phone text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS whatsapp_send_confirmations boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS whatsapp_send_reminders boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS whatsapp_review_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS whatsapp_credential_ref text;

-- 4. Extend booking_notifications for idempotency, sender tracking & retries
ALTER TABLE public.booking_notifications
  ADD COLUMN IF NOT EXISTS sender_type text NOT NULL DEFAULT 'platform'
    CHECK (sender_type IN ('platform', 'business')),
  ADD COLUMN IF NOT EXISTS attempt_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_attempt_at timestamptz,
  ADD COLUMN IF NOT EXISTS idempotency_key text UNIQUE,
  ADD COLUMN IF NOT EXISTS provider_response jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_booking_notifications_booking
  ON public.booking_notifications(booking_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_booking_notifications_business_status
  ON public.booking_notifications(business_id, status, scheduled_for);
CREATE INDEX IF NOT EXISTS idx_booking_notifications_provider_id
  ON public.booking_notifications(provider_message_id)
  WHERE provider_message_id IS NOT NULL;

-- 5. Webhook deduplication table (prevents duplicate status processing)
CREATE TABLE IF NOT EXISTS public.whatsapp_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text NOT NULL UNIQUE,
  provider_message_id text,
  status text NOT NULL,
  error_code text,
  error_message text,
  raw_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  processed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.whatsapp_webhook_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "whatsapp_webhook_events_admin_only" ON public.whatsapp_webhook_events;
CREATE POLICY "whatsapp_webhook_events_admin_only" ON public.whatsapp_webhook_events
  FOR SELECT USING (public.is_super_admin());

-- 6. Safe column-level read guard: ensure businesses cannot mutate WhatsApp sender_type directly via client RLS
-- All updates to business_settings go through server-validated API routes.
