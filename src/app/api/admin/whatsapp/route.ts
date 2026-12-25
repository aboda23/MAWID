import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminApi } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildWhatsAppLink, isValidE164, normalizePhoneE164 } from "@/lib/whatsapp/phone";

const patchAdminWhatsAppSchema = z.object({
  businessId: z.string().uuid(),
  ownerWhatsappNumber: z.string().optional(),
  ownerWhatsappCountryCode: z.string().optional().default("+966"),
  whatsappSenderType: z.enum(["platform", "business"]).optional(),
  whatsappConnectionStatus: z
    .enum(["not_connected", "pending", "connected", "error"])
    .optional(),
  whatsappTemplateStatus: z.enum(["pending", "approved", "rejected"]).optional(),
  whatsappConnectedPhone: z.string().max(30).optional(),
  whatsappPhoneNumberId: z.string().max(120).optional(),
  whatsappBusinessAccountId: z.string().max(120).optional(),
});

export async function GET() {
  const auth = await requireSuperAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  const [{ data: businesses }, { data: settings }, { data: notifications }] =
    await Promise.all([
      admin
        .from("businesses")
        .select("id, name, owner_name, slug, phone, owner_whatsapp_number, owner_whatsapp_link")
        .order("created_at", { ascending: false }),
      admin
        .from("business_settings")
        // Explicitly exclude whatsapp_access_token_encrypted so secrets are NEVER sent to frontend
        .select(
          "business_id, whatsapp_enabled, whatsapp_sender_type, whatsapp_connection_status, whatsapp_template_status, whatsapp_connected_phone, whatsapp_phone_number_id, whatsapp_business_account_id"
        ),
      admin
        .from("booking_notifications")
        .select("id, business_id, notification_type, sender_type, status, error_message, attempt_count, created_at, sent_at")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

  const settingsMap = new Map(
    (settings ?? []).map((s) => [s.business_id, s])
  );

  const items = (businesses ?? []).map((b) => ({
    ...b,
    whatsapp: settingsMap.get(b.id) ?? null,
  }));

  const totals = {
    total: (notifications ?? []).length,
    sent: (notifications ?? []).filter((n) => ["sent", "delivered", "read"].includes(n.status)).length,
    failed: (notifications ?? []).filter((n) => n.status === "failed").length,
    blocked: (notifications ?? []).filter((n) => n.status === "blocked").length,
    pending: (notifications ?? []).filter((n) => n.status === "pending").length,
  };

  const recentErrors = (notifications ?? [])
    .filter((n) => n.status === "failed" || n.status === "blocked")
    .slice(0, 15);

  return NextResponse.json({
    businesses: items,
    totals,
    recentErrors,
  });
}

export async function PATCH(request: Request) {
  const auth = await requireSuperAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = patchAdminWhatsAppSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const admin = createAdminClient();

  if (input.ownerWhatsappNumber !== undefined) {
    const normalized = normalizePhoneE164(
      input.ownerWhatsappNumber,
      input.ownerWhatsappCountryCode
    );
    if (normalized && !isValidE164(normalized)) {
      return NextResponse.json(
        { error: "Invalid international WhatsApp phone number (E.164)" },
        { status: 400 }
      );
    }
    const link = normalized ? buildWhatsAppLink(normalized) : "";
    await admin
      .from("businesses")
      .update({
        owner_whatsapp_number: normalized,
        owner_whatsapp_link: link,
      })
      .eq("id", input.businessId);
  }

  const settingsPatch: Record<string, unknown> = {};
  if (input.whatsappSenderType !== undefined)
    settingsPatch.whatsapp_sender_type = input.whatsappSenderType;
  if (input.whatsappConnectionStatus !== undefined)
    settingsPatch.whatsapp_connection_status = input.whatsappConnectionStatus;
  if (input.whatsappTemplateStatus !== undefined)
    settingsPatch.whatsapp_template_status = input.whatsappTemplateStatus;
  if (input.whatsappConnectedPhone !== undefined)
    settingsPatch.whatsapp_connected_phone = input.whatsappConnectedPhone;
  if (input.whatsappPhoneNumberId !== undefined)
    settingsPatch.whatsapp_phone_number_id = input.whatsappPhoneNumberId;
  if (input.whatsappBusinessAccountId !== undefined)
    settingsPatch.whatsapp_business_account_id = input.whatsappBusinessAccountId;

  if (Object.keys(settingsPatch).length > 0) {
    await admin
      .from("business_settings")
      .update(settingsPatch)
      .eq("business_id", input.businessId);
  }

  await admin.from("admin_logs").insert({
    admin_id: auth.ctx.user.id,
    business_id: input.businessId,
    action: "update_whatsapp_config",
    entity_type: "business_settings",
    entity_id: input.businessId,
    details: {
      sender_type: input.whatsappSenderType,
      connection_status: input.whatsappConnectionStatus,
      template_status: input.whatsappTemplateStatus,
    },
  });

  return NextResponse.json({ updated: true });
}
