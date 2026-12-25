import { NextResponse } from "next/server";
import { requireSuperAdminApi } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { computePlatformAnalytics } from "@/lib/analytics/calculations";

export async function GET() {
  const auth = await requireSuperAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  const [
    { data: businesses },
    { data: subscriptions },
    { data: history },
    { data: bookings },
    { data: notifications },
  ] = await Promise.all([
    admin.from("businesses").select("id, name, slug, city, is_active"),
    admin.from("subscriptions").select("business_id, status, expires_at"),
    admin.from("subscription_history").select("action, created_at"),
    admin.from("bookings").select("business_id, appointment_date, status"),
    admin.from("booking_notifications").select("status"),
  ]);

  const analytics = computePlatformAnalytics({
    businesses: businesses ?? [],
    subscriptions: subscriptions ?? [],
    history: history ?? [],
    bookings: bookings ?? [],
    notifications: notifications ?? [],
  });

  return NextResponse.json(analytics);
}
