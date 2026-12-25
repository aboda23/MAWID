-- MAWID Phase 3: Subscription Lifecycle, Transactional RPCs & Idempotency

-- 1. Add idempotency_key to subscription_history to prevent duplicate renewals
ALTER TABLE public.subscription_history
  ADD COLUMN IF NOT EXISTS idempotency_key text UNIQUE;

-- 2. Transactional Renewal RPC (handles active, expired, and suspended rules + row locking)
CREATE OR REPLACE FUNCTION public.renew_subscription_tx(
  p_business_id uuid,
  p_days_to_add integer,
  p_admin_id uuid,
  p_notes text DEFAULT '',
  p_idempotency_key text DEFAULT NULL
)
RETURNS public.subscriptions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub public.subscriptions%ROWTYPE;
  v_existing_history public.subscription_history%ROWTYPE;
  v_now timestamptz := now();
  v_base_date timestamptz;
  v_new_expiry timestamptz;
  v_new_status subscription_status;
  v_prev_status subscription_status;
  v_prev_expiry timestamptz;
BEGIN
  IF p_days_to_add IS NULL OR p_days_to_add < 1 OR p_days_to_add > 3650 THEN
    RAISE EXCEPTION 'Invalid renewal duration: must be between 1 and 3650 days';
  END IF;

  -- Idempotency check: if this renewal key was already processed, return current subscription
  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO v_existing_history
    FROM public.subscription_history
    WHERE idempotency_key = p_idempotency_key;

    IF FOUND THEN
      SELECT * INTO v_sub FROM public.subscriptions WHERE id = v_existing_history.subscription_id;
      RETURN v_sub;
    END IF;
  END IF;

  -- Lock subscription row for update
  SELECT * INTO v_sub
  FROM public.subscriptions
  WHERE business_id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subscription not found for business %', p_business_id;
  END IF;

  -- If active and not yet expired, extend from existing expires_at; otherwise start from now
  IF v_sub.expires_at > v_now AND v_sub.status <> 'expired' THEN
    v_base_date := v_sub.expires_at;
  ELSE
    v_base_date := v_now;
  END IF;

  v_new_expiry := v_base_date + make_interval(days => p_days_to_add);

  -- CRITICAL: Renewing a manually suspended account MUST NOT override manual suspension
  IF v_sub.status = 'suspended' THEN
    v_new_status := 'suspended';
  ELSE
    v_new_status := 'active';
  END IF;

  v_prev_status := v_sub.status;
  v_prev_expiry := v_sub.expires_at;

  UPDATE public.subscriptions
  SET
    status = v_new_status,
    duration_days = v_sub.duration_days + p_days_to_add,
    expires_at = v_new_expiry,
    last_renewed_at = v_now,
    updated_at = v_now
  WHERE id = v_sub.id
  RETURNING * INTO v_sub;

  IF v_new_status = 'active' THEN
    UPDATE public.businesses SET is_active = true, updated_at = v_now WHERE id = p_business_id;
  END IF;

  INSERT INTO public.subscription_history (
    business_id,
    subscription_id,
    action,
    days_added,
    previous_expires_at,
    new_expires_at,
    previous_status,
    new_status,
    notes,
    performed_by,
    idempotency_key
  ) VALUES (
    p_business_id,
    v_sub.id,
    'renewed',
    p_days_to_add,
    v_prev_expiry,
    v_new_expiry,
    CASE WHEN v_prev_status = 'suspended' THEN 'suspended'::subscription_status
         WHEN v_base_date = v_now THEN 'expired'::subscription_status
         ELSE 'active'::subscription_status END,
    v_new_status,
    COALESCE(NULLIF(p_notes, ''), format('Renewed for %s days', p_days_to_add)),
    p_admin_id,
    p_idempotency_key
  );

  INSERT INTO public.admin_logs (
    admin_id,
    business_id,
    action,
    entity_type,
    entity_id,
    details
  ) VALUES (
    p_admin_id,
    p_business_id,
    'renew_subscription',
    'subscription',
    v_sub.id,
    jsonb_build_object(
      'days_added', p_days_to_add,
      'new_expires_at', v_new_expiry,
      'resulting_status', v_new_status
    )
  );

  RETURN v_sub;
END;
$$;

-- 3. Transactional Suspend RPC
CREATE OR REPLACE FUNCTION public.suspend_subscription_tx(
  p_business_id uuid,
  p_admin_id uuid,
  p_reason text DEFAULT 'Suspended by administrator'
)
RETURNS public.subscriptions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub public.subscriptions%ROWTYPE;
  v_prev_status subscription_status;
  v_now timestamptz := now();
BEGIN
  SELECT * INTO v_sub
  FROM public.subscriptions
  WHERE business_id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subscription not found for business %', p_business_id;
  END IF;

  v_prev_status := v_sub.status;

  UPDATE public.subscriptions
  SET
    status = 'suspended',
    suspended_at = v_now,
    suspended_reason = COALESCE(NULLIF(p_reason, ''), 'Suspended by administrator'),
    updated_at = v_now
  WHERE id = v_sub.id
  RETURNING * INTO v_sub;

  INSERT INTO public.subscription_history (
    business_id,
    subscription_id,
    action,
    days_added,
    previous_expires_at,
    new_expires_at,
    previous_status,
    new_status,
    notes,
    performed_by
  ) VALUES (
    p_business_id,
    v_sub.id,
    'suspended',
    0,
    v_sub.expires_at,
    v_sub.expires_at,
    v_prev_status,
    'suspended',
    COALESCE(NULLIF(p_reason, ''), 'Suspended by administrator'),
    p_admin_id
  );

  INSERT INTO public.admin_logs (
    admin_id,
    business_id,
    action,
    entity_type,
    entity_id,
    details
  ) VALUES (
    p_admin_id,
    p_business_id,
    'suspend_subscriber',
    'subscription',
    v_sub.id,
    jsonb_build_object('reason', p_reason)
  );

  RETURN v_sub;
END;
$$;

-- 4. Transactional Reactivate RPC
CREATE OR REPLACE FUNCTION public.reactivate_subscription_tx(
  p_business_id uuid,
  p_admin_id uuid,
  p_notes text DEFAULT 'Reactivated by administrator'
)
RETURNS public.subscriptions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub public.subscriptions%ROWTYPE;
  v_prev_status subscription_status;
  v_new_status subscription_status;
  v_now timestamptz := now();
BEGIN
  SELECT * INTO v_sub
  FROM public.subscriptions
  WHERE business_id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subscription not found for business %', p_business_id;
  END IF;

  IF v_sub.expires_at <= v_now THEN
    RAISE EXCEPTION 'Cannot reactivate an expired subscription without renewing';
  END IF;

  v_prev_status := v_sub.status;
  v_new_status := 'active';

  UPDATE public.subscriptions
  SET
    status = v_new_status,
    suspended_at = NULL,
    suspended_reason = NULL,
    updated_at = v_now
  WHERE id = v_sub.id
  RETURNING * INTO v_sub;

  UPDATE public.businesses SET is_active = true, updated_at = v_now WHERE id = p_business_id;

  INSERT INTO public.subscription_history (
    business_id,
    subscription_id,
    action,
    days_added,
    previous_expires_at,
    new_expires_at,
    previous_status,
    new_status,
    notes,
    performed_by
  ) VALUES (
    p_business_id,
    v_sub.id,
    'reactivated',
    0,
    v_sub.expires_at,
    v_sub.expires_at,
    v_prev_status,
    v_new_status,
    COALESCE(NULLIF(p_notes, ''), 'Reactivated by administrator'),
    p_admin_id
  );

  INSERT INTO public.admin_logs (
    admin_id,
    business_id,
    action,
    entity_type,
    entity_id,
    details
  ) VALUES (
    p_admin_id,
    p_business_id,
    'reactivate_subscriber',
    'subscription',
    v_sub.id,
    jsonb_build_object('notes', p_notes)
  );

  RETURN v_sub;
END;
$$;
