-- MAWID Phase 5: Public Booking System, Booking Rules & Atomic Double-Booking Protection

-- 1. Extend bookings with customer_email, duration_minutes, and booking_reference
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS customer_email text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS duration_minutes integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS booking_reference text UNIQUE;

-- 2. Extend business_settings with Phase 5 booking rules
ALTER TABLE public.business_settings
  ADD COLUMN IF NOT EXISTS buffer_minutes integer NOT NULL DEFAULT 0 CHECK (buffer_minutes >= 0 AND buffer_minutes <= 120),
  ADD COLUMN IF NOT EXISTS cancellation_deadline_hours integer NOT NULL DEFAULT 12 CHECK (cancellation_deadline_hours >= 0 AND cancellation_deadline_hours <= 168),
  ADD COLUMN IF NOT EXISTS reschedule_deadline_hours integer NOT NULL DEFAULT 12 CHECK (reschedule_deadline_hours >= 0 AND reschedule_deadline_hours <= 168),
  ADD COLUMN IF NOT EXISTS allow_auto_employee_assignment boolean NOT NULL DEFAULT true;

-- 3. Atomic transactional booking function (prevents race conditions & double booking)
CREATE OR REPLACE FUNCTION public.create_public_booking_tx(
  p_business_id uuid,
  p_service_id uuid,
  p_employee_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_appointment_date date,
  p_start_time time,
  p_notes text DEFAULT '',
  p_booking_reference text DEFAULT NULL
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service public.services%ROWTYPE;
  v_employee public.employees%ROWTYPE;
  v_settings public.business_settings%ROWTYPE;
  v_dow smallint;
  v_wh public.working_hours%ROWTYPE;
  v_end_time time;
  v_booking public.bookings%ROWTYPE;
  v_ref text;
BEGIN
  -- 1. Verify business & active subscription
  IF NOT public.is_business_active(p_business_id) THEN
    RAISE EXCEPTION 'BUSINESS_INACTIVE: Business subscription is expired or suspended';
  END IF;

  -- 2. Verify active service belonging to business
  SELECT * INTO v_service
  FROM public.services
  WHERE id = p_service_id AND business_id = p_business_id AND is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SERVICE_UNAVAILABLE: Selected service is inactive or not found';
  END IF;

  -- 3. Verify active employee belonging to business & assigned to service
  SELECT e.* INTO v_employee
  FROM public.employees e
  JOIN public.employee_services es ON es.employee_id = e.id
  WHERE e.id = p_employee_id
    AND e.business_id = p_business_id
    AND e.is_active = true
    AND es.service_id = p_service_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'EMPLOYEE_UNAVAILABLE: Selected employee is inactive or not assigned to this service';
  END IF;

  SELECT * INTO v_settings
  FROM public.business_settings
  WHERE business_id = p_business_id;

  v_end_time := (p_start_time + make_interval(mins => v_service.duration_minutes))::time;

  IF v_end_time <= p_start_time THEN
    RAISE EXCEPTION 'INVALID_TIME: Appointment cannot cross midnight';
  END IF;

  -- 4. Verify working hours (employee-specific first, fallback to business default)
  v_dow := EXTRACT(DOW FROM p_appointment_date)::smallint;

  SELECT * INTO v_wh
  FROM public.working_hours
  WHERE business_id = p_business_id
    AND employee_id = p_employee_id
    AND day_of_week = v_dow;

  IF NOT FOUND THEN
    SELECT * INTO v_wh
    FROM public.working_hours
    WHERE business_id = p_business_id
      AND employee_id IS NULL
      AND day_of_week = v_dow;
  END IF;

  IF NOT FOUND OR v_wh.is_closed = true THEN
    RAISE EXCEPTION 'OUTSIDE_WORKING_HOURS: Business or employee is closed on this day';
  END IF;

  IF p_start_time < v_wh.start_time OR v_end_time > v_wh.end_time THEN
    RAISE EXCEPTION 'OUTSIDE_WORKING_HOURS: Selected time is outside working hours';
  END IF;

  IF v_wh.break_start IS NOT NULL AND v_wh.break_end IS NOT NULL THEN
    IF p_start_time < v_wh.break_end AND v_end_time > v_wh.break_start THEN
      RAISE EXCEPTION 'OUTSIDE_WORKING_HOURS: Selected time overlaps break period';
    END IF;
  END IF;

  -- 5. Verify no blocked slots (business-wide or employee-specific)
  IF EXISTS (
    SELECT 1 FROM public.blocked_slots bs
    WHERE bs.business_id = p_business_id
      AND bs.blocked_date = p_appointment_date
      AND (bs.employee_id IS NULL OR bs.employee_id = p_employee_id)
      AND (
        bs.is_full_day = true
        OR (p_start_time < bs.end_time AND v_end_time > bs.start_time)
      )
  ) THEN
    RAISE EXCEPTION 'SLOT_BLOCKED: Selected date or time is blocked';
  END IF;

  v_ref := COALESCE(NULLIF(p_booking_reference, ''), 'MWD-' || upper(substr(md5(gen_random_uuid()::text), 1, 6)));

  -- 6. Insert booking (database GIST exclusion constraint prevents concurrent double-booking)
  INSERT INTO public.bookings (
    business_id,
    service_id,
    employee_id,
    customer_name,
    customer_phone,
    customer_email,
    appointment_date,
    start_time,
    end_time,
    duration_minutes,
    price_snapshot,
    status,
    booking_reference,
    notes
  ) VALUES (
    p_business_id,
    p_service_id,
    p_employee_id,
    trim(p_customer_name),
    trim(p_customer_phone),
    COALESCE(trim(p_customer_email), ''),
    p_appointment_date,
    p_start_time,
    v_end_time,
    v_service.duration_minutes,
    v_service.price,
    'confirmed',
    v_ref,
    COALESCE(trim(p_notes), '')
  )
  RETURNING * INTO v_booking;

  -- 7. Queue confirmation notification record for Phase 6
  INSERT INTO public.booking_notifications (
    business_id,
    booking_id,
    channel,
    notification_type,
    recipient_phone,
    template_name,
    status,
    scheduled_for,
    payload
  ) VALUES (
    p_business_id,
    v_booking.id,
    'whatsapp',
    'confirmation',
    trim(p_customer_phone),
    'booking_confirmation',
    'pending',
    now(),
    jsonb_build_object(
      'booking_reference', v_ref,
      'customer_name', trim(p_customer_name),
      'appointment_date', p_appointment_date,
      'start_time', p_start_time
    )
  );

  RETURN v_booking;
END;
$$;
