import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminApi } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { slugifyBusiness } from "@/lib/utils";
import { buildWhatsAppLink, isValidE164, normalizePhoneE164 } from "@/lib/whatsapp/phone";

const updateSubscriberSchema = z.object({
  businessName: z.string().min(2).max(120),
  ownerName: z.string().min(2).max(120),
  category: z.enum(["clinic", "salon", "other"]),
  email: z.string().email(),
  phone: z.string().min(6).max(30),
  ownerWhatsappNumber: z.string().max(30).optional(),
  ownerWhatsappCountryCode: z.string().max(8).optional().default("+966"),
  city: z.string().min(2).max(80),
  address: z.string().max(250).optional().default(""),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = updateSubscriberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const normalizedSlug = slugifyBusiness(input.slug);
  const waPatch: Record<string, string> = {};
  if (input.ownerWhatsappNumber !== undefined && input.ownerWhatsappNumber.trim()) {
    const normalizedWa = normalizePhoneE164(
      input.ownerWhatsappNumber,
      input.ownerWhatsappCountryCode
    );
    if (!isValidE164(normalizedWa)) {
      return NextResponse.json(
        { error: "Invalid WhatsApp phone number" },
        { status: 400 }
      );
    }
    waPatch.owner_whatsapp_number = normalizedWa;
    waPatch.owner_whatsapp_link = buildWhatsAppLink(normalizedWa);
  }
  const admin = createAdminClient();

  const { data: slugConflict } = await admin
    .from("businesses")
    .select("id")
    .eq("slug", normalizedSlug)
    .neq("id", id)
    .maybeSingle();

  if (slugConflict) {
    return NextResponse.json(
      { error: "Business slug is already taken" },
      { status: 409 }
    );
  }

  const { data: updated, error } = await admin
    .from("businesses")
    .update({
      name: input.businessName.trim(),
      owner_name: input.ownerName.trim(),
      category: input.category,
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      ...waPatch,
      city: input.city.trim(),
      address: input.address.trim(),
      slug: normalizedSlug,
    })
    .eq("id", id)
    .select("*, subscriptions(*)")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: error?.message || "Subscriber not found" },
      { status: 404 }
    );
  }

  await admin.from("admin_logs").insert({
    admin_id: auth.ctx.user.id,
    business_id: id,
    action: "edit_subscriber",
    entity_type: "business",
    entity_id: id,
    details: { slug: normalizedSlug, name: input.businessName },
  });

  const sub = Array.isArray(updated.subscriptions)
    ? updated.subscriptions[0] ?? null
    : updated.subscriptions ?? null;
  const { subscriptions: _ignored, ...rest } = updated;
  void _ignored;

  return NextResponse.json({ subscriber: { ...rest, subscription: sub } });
}
