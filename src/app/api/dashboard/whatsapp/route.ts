import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

const updateWhatsAppSettingsSchema = z.object({
  whatsapp_send_confirmations: z.boolean().optional(),
  whatsapp_send_reminders: z.boolean().optional(),
  whatsapp_send_thank_you: z.boolean().optional(),
  whatsapp_review_url: z.string().max(400).optional(),
});

export async function GET() {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = await createClient();
  const [{ data: settings }, { data: history }] = await Promise.all([
    supabase
      .from("business_settings")
      // NEVER select whatsapp_access_token_encrypted
      .select(
        "whatsapp_enabled, whatsapp_sender_type, whatsapp_connection_status, whatsapp_template_status, whatsapp_connected_phone, whatsapp_send_confirmations, whatsapp_send_reminders, whatsapp_send_thank_you, whatsapp_review_url"
      )
      .eq("business_id", auth.business.id)
      .single(),
    supabase
      .from("booking_notifications")
      .select(
        "id, booking_id, notification_type, sender_type, recipient_phone, status, scheduled_for, sent_at, error_message, attempt_count, created_at"
      )
      .eq("business_id", auth.business.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return NextResponse.json({
    owner_whatsapp_number: auth.business.owner_whatsapp_number || "",
    owner_whatsapp_link: auth.business.owner_whatsapp_link || "",
    settings,
    history: history ?? [],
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

  const parsed = updateWhatsAppSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("business_settings")
    .update(parsed.data)
    .eq("business_id", auth.business.id)
    .select(
      "whatsapp_enabled, whatsapp_sender_type, whatsapp_connection_status, whatsapp_template_status, whatsapp_connected_phone, whatsapp_send_confirmations, whatsapp_send_reminders, whatsapp_send_thank_you, whatsapp_review_url"
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ settings: updated });
}
