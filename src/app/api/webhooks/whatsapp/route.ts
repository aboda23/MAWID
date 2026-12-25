import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Meta WhatsApp Cloud API Webhook Verification
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expectedToken = process.env.META_WA_WEBHOOK_VERIFY_TOKEN;

  if (mode === "subscribe" && expectedToken && token === expectedToken && challenge) {
    return new Response(challenge, { status: 200 });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

interface MetaStatusItem {
  id: string;
  status: "sent" | "delivered" | "read" | "failed";
  timestamp: string;
  errors?: Array<{ code?: number; title?: string; message?: string }>;
}

interface MetaWebhookBody {
  entry?: Array<{
    changes?: Array<{
      value?: {
        statuses?: MetaStatusItem[];
      };
    }>;
  }>;
}

// Meta Delivery Status Updates (sent / delivered / read / failed)
export async function POST(request: Request) {
  let payload: MetaWebhookBody;
  try {
    payload = (await request.json()) as MetaWebhookBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const admin = createAdminClient();
  let updatedCount = 0;

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const item of change.value?.statuses ?? []) {
        if (!item.id || !item.status) continue;
        const eventKey = `${item.id}:${item.status}:${item.timestamp || ""}`;
        const err = item.errors?.[0];

        // Deduplicate webhook events
        const { error: insertErr } = await admin
          .from("whatsapp_webhook_events")
          .insert({
            event_key: eventKey,
            provider_message_id: item.id,
            status: item.status,
            error_code: err?.code ? String(err.code) : null,
            error_message: err?.message || err?.title || null,
            raw_payload: item as unknown as Record<string, unknown>,
          });

        if (insertErr) {
          // Duplicate event — safely ignore
          continue;
        }

        const updateFields: Record<string, unknown> = {
          status: item.status,
        };
        if (item.status === "failed" && err) {
          updateFields.error_message = `[${err.code ?? "META"}] ${err.message || err.title || "Delivery failed"}`;
        }

        await admin
          .from("booking_notifications")
          .update(updateFields)
          .eq("provider_message_id", item.id);

        updatedCount++;
      }
    }
  }

  return NextResponse.json({ received: true, updatedCount });
}
