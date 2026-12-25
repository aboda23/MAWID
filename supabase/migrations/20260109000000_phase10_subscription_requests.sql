-- MAWID Phase 10: Subscription Inquiries Table for Marketing Landing Page

DO $$ BEGIN
  CREATE TYPE inquiry_status AS ENUM ('pending', 'contacted', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.subscription_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name text NOT NULL,
  owner_name text NOT NULL,
  business_type business_category NOT NULL DEFAULT 'clinic',
  whatsapp_number text NOT NULL,
  whatsapp_link text NOT NULL DEFAULT '',
  city text NOT NULL,
  requested_plan text NOT NULL DEFAULT 'growth'
    CHECK (requested_plan IN ('free', 'growth', 'unlimited')),
  message text NOT NULL DEFAULT '',
  status inquiry_status NOT NULL DEFAULT 'pending',
  admin_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscription_requests_status_created
  ON public.subscription_requests(status, created_at DESC);

ALTER TABLE public.subscription_requests ENABLE ROW LEVEL SECURITY;

-- Only Super Admin can view or update inquiries.
-- Public inserts are routed strictly through validated, rate-limited API endpoint.
DROP POLICY IF EXISTS "subscription_requests_super_admin_only" ON public.subscription_requests;
CREATE POLICY "subscription_requests_super_admin_only" ON public.subscription_requests
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
