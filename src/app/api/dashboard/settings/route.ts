import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { slugifyBusiness } from "@/lib/utils";
import { parseWhatsAppInput } from "@/lib/whatsapp/phone";

const settingsUpdateSchema = z.object({
  name: z.string().min(2).max(120),
  category: z.enum(["clinic", "salon", "other"]),
  description: z.string().max(1000).optional().default(""),
  city: z.string().min(2).max(80),
  address: z.string().max(250).optional().default(""),
  google_maps_url: z.string().max(500).optional().default(""),
  phone: z.string().min(6).max(30),
  whatsapp_number: z.string().max(120).optional().default(""),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  logo_url: z.string().url().nullable().optional(),
  cover_url: z.string().url().nullable().optional(),
  currency: z.string().min(2).max(10).default("SAR"),
  timezone: z.string().min(2).max(60).default("Asia/Riyadh"),
  default_language: z.enum(["ar", "en"]).default("ar"),
  slot_interval_minutes: z.coerce
    .number()
    .int()
    .refine((v) => [10, 15, 20, 30, 45, 60].includes(v)),
  booking_lead_time_minutes: z.coerce.number().int().min(0).max(10080),
  max_advance_days: z.coerce.number().int().min(1).max(365),
  buffer_minutes: z.coerce.number().int().min(0).max(120).optional().default(0),
  cancellation_deadline_hours: z.coerce.number().int().min(0).max(168).optional().default(12),
  reschedule_deadline_hours: z.coerce.number().int().min(0).max(168).optional().default(12),
  allow_auto_employee_assignment: z.boolean().optional().default(true),
});

export async function GET() {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = await createClient();
  const { data: settings } = await supabase
    .from("business_settings")
    .select(
      "id, business_id, timezone, currency, default_language, slot_interval_minutes, booking_lead_time_minutes, max_advance_days, buffer_minutes, cancellation_deadline_hours, reschedule_deadline_hours, allow_auto_employee_assignment"
    )
    .eq("business_id", auth.business.id)
    .single();

  return NextResponse.json({
    business: auth.business,
    settings,
  });
}

export async function PATCH(request: Request) {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = settingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const normalizedSlug = slugifyBusiness(input.slug);
  const waParsed = parseWhatsAppInput(input.whatsapp_number || input.phone);

  // Check slug uniqueness across all businesses using admin client
  const admin = createAdminClient();
  const { data: slugConflict } = await admin
    .from("businesses")
    .select("id")
    .eq("slug", normalizedSlug)
    .neq("id", auth.business.id)
    .maybeSingle();

  if (slugConflict) {
    return NextResponse.json(
      { error: "Public booking slug is already in use" },
      { status: 409 }
    );
  }

  const supabase = await createClient();
  const [{ data: updatedBusiness, error: bizErr }, { data: updatedSettings, error: setErr }] =
    await Promise.all([
      supabase
        .from("businesses")
        .update({
          name: input.name.trim(),
          category: input.category,
          description: input.description.trim(),
          city: input.city.trim(),
          address: input.address.trim(),
          google_maps_url: input.google_maps_url.trim(),
          phone: input.phone.trim(),
          whatsapp_number: waParsed.e164 || input.whatsapp_number.trim(),
          owner_whatsapp_number: waParsed.e164,
          owner_whatsapp_link: waParsed.link,
          slug: normalizedSlug,
          logo_url: input.logo_url ?? auth.business.logo_url,
          cover_url: input.cover_url ?? auth.business.cover_url,
        })
        .eq("id", auth.business.id)
        .select("*")
        .single(),
      supabase
        .from("business_settings")
        .update({
          currency: input.currency,
          timezone: input.timezone,
          default_language: input.default_language,
          slot_interval_minutes: input.slot_interval_minutes,
          booking_lead_time_minutes: input.booking_lead_time_minutes,
          max_advance_days: input.max_advance_days,
          buffer_minutes: input.buffer_minutes,
          cancellation_deadline_hours: input.cancellation_deadline_hours,
          reschedule_deadline_hours: input.reschedule_deadline_hours,
          allow_auto_employee_assignment: input.allow_auto_employee_assignment,
        })
        .eq("business_id", auth.business.id)
        .select(
          "id, business_id, timezone, currency, default_language, slot_interval_minutes, booking_lead_time_minutes, max_advance_days, buffer_minutes, cancellation_deadline_hours, reschedule_deadline_hours, allow_auto_employee_assignment"
        )
        .single(),
    ]);

  if (bizErr || setErr) {
    return NextResponse.json(
      { error: bizErr?.message || setErr?.message || "Update failed" },
      { status: 500 }
    );
  }

  return NextResponse.json({
    business: updatedBusiness,
    settings: updatedSettings,
  });
}
