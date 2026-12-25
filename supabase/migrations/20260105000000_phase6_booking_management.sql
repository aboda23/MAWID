-- MAWID Phase 6: Booking Management System (Status History & Change History)

-- 1. Booking Status History
CREATE TABLE IF NOT EXISTS public.booking_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  previous_status booking_status,
  new_status booking_status NOT NULL,
  reason text NOT NULL DEFAULT '',
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_by_role text NOT NULL DEFAULT 'subscriber',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_booking_status_history_booking
  ON public.booking_status_history(booking_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_booking_status_history_business
  ON public.booking_status_history(business_id, created_at DESC);

-- 2. Booking Change History (Reschedules / Employee Reassignments)
CREATE TABLE IF NOT EXISTS public.booking_change_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  previous_date date NOT NULL,
  previous_start_time time NOT NULL,
  previous_end_time time NOT NULL,
  previous_employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  new_date date NOT NULL,
  new_start_time time NOT NULL,
  new_end_time time NOT NULL,
  new_employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  reason text NOT NULL DEFAULT '',
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_booking_change_history_booking
  ON public.booking_change_history(booking_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_booking_change_history_business
  ON public.booking_change_history(business_id, created_at DESC);

-- 3. Row Level Security Policies (Strict Tenant Isolation + Active Subscription)
ALTER TABLE public.booking_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_change_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "booking_status_history_select_tenant" ON public.booking_status_history;
CREATE POLICY "booking_status_history_select_tenant" ON public.booking_status_history
  FOR SELECT USING (
    public.is_super_admin()
    OR business_id = public.current_user_business_id()
  );

DROP POLICY IF EXISTS "booking_status_history_insert_tenant" ON public.booking_status_history;
CREATE POLICY "booking_status_history_insert_tenant" ON public.booking_status_history
  FOR INSERT WITH CHECK (
    public.is_super_admin()
    OR (
      business_id = public.current_user_business_id()
      AND public.is_business_active(business_id)
    )
  );

DROP POLICY IF EXISTS "booking_change_history_select_tenant" ON public.booking_change_history;
CREATE POLICY "booking_change_history_select_tenant" ON public.booking_change_history
  FOR SELECT USING (
    public.is_super_admin()
    OR business_id = public.current_user_business_id()
  );

DROP POLICY IF EXISTS "booking_change_history_insert_tenant" ON public.booking_change_history;
CREATE POLICY "booking_change_history_insert_tenant" ON public.booking_change_history
  FOR INSERT WITH CHECK (
    public.is_super_admin()
    OR (
      business_id = public.current_user_business_id()
      AND public.is_business_active(business_id)
    )
  );
