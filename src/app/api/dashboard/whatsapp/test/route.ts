import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  resolveSenderCredentials,
  sendWhatsAppTemplateMessage,
} from "@/lib/whatsapp/cloud-api";
import { buildConfirmationTemplate } from "@/lib/whatsapp/templates";

const testSchema = z.object({
  toPhone: z.string().min(8).max(25),
});

export async function POST(request: Request) {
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

  const parsed = testSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid phone number" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: settings } = await admin
    .from("business_settings")
    .select(
      "whatsapp_sender_type, whatsapp_connection_status, whatsapp_phone_number_id, whatsapp_access_token_encrypted"
    )
    .eq("business_id", auth.business.id)
    .single();

  const senderType =
    settings?.whatsapp_sender_type === "business" ? "business" : "platform";

  const credResult = resolveSenderCredentials({
    senderType,
    businessPhoneNumberId: settings?.whatsapp_phone_number_id,
    businessAccessToken: settings?.whatsapp_access_token_encrypted,
    businessConnectionStatus: settings?.whatsapp_connection_status,
  });

  if (!credResult.ok) {
    return NextResponse.json(
      {
        error: credResult.errorMessage,
        code: credResult.errorCode,
        senderType,
      },
      { status: 400 }
    );
  }

  const result = await sendWhatsAppTemplateMessage({
    toPhone: parsed.data.toPhone,
    credentials: credResult.credentials,
    template: buildConfirmationTemplate({
      customerName: "عميل تجريبي",
      businessName: auth.business.name,
      serviceName: "رسالة اختبار",
      employeeName: "منصة موعد",
      dateTimeLabel: new Date().toISOString().slice(0, 16).replace("T", " "),
      businessAddress: auth.business.city,
      managementUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://mawid.com"}/${auth.business.slug}`,
    }),
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.errorMessage,
        code: result.errorCode,
        senderType,
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    sent: true,
    senderType,
    providerMessageId: result.providerMessageId,
  });
}
