import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/booking/security";
import { buildWhatsAppLink, isValidE164, normalizePhoneE164 } from "@/lib/whatsapp/phone";

const requestSchema = z.object({
  businessName: z.string().min(2).max(120),
  ownerName: z.string().min(2).max(120),
  businessType: z.enum(["clinic", "salon", "other"]).default("clinic"),
  countryCode: z.string().max(8).optional().default("+966"),
  whatsappNumber: z.string().min(7).max(30),
  city: z.string().min(2).max(80),
  requestedPlan: z.enum(["free", "growth", "unlimited"]).default("growth"),
  message: z.string().max(1000).optional().default(""),
  // Honeypot anti-spam field (must stay empty)
  website: z.string().max(200).optional().default(""),
});

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = checkRateLimit(`inquiry:${ip}`, 5, 60 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "تم إرسال عدة طلبات مؤخراً، يرجى المحاولة لاحقاً." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "يرجى التحقق من جميع الحقول المطلوبة" },
      { status: 400 }
    );
  }

  const input = parsed.data;

  // Silently accept honeypot bot submissions without inserting
  if (input.website && input.website.trim().length > 0) {
    return NextResponse.json({ ok: true, id: "ignored" }, { status: 201 });
  }

  const normalizedPhone = normalizePhoneE164(
    input.whatsappNumber,
    input.countryCode
  );
  if (!isValidE164(normalizedPhone)) {
    return NextResponse.json(
      { error: "يرجى إدخال رقم واتساب صحيح بالصيغة الدولية" },
      { status: 400 }
    );
  }

  const waLink = buildWhatsAppLink(normalizedPhone);
  const admin = createAdminClient();

  const { data: created, error } = await admin
    .from("subscription_requests")
    .insert({
      business_name: input.businessName.trim(),
      owner_name: input.ownerName.trim(),
      business_type: input.businessType,
      whatsapp_number: normalizedPhone,
      whatsapp_link: waLink,
      city: input.city.trim(),
      requested_plan: input.requestedPlan,
      message: input.message.trim(),
      status: "pending",
    })
    .select("id, status")
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: "تعذر إرسال الطلب حالياً، يرجى المحاولة مرة أخرى." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, request: created }, { status: 201 });
}
