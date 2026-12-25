-- MAWID Phase 9: Customer Experience & Self-Service Booking Portal

-- 1. Extend bookings with customer self-service confirmation, cancellation metadata & token hashing
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS customer_confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_by text CHECK (cancelled_by IN ('customer', 'business', 'system')),
  ADD COLUMN IF NOT EXISTS cancellation_reason text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS management_token_hash text UNIQUE,
  ADD COLUMN IF NOT EXISTS management_token_expires_at timestamptz;

-- 2. Backfill management_token_expires_at (60 days after appointment_date) & SHA-256 hash for existing rows
UPDATE public.bookings
SET
  management_token_hash = encode(digest(management_token::text, 'sha256'), 'hex'),
  management_token_expires_at = ((appointment_date + interval '60 days')::timestamptz)
WHERE management_token_hash IS NULL;

-- 3. Lookup index for booking recovery (reference + phone)
CREATE INDEX IF NOT EXISTS idx_bookings_lookup_ref_phone
  ON public.bookings(booking_reference, customer_phone);
