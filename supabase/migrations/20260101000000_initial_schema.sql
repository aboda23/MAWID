-- MAWID (موعد) - Complete Multi-Tenant SaaS Database Schema
-- Phase 1 & 2 Foundation + Full Normalized Schema for All Phases

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- ============================================================================
-- ENUMS
-- ============================================================================
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('super_admin', 'subscriber', 'staff');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE business_category AS ENUM ('clinic', 'salon', 'other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE subscription_status AS ENUM ('active', 'expired', 'suspended');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE subscription_action AS ENUM (
    'created',
    'renewed',
    'suspended',
    'reactivated',
    'expired',
    'edited'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE booking_status AS ENUM (
    'pending',
    'confirmed',
    'waiting',
    'completed',
    'cancelled',
    'no_show'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE notification_channel AS ENUM ('whatsapp', 'sms', 'email');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE notification_type AS ENUM (
    'confirmation',
    'reminder_24h',
    'reschedule',
    'cancellation',
    'thank_you'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE notification_status AS ENUM ('pending', 'sent', 'failed', 'skipped');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================================
-- 1. BUSINESSES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.businesses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  owner_name text NOT NULL,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  category business_category NOT NULL DEFAULT 'clinic',
  email text NOT NULL,
  phone text NOT NULL,
  city text NOT NULL,
  address text NOT NULL DEFAULT '',
  logo_url text,
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_businesses_slug ON public.businesses(slug);
CREATE INDEX IF NOT EXISTS idx_businesses_owner_id ON public.businesses(owner_id);

-- ============================================================================
-- 2. PROFILES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  role user_role NOT NULL DEFAULT 'subscriber',
  business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  preferred_locale text NOT NULL DEFAULT 'ar' CHECK (preferred_locale IN ('ar', 'en')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_business_id ON public.profiles(business_id);

-- ============================================================================
-- 3. SUBSCRIPTIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL UNIQUE REFERENCES public.businesses(id) ON DELETE CASCADE,
  status subscription_status NOT NULL DEFAULT 'active',
  duration_days integer NOT NULL CHECK (duration_days > 0),
  start_date timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  suspended_at timestamptz,
  suspended_reason text,
  last_renewed_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_status_expires ON public.subscriptions(status, expires_at);

-- ============================================================================
-- 4. SUBSCRIPTION HISTORY
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.subscription_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  action subscription_action NOT NULL,
  days_added integer NOT NULL DEFAULT 0,
  previous_expires_at timestamptz,
  new_expires_at timestamptz,
  previous_status subscription_status,
  new_status subscription_status NOT NULL,
  notes text,
  performed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscription_history_business_id ON public.subscription_history(business_id, created_at DESC);

-- ============================================================================
-- 5. SERVICES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text DEFAULT '',
  price numeric(10, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  duration_minutes integer NOT NULL DEFAULT 30 CHECK (duration_minutes > 0 AND duration_minutes <= 480),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_services_business_id ON public.services(business_id, is_active);

-- ============================================================================
-- 6. EMPLOYEES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  job_title text NOT NULL DEFAULT '',
  specialty text DEFAULT '',
  avatar_url text,
  phone text,
  email text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employees_business_id ON public.employees(business_id, is_active);

-- ============================================================================
-- 7. EMPLOYEE SERVICES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.employee_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (employee_id, service_id)
);

CREATE INDEX IF NOT EXISTS idx_employee_services_business_id ON public.employee_services(business_id);

-- ============================================================================
-- 8. WORKING HOURS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.working_hours (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  employee_id uuid REFERENCES public.employees(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  is_closed boolean NOT NULL DEFAULT false,
  start_time time,
  end_time time,
  break_start time,
  break_end time,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    is_closed = true OR (start_time IS NOT NULL AND end_time IS NOT NULL AND start_time < end_time)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_working_hours_unique
  ON public.working_hours (business_id, COALESCE(employee_id, '00000000-0000-0000-0000-000000000000'::uuid), day_of_week);

-- ============================================================================
-- 9. BLOCKED SLOTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.blocked_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  employee_id uuid REFERENCES public.employees(id) ON DELETE CASCADE,
  blocked_date date NOT NULL,
  start_time time,
  end_time time,
  is_full_day boolean NOT NULL DEFAULT false,
  reason text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    is_full_day = true OR (start_time IS NOT NULL AND end_time IS NOT NULL AND start_time < end_time)
  )
);

CREATE INDEX IF NOT EXISTS idx_blocked_slots_lookup ON public.blocked_slots(business_id, blocked_date, employee_id);

-- ============================================================================
-- 10. BOOKINGS (With Database-Level Double-Booking Exclusion Constraint)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  appointment_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  price_snapshot numeric(10, 2) NOT NULL DEFAULT 0,
  status booking_status NOT NULL DEFAULT 'confirmed',
  management_token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (start_time < end_time)
);

-- Prevent double-booking the same employee for overlapping time ranges
-- while allowing cancelled or no_show slots to be re-booked
ALTER TABLE public.bookings
  DROP CONSTRAINT IF EXISTS no_overlapping_employee_bookings;

ALTER TABLE public.bookings
  ADD CONSTRAINT no_overlapping_employee_bookings
  EXCLUDE USING gist (
    employee_id WITH =,
    tsrange((appointment_date + start_time), (appointment_date + end_time), '[)') WITH &&
  )
  WHERE (status NOT IN ('cancelled', 'no_show'));

CREATE INDEX IF NOT EXISTS idx_bookings_business_date ON public.bookings(business_id, appointment_date);
CREATE INDEX IF NOT EXISTS idx_bookings_employee_date ON public.bookings(employee_id, appointment_date);
CREATE INDEX IF NOT EXISTS idx_bookings_management_token ON public.bookings(management_token);

-- ============================================================================
-- 11. BOOKING NOTIFICATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.booking_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  channel notification_channel NOT NULL DEFAULT 'whatsapp',
  notification_type notification_type NOT NULL,
  recipient_phone text NOT NULL,
  template_name text NOT NULL,
  status notification_status NOT NULL DEFAULT 'pending',
  scheduled_for timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  provider_message_id text,
  error_message text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_booking_notifications_pending
  ON public.booking_notifications(status, scheduled_for)
  WHERE status = 'pending';

-- ============================================================================
-- 12. BUSINESS SETTINGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.business_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL UNIQUE REFERENCES public.businesses(id) ON DELETE CASCADE,
  timezone text NOT NULL DEFAULT 'Asia/Riyadh',
  currency text NOT NULL DEFAULT 'SAR',
  default_language text NOT NULL DEFAULT 'ar' CHECK (default_language IN ('ar', 'en')),
  slot_interval_minutes integer NOT NULL DEFAULT 30 CHECK (slot_interval_minutes IN (10, 15, 20, 30, 45, 60)),
  booking_lead_time_minutes integer NOT NULL DEFAULT 60 CHECK (booking_lead_time_minutes >= 0),
  max_advance_days integer NOT NULL DEFAULT 30 CHECK (max_advance_days > 0 AND max_advance_days <= 365),
  whatsapp_enabled boolean NOT NULL DEFAULT false,
  whatsapp_phone_number_id text,
  whatsapp_business_account_id text,
  whatsapp_access_token_encrypted text,
  whatsapp_send_thank_you boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 13. ADMIN LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.admin_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_logs_created_at ON public.admin_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_logs_business_id ON public.admin_logs(business_id);

-- ============================================================================
-- TRIGGERS FOR updated_at
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'businesses', 'profiles', 'subscriptions', 'services',
    'employees', 'working_hours', 'bookings', 'business_settings'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ============================================================================
-- SECURITY & SUBSCRIPTION HELPER FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT role = 'super_admin' FROM public.profiles WHERE id = auth.uid()), false);
$$;

CREATE OR REPLACE FUNCTION public.current_user_business_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT business_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_business_active(p_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.businesses b
    JOIN public.subscriptions s ON s.business_id = b.id
    WHERE b.id = p_business_id
      AND b.is_active = true
      AND s.status = 'active'
      AND s.expires_at > now()
  );
$$;

-- Automatic expiration job function (called by cron / scheduled API)
CREATE OR REPLACE FUNCTION public.expire_overdue_subscriptions()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer := 0;
  v_sub RECORD;
BEGIN
  FOR v_sub IN
    SELECT id, business_id, expires_at, status
    FROM public.subscriptions
    WHERE status = 'active' AND expires_at <= now()
    FOR UPDATE
  LOOP
    UPDATE public.subscriptions
    SET status = 'expired', updated_at = now()
    WHERE id = v_sub.id;

    INSERT INTO public.subscription_history (
      business_id,
      subscription_id,
      action,
      days_added,
      previous_expires_at,
      new_expires_at,
      previous_status,
      new_status,
      notes
    ) VALUES (
      v_sub.business_id,
      v_sub.id,
      'expired',
      0,
      v_sub.expires_at,
      v_sub.expires_at,
      v_sub.status,
      'expired',
      'Automatically expired by system upon reaching expiration date.'
    );

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.working_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_super_admin());

CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE USING (id = auth.uid() OR public.is_super_admin())
  WITH CHECK (id = auth.uid() OR public.is_super_admin());

CREATE POLICY "profiles_admin_insert" ON public.profiles
  FOR INSERT WITH CHECK (public.is_super_admin());

-- BUSINESSES
CREATE POLICY "businesses_select_admin_owner_or_public_active" ON public.businesses
  FOR SELECT USING (
    public.is_super_admin()
    OR id = public.current_user_business_id()
    OR public.is_business_active(id)
  );

CREATE POLICY "businesses_admin_all" ON public.businesses
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "businesses_owner_update" ON public.businesses
  FOR UPDATE USING (
    id = public.current_user_business_id() AND public.is_business_active(id)
  ) WITH CHECK (
    id = public.current_user_business_id() AND public.is_business_active(id)
  );

-- SUBSCRIPTIONS & HISTORY (Subscribers can read their own; only Super Admin mutates)
CREATE POLICY "subscriptions_select_own_or_admin" ON public.subscriptions
  FOR SELECT USING (
    public.is_super_admin() OR business_id = public.current_user_business_id()
  );

CREATE POLICY "subscriptions_admin_all" ON public.subscriptions
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "subscription_history_select_own_or_admin" ON public.subscription_history
  FOR SELECT USING (
    public.is_super_admin() OR business_id = public.current_user_business_id()
  );

CREATE POLICY "subscription_history_admin_insert" ON public.subscription_history
  FOR INSERT WITH CHECK (public.is_super_admin());

-- BUSINESS-OWNED TABLES (Strict tenant isolation + active subscription check)
CREATE POLICY "services_select" ON public.services
  FOR SELECT USING (
    public.is_super_admin()
    OR business_id = public.current_user_business_id()
    OR (is_active = true AND public.is_business_active(business_id))
  );

CREATE POLICY "services_manage" ON public.services
  FOR ALL USING (
    public.is_super_admin()
    OR (business_id = public.current_user_business_id() AND public.is_business_active(business_id))
  ) WITH CHECK (
    public.is_super_admin()
    OR (business_id = public.current_user_business_id() AND public.is_business_active(business_id))
  );

CREATE POLICY "employees_select" ON public.employees
  FOR SELECT USING (
    public.is_super_admin()
    OR business_id = public.current_user_business_id()
    OR (is_active = true AND public.is_business_active(business_id))
  );

CREATE POLICY "employees_manage" ON public.employees
  FOR ALL USING (
    public.is_super_admin()
    OR (business_id = public.current_user_business_id() AND public.is_business_active(business_id))
  ) WITH CHECK (
    public.is_super_admin()
    OR (business_id = public.current_user_business_id() AND public.is_business_active(business_id))
  );

CREATE POLICY "employee_services_select" ON public.employee_services
  FOR SELECT USING (
    public.is_super_admin()
    OR business_id = public.current_user_business_id()
    OR public.is_business_active(business_id)
  );

CREATE POLICY "employee_services_manage" ON public.employee_services
  FOR ALL USING (
    public.is_super_admin()
    OR (business_id = public.current_user_business_id() AND public.is_business_active(business_id))
  ) WITH CHECK (
    public.is_super_admin()
    OR (business_id = public.current_user_business_id() AND public.is_business_active(business_id))
  );

CREATE POLICY "working_hours_select" ON public.working_hours
  FOR SELECT USING (
    public.is_super_admin()
    OR business_id = public.current_user_business_id()
    OR public.is_business_active(business_id)
  );

CREATE POLICY "working_hours_manage" ON public.working_hours
  FOR ALL USING (
    public.is_super_admin()
    OR (business_id = public.current_user_business_id() AND public.is_business_active(business_id))
  ) WITH CHECK (
    public.is_super_admin()
    OR (business_id = public.current_user_business_id() AND public.is_business_active(business_id))
  );

CREATE POLICY "blocked_slots_select" ON public.blocked_slots
  FOR SELECT USING (
    public.is_super_admin()
    OR business_id = public.current_user_business_id()
    OR public.is_business_active(business_id)
  );

CREATE POLICY "blocked_slots_manage" ON public.blocked_slots
  FOR ALL USING (
    public.is_super_admin()
    OR (business_id = public.current_user_business_id() AND public.is_business_active(business_id))
  ) WITH CHECK (
    public.is_super_admin()
    OR (business_id = public.current_user_business_id() AND public.is_business_active(business_id))
  );

-- BOOKINGS (Public bookings are created via validated server API routes; subscribers see only their business)
CREATE POLICY "bookings_select_tenant" ON public.bookings
  FOR SELECT USING (
    public.is_super_admin() OR business_id = public.current_user_business_id()
  );

CREATE POLICY "bookings_manage_tenant" ON public.bookings
  FOR ALL USING (
    public.is_super_admin()
    OR (business_id = public.current_user_business_id() AND public.is_business_active(business_id))
  ) WITH CHECK (
    public.is_super_admin()
    OR (business_id = public.current_user_business_id() AND public.is_business_active(business_id))
  );

-- BOOKING NOTIFICATIONS
CREATE POLICY "booking_notifications_tenant" ON public.booking_notifications
  FOR ALL USING (
    public.is_super_admin() OR business_id = public.current_user_business_id()
  ) WITH CHECK (
    public.is_super_admin() OR business_id = public.current_user_business_id()
  );

-- BUSINESS SETTINGS
CREATE POLICY "business_settings_select" ON public.business_settings
  FOR SELECT USING (
    public.is_super_admin() OR business_id = public.current_user_business_id()
  );

CREATE POLICY "business_settings_manage" ON public.business_settings
  FOR ALL USING (
    public.is_super_admin()
    OR (business_id = public.current_user_business_id() AND public.is_business_active(business_id))
  ) WITH CHECK (
    public.is_super_admin()
    OR (business_id = public.current_user_business_id() AND public.is_business_active(business_id))
  );

-- ADMIN LOGS (Super Admin only)
CREATE POLICY "admin_logs_super_admin_only" ON public.admin_logs
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ============================================================================
-- STORAGE BUCKET FOR BUSINESS LOGOS & EMPLOYEE AVATARS
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('mawid-media', 'mawid-media', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "mawid_media_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'mawid-media');

CREATE POLICY "mawid_media_auth_upload" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'mawid-media' AND auth.role() = 'authenticated');

CREATE POLICY "mawid_media_auth_update" ON storage.objects
  FOR UPDATE USING (bucket_id = 'mawid-media' AND auth.role() = 'authenticated');

CREATE POLICY "mawid_media_auth_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'mawid-media' AND auth.role() = 'authenticated');
