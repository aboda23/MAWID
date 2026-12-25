import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/booking/security";
import { normalizePhoneE164 } from "@/lib/whatsapp/phone";

const lookupSchema = z.object({
  bookingReference: z.string().min(4).max(30),
  phone: z.string().min(7).max(30),
  countryCode: z.string().max(8).optional().default("+966"),
});

/**
 * Secure Booking Link Recovery Endpoint.
 * - Strictly rate-limited to prevent enumeration & brute-force attempts.
 * - NEVER reveals whether a phone number or booking reference exists in the database.
 */
export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = checkRateLimit(`lookup:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "تم تجاوز الحد المسموح من المحاولات، يرجى الانتظار دقيقة." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = lookupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "يرجى إدخال رقم المرجع ورقم الجوال بشكل صحيح" },
      { status: 400 }
    );
  }

  const ref = parsed.data.bookingReference.trim().toUpperCase();
  const normalizedPhone = normalizePhoneE164(
    parsed.data.phone,
    parsed.data.countryCode
  );
  const localDigits = parsed.data.phone.replace(/\D/g, "");

  const admin = createAdminClient();
  const { data: booking } = await admin
    .from("bookings")
    .select("id, business_id, booking_reference, customer_name, customer_phone, management_token, appointment_date, start_time")
    .eq("booking_reference", ref)
    .maybeSingle();

  // Verify phone matches (without leaking existence to caller)
  if (booking) {
    const storedDigits = booking.customer_phone.replace(/\D/g, "");
    const inputDigits = normalizedPhone.replace(/\D/g, "");
    const matched =
      storedDigits === inputDigits ||
      (localDigits.length >= 8 && storedDigits.endsWith(localDigits.slice(-8)));

    if (matched) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://mawid.com";
      await admin.from("booking_notifications").upsert(
        {
          business_id: booking.business_id,
          booking_id: booking.id,
          channel: "whatsapp",
          notification_type: "confirmation",
          sender_type: "platform",
          recipient_phone: booking.customer_phone,
          template_name: "booking_confirmation",
          status: "pending",
          scheduled_for: new Date().toISOString(),
          idempotency_key: `recover:${booking.id}:${new Date().toISOString().slice(0, 13)}`,
          payload: {
            customer_name: booking.customer_name,
            management_url: `${appUrl}/booking/${booking.management_token}`,
            booking_reference: booking.booking_reference,
          },
        },
        { onConflict: "idempotency_key", ignoreDuplicates: true }
      );
    }
  }

  // Always return identical generic response to prevent enumeration
  return NextResponse.json({
    ok: true,
    message:
      "إذا كانت البيانات مطابقة لحجز مسجل، سيتم إرسال رابط إدارة الموعد إلى رقم الواتساب الخاص بك.",
  });
}
