import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

// Lightweight loader for .env.local so no extra dependency is needed
const envPath = path.resolve(process.cwd(), ".env.local");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
  );
  process.exit(1);
}

const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const OWNER_WA = "+201070459789";
const OWNER_WA_LINK = "https://wa.me/201070459789";

const ADMIN_EMAIL = process.env.DEMO_ADMIN_EMAIL || "admin@mawid.com";
const ADMIN_PASSWORD = process.env.DEMO_ADMIN_PASSWORD || "MawidAdmin@2026";

const SUB_EMAIL = process.env.DEMO_SUB_EMAIL || "clinic@mawid.com";
const SUB_PASSWORD = process.env.DEMO_SUB_PASSWORD || "MawidClinic@2026";
const SUB_SLUG = "noor-clinic";

async function ensureUser(email, password, fullName, role) {
  const { data: list } = await admin.auth.admin.listUsers();
  const existing = list?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (existing) return existing;

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, role },
  });
  if (error || !data.user) {
    throw new Error(`Failed creating user ${email}: ${error?.message}`);
  }
  return data.user;
}

async function main() {
  // 1. Super Admin
  const adminUser = await ensureUser(
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    "مدير منصة موعد",
    "super_admin"
  );
  await admin.from("profiles").upsert({
    id: adminUser.id,
    full_name: "مدير منصة موعد",
    email: ADMIN_EMAIL,
    phone: OWNER_WA,
    role: "super_admin",
    preferred_locale: "ar",
  });

  // 2. Subscriber Auth User
  const subUser = await ensureUser(
    SUB_EMAIL,
    SUB_PASSWORD,
    "د. سارة أحمد",
    "subscriber"
  );

  // 3. Business (with owner WhatsApp +201070459789)
  let { data: business } = await admin
    .from("businesses")
    .select("*")
    .eq("slug", SUB_SLUG)
    .maybeSingle();

  if (!business) {
    const { data, error } = await admin
      .from("businesses")
      .insert({
        name: "عيادة النور التجريبية",
        owner_name: "د. سارة أحمد",
        slug: SUB_SLUG,
        category: "clinic",
        email: SUB_EMAIL,
        phone: OWNER_WA,
        owner_whatsapp_number: OWNER_WA,
        owner_whatsapp_link: OWNER_WA_LINK,
        whatsapp_number: OWNER_WA,
        city: "القاهرة",
        address: "مدينة نصر - شارع عباس العقاد",
        description: "عيادة تجريبية لاختبار نظام حجز المواعيد موعد",
        owner_id: subUser.id,
        is_active: true,
      })
      .select("*")
      .single();
    if (error) throw error;
    business = data;
  } else {
    const { data } = await admin
      .from("businesses")
      .update({
        owner_whatsapp_number: OWNER_WA,
        owner_whatsapp_link: OWNER_WA_LINK,
        whatsapp_number: OWNER_WA,
      })
      .eq("id", business.id)
      .select("*")
      .single();
    business = data ?? business;
  }

  // 4. Subscriber Profile
  await admin.from("profiles").upsert({
    id: subUser.id,
    full_name: "د. سارة أحمد",
    email: SUB_EMAIL,
    phone: OWNER_WA,
    role: "subscriber",
    business_id: business.id,
    preferred_locale: "ar",
  });

  // 5. Business Settings
  await admin.from("business_settings").upsert(
    {
      business_id: business.id,
      timezone: "Africa/Cairo",
      currency: "EGP",
      default_language: "ar",
      slot_interval_minutes: 30,
      booking_lead_time_minutes: 30,
      max_advance_days: 30,
      buffer_minutes: 0,
      cancellation_deadline_hours: 12,
      reschedule_deadline_hours: 12,
      allow_auto_employee_assignment: true,
      whatsapp_enabled: true,
      whatsapp_sender_type: "platform",
      whatsapp_send_confirmations: true,
      whatsapp_send_reminders: true,
    },
    { onConflict: "business_id" }
  );

  // 6. Active 30-day Subscription
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  await admin.from("subscriptions").upsert(
    {
      business_id: business.id,
      status: "active",
      duration_days: 30,
      start_date: now.toISOString(),
      expires_at: expiresAt.toISOString(),
      created_by: adminUser.id,
    },
    { onConflict: "business_id" }
  );

  // 7. Service & Employee
  const { data: service } = await admin
    .from("services")
    .insert({
      business_id: business.id,
      name: "كشف واستشارة",
      description: "جلسة كشف عام واستشارة طبية",
      price: 300,
      duration_minutes: 30,
      is_active: true,
    })
    .select("*")
    .single();

  const { data: employee } = await admin
    .from("employees")
    .insert({
      business_id: business.id,
      name: "د. سارة أحمد",
      job_title: "طبيبة",
      specialty: "طب عام",
      phone: OWNER_WA,
      email: SUB_EMAIL,
      is_active: true,
    })
    .select("*")
    .single();

  if (service && employee) {
    await admin.from("employee_services").upsert(
      {
        business_id: business.id,
        employee_id: employee.id,
        service_id: service.id,
      },
      { onConflict: "employee_id,service_id" }
    );
  }

  // 8. Working Hours (Sun–Sat, Friday closed)
  const hours = Array.from({ length: 7 }, (_, day) => ({
    business_id: business.id,
    employee_id: null,
    day_of_week: day,
    is_closed: day === 5,
    start_time: day === 5 ? null : "09:00:00",
    end_time: day === 5 ? null : "19:00:00",
  }));
  await admin.from("working_hours").delete().eq("business_id", business.id).is("employee_id", null);
  await admin.from("working_hours").insert(hours);

  // 9. Sample Customer Booking (tomorrow or Sunday if Friday)
  const bookingDate = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
  if (bookingDate.getUTCDay() === 5) bookingDate.setUTCDate(bookingDate.getUTCDate() + 1);
  const dateStr = bookingDate.toISOString().slice(0, 10);

  let sampleBooking = null;
  if (service && employee) {
    const { data } = await admin
      .from("bookings")
      .insert({
        business_id: business.id,
        service_id: service.id,
        employee_id: employee.id,
        customer_name: "أحمد محمد (تجريبي)",
        customer_phone: OWNER_WA,
        customer_email: "customer@example.com",
        appointment_date: dateStr,
        start_time: "11:00:00",
        end_time: "11:30:00",
        duration_minutes: 30,
        price_snapshot: 300,
        status: "confirmed",
        booking_reference: "MWD-DEMO01",
        notes: "حجز تجريبي لاختبار النظام",
      })
      .select("*")
      .single();
    sampleBooking = data;
  }

  console.log("=== MAWID DEMO SEED COMPLETE ===");
  console.log(`Super Admin: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  console.log(`Subscriber : ${SUB_EMAIL} / ${SUB_PASSWORD}`);
  console.log(`Public Page: http://localhost:3000/${SUB_SLUG}`);
  console.log(`Owner WA   : ${OWNER_WA} (${OWNER_WA_LINK})`);
  if (sampleBooking) {
    console.log(`Booking Ref: ${sampleBooking.booking_reference}`);
    console.log(
      `Manage URL : http://localhost:3000/booking/${sampleBooking.management_token}`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
