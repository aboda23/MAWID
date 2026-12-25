import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminApi } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateSecurePassword, slugifyBusiness } from "@/lib/utils";
import { calculateExpirationDate } from "@/lib/subscription/lifecycle";
import { buildWhatsAppLink, isValidE164, normalizePhoneE164 } from "@/lib/whatsapp/phone";

const createSubscriberSchema = z.object({
  businessName: z.string().min(2).max(120),
  ownerName: z.string().min(2).max(120),
  category: z.enum(["clinic", "salon", "other"]).default("clinic"),
  email: z.string().email(),
  phone: z.string().min(6).max(30),
  ownerWhatsappNumber: z.string().min(6).max(30).optional(),
  ownerWhatsappCountryCode: z.string().max(8).optional().default("+966"),
  whatsappSenderType: z.enum(["platform", "business"]).optional().default("platform"),
  city: z.string().min(2).max(80),
  address: z.string().max(250).optional().default(""),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain lowercase letters, numbers, and hyphens only"),
  startDate: z.string().min(1),
  durationDays: z.coerce.number().int().min(1).max(3650),
  initialStatus: z.enum(["active", "suspended"]).optional().default("active"),
  password: z.string().min(8).max(100).optional(),
});

export async function GET() {
  const auth = await requireSuperAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  const { data: businesses, error } = await admin
    .from("businesses")
    .select("*, subscriptions(*)")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const formatted = (businesses ?? []).map((b) => {
    const sub = Array.isArray(b.subscriptions)
      ? b.subscriptions[0] ?? null
      : b.subscriptions ?? null;
    const { subscriptions: _ignored, ...rest } = b;
    void _ignored;
    return { ...rest, subscription: sub };
  });

  return NextResponse.json({ subscribers: formatted });
}

export async function POST(request: Request) {
  const auth = await requireSuperAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createSubscriberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const normalizedSlug = slugifyBusiness(input.slug);
  const rawWa = input.ownerWhatsappNumber?.trim() || input.phone.trim();
  const normalizedWa = normalizePhoneE164(rawWa, input.ownerWhatsappCountryCode);
  if (!isValidE164(normalizedWa)) {
    return NextResponse.json(
      { error: "Invalid WhatsApp phone number (must be valid international format)" },
      { status: 400 }
    );
  }
  const waLink = buildWhatsAppLink(normalizedWa);
  const password = input.password?.trim() || generateSecurePassword(14);
  const admin = createAdminClient();

  // Check slug uniqueness
  const { data: existingSlug } = await admin
    .from("businesses")
    .select("id")
    .eq("slug", normalizedSlug)
    .maybeSingle();

  if (existingSlug) {
    return NextResponse.json(
      { error: "Business slug is already in use" },
      { status: 409 }
    );
  }

  // 1. Create Supabase Auth user
  const { data: createdUser, error: userError } = await admin.auth.admin.createUser({
    email: input.email.trim().toLowerCase(),
    password,
    email_confirm: true,
    user_metadata: {
      full_name: input.ownerName,
      role: "subscriber",
    },
  });

  if (userError || !createdUser.user) {
    return NextResponse.json(
      { error: userError?.message || "Failed to create auth user" },
      { status: 400 }
    );
  }

  const userId = createdUser.user.id;

  try {
    // 2. Create Business
    const { data: business, error: bizError } = await admin
      .from("businesses")
      .insert({
        name: input.businessName.trim(),
        owner_name: input.ownerName.trim(),
        slug: normalizedSlug,
        category: input.category,
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        owner_whatsapp_number: normalizedWa,
        owner_whatsapp_link: waLink,
        city: input.city.trim(),
        address: input.address.trim(),
        owner_id: userId,
        is_active: true,
      })
      .select("*")
      .single();

    if (bizError || !business) {
      throw new Error(bizError?.message || "Failed to create business");
    }

    // 3. Create Profile
    const { error: profileError } = await admin.from("profiles").insert({
      id: userId,
      full_name: input.ownerName.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      role: "subscriber",
      business_id: business.id,
      preferred_locale: "ar",
    });

    if (profileError) {
      throw new Error(profileError.message);
    }

    // 4. Create default Business Settings
    await admin.from("business_settings").insert({
      business_id: business.id,
      whatsapp_sender_type: input.whatsappSenderType,
      whatsapp_enabled: true,
    });

    // 5. Calculate dates & create Subscription
    const startDate = new Date(input.startDate);
    const expiresAt = calculateExpirationDate(startDate, input.durationDays);
    const computedStatus =
      input.initialStatus === "suspended"
        ? "suspended"
        : expiresAt.getTime() > Date.now()
          ? "active"
          : "expired";

    const { data: subscription, error: subError } = await admin
      .from("subscriptions")
      .insert({
        business_id: business.id,
        status: computedStatus,
        duration_days: input.durationDays,
        start_date: startDate.toISOString(),
        expires_at: expiresAt.toISOString(),
        suspended_at: computedStatus === "suspended" ? new Date().toISOString() : null,
        suspended_reason:
          computedStatus === "suspended" ? "Initial status set to suspended" : null,
        created_by: auth.ctx.user.id,
      })
      .select("*")
      .single();

    if (subError || !subscription) {
      throw new Error(subError?.message || "Failed to create subscription");
    }

    // 6. Log subscription history & admin action
    await Promise.all([
      admin.from("subscription_history").insert({
        business_id: business.id,
        subscription_id: subscription.id,
        action: "created",
        days_added: input.durationDays,
        previous_expires_at: null,
        new_expires_at: expiresAt.toISOString(),
        previous_status: null,
        new_status: subscription.status,
        notes: "Initial subscriber account creation",
        performed_by: auth.ctx.user.id,
      }),
      admin.from("admin_logs").insert({
        admin_id: auth.ctx.user.id,
        business_id: business.id,
        action: "create_subscriber",
        entity_type: "business",
        entity_id: business.id,
        details: {
          slug: normalizedSlug,
          duration_days: input.durationDays,
          expires_at: expiresAt.toISOString(),
        },
      }),
    ]);

    return NextResponse.json(
      {
        subscriber: { ...business, subscription },
        credentials: {
          email: input.email.trim().toLowerCase(),
          password,
          loginUrl: "/login",
          publicBookingUrl: `/${normalizedSlug}`,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    // Rollback auth user (cascades profile/business if linked)
    await admin.auth.admin.deleteUser(userId);
    const message = err instanceof Error ? err.message : "Failed to create subscriber";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
