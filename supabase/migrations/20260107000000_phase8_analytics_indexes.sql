-- MAWID Phase 8: Performance Indexes for Analytics & Reports
-- No duplicate tables created; reuses existing bookings, services, employees, subscriptions, and notifications.

CREATE INDEX IF NOT EXISTS idx_bookings_analytics_business_date_status
  ON public.bookings(business_id, appointment_date, status);

CREATE INDEX IF NOT EXISTS idx_bookings_analytics_business_service
  ON public.bookings(business_id, service_id, appointment_date);

CREATE INDEX IF NOT EXISTS idx_bookings_analytics_business_employee
  ON public.bookings(business_id, employee_id, appointment_date);

CREATE INDEX IF NOT EXISTS idx_subscription_history_analytics_action_date
  ON public.subscription_history(action, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_platform_date
  ON public.bookings(appointment_date, status);
