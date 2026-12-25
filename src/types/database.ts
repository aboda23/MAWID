export type UserRole = "super_admin" | "subscriber" | "staff";
export type BusinessCategory = "clinic" | "salon" | "other";
export type SubscriptionStatus = "active" | "expired" | "suspended";
export type SubscriptionAction =
  | "created"
  | "renewed"
  | "suspended"
  | "reactivated"
  | "expired"
  | "edited";

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "waiting"
  | "completed"
  | "cancelled"
  | "no_show";

export type Locale = "ar" | "en";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  business_id: string | null;
  preferred_locale: Locale;
  created_at: string;
  updated_at: string;
}

export interface Business {
  id: string;
  name: string;
  owner_name: string;
  slug: string;
  category: BusinessCategory;
  email: string;
  phone: string;
  city: string;
  address: string;
  logo_url: string | null;
  cover_url: string | null;
  description: string;
  google_maps_url: string;
  whatsapp_number: string;
  owner_whatsapp_number: string;
  owner_whatsapp_link: string;
  owner_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Service {
  id: string;
  business_id: string;
  name: string;
  description: string;
  price: number;
  duration_minutes: number;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Employee {
  id: string;
  business_id: string;
  name: string;
  job_title: string;
  specialty: string;
  avatar_url: string | null;
  phone: string | null;
  email: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EmployeeService {
  id: string;
  business_id: string;
  employee_id: string;
  service_id: string;
  created_at: string;
}

export interface WorkingHour {
  id: string;
  business_id: string;
  employee_id: string | null;
  day_of_week: number;
  is_closed: boolean;
  start_time: string | null;
  end_time: string | null;
  break_start: string | null;
  break_end: string | null;
  created_at: string;
  updated_at: string;
}

export interface BlockedSlot {
  id: string;
  business_id: string;
  employee_id: string | null;
  blocked_date: string;
  start_time: string | null;
  end_time: string | null;
  is_full_day: boolean;
  reason: string;
  created_at: string;
}

export interface Booking {
  id: string;
  business_id: string;
  service_id: string;
  employee_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  appointment_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  price_snapshot: number;
  status: BookingStatus;
  management_token: string;
  booking_reference: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface Subscription {
  id: string;
  business_id: string;
  status: SubscriptionStatus;
  duration_days: number;
  start_date: string;
  expires_at: string;
  suspended_at: string | null;
  suspended_reason: string | null;
  last_renewed_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SubscriptionHistory {
  id: string;
  business_id: string;
  subscription_id: string;
  action: SubscriptionAction;
  days_added: number;
  previous_expires_at: string | null;
  new_expires_at: string | null;
  previous_status: SubscriptionStatus | null;
  new_status: SubscriptionStatus;
  notes: string | null;
  performed_by: string | null;
  created_at: string;
}

export interface BusinessSettings {
  id: string;
  business_id: string;
  timezone: string;
  currency: string;
  default_language: Locale;
  slot_interval_minutes: number;
  booking_lead_time_minutes: number;
  max_advance_days: number;
  buffer_minutes: number;
  cancellation_deadline_hours: number;
  reschedule_deadline_hours: number;
  allow_auto_employee_assignment: boolean;
  announcement_text?: string;
  announcement_enabled?: boolean;
  whatsapp_enabled: boolean;
  whatsapp_sender_type: "platform" | "business";
  whatsapp_connection_status: "not_connected" | "pending" | "connected" | "error";
  whatsapp_template_status: "pending" | "approved" | "rejected";
  whatsapp_connected_phone: string;
  whatsapp_phone_number_id: string | null;
  whatsapp_business_account_id: string | null;
  whatsapp_access_token_encrypted: string | null;
  whatsapp_send_confirmations: boolean;
  whatsapp_send_reminders: boolean;
  whatsapp_send_thank_you: boolean;
  whatsapp_review_url: string;
  created_at: string;
  updated_at: string;
}

export interface AdminLog {
  id: string;
  admin_id: string | null;
  business_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface BookingStatusHistory {
  id: string;
  business_id: string;
  booking_id: string;
  previous_status: BookingStatus | null;
  new_status: BookingStatus;
  reason: string;
  changed_by: string | null;
  changed_by_role: string;
  created_at: string;
}

export interface BookingChangeHistory {
  id: string;
  business_id: string;
  booking_id: string;
  previous_date: string;
  previous_start_time: string;
  previous_end_time: string;
  previous_employee_id: string;
  new_date: string;
  new_start_time: string;
  new_end_time: string;
  new_employee_id: string;
  reason: string;
  changed_by: string | null;
  created_at: string;
}

export interface SubscriberWithSubscription extends Business {
  subscription: Subscription | null;
}
