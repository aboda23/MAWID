import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { evaluateSubscriptionAccess } from "@/lib/subscription/lifecycle";
import {
  computeBackoffMinutes,
  resolveSenderCredentials,
  sendWhatsAppTemplateMessage,
  type WhatsAppSenderType,
} from "./cloud-api";
import {
  buildConfirmationTemplate,
  buildReminder24hTemplate,
  buildThankYouTemplate,
} from "./templates";

const MAX_ATTEMPTS = 3;

export async function cancelPendingBookingNotifications(
  businessId: string,
  bookingId: string,
  types: string[] = ["reminder_24h", "confirmation"]
) {
  const admin = createAdminClient();
  await admin
    .from("booking_notifications")
    .update({ status: "cancelled" })
    .eq("business_id", businessId)
    .eq("booking_id", bookingId)
    .in("notification_type", types)
    .eq("status", "pending");
}

export async function scheduleBookingConfirmationAndReminder(params: {
  businessId: string;
  bookingId: string;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  employeeName: string;
  appointmentDate: string;
  startTime: string;
  businessName: string;
  businessAddress: string;
  managementToken: string;
}) {
  const admin = createAdminClient();
  const { data: settings } = await admin
    .from("business_settings")
    .select("whatsapp_sender_type, whatsapp_send_confirmations, whatsapp_send_reminders")
    .eq("business_id", params.businessId)
    .single();

  const senderType: WhatsAppSenderType =
    settings?.whatsapp_sender_type === "business" ? "business" : "platform";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://mawid.com";
  const managementUrl = `${appUrl}/booking/${params.managementToken}`;
  const dateTimeLabel = `${params.appointmentDate} ${params.startTime.slice(0, 5)}`;

  const rows: Array<Record<string, unknown>> = [];

  if (settings?.whatsapp_send_confirmations !== false) {
    rows.push({
      business_id: params.businessId,
      booking_id: params.bookingId,
      channel: "whatsapp",
      notification_type: "confirmation",
      sender_type: senderType,
      recipient_phone: params.customerPhone,
      template_name: "booking_confirmation",
      status: "pending",
      scheduled_for: new Date().toISOString(),
      idempotency_key: `confirm:${params.bookingId}`,
      payload: {
        customer_name: params.customerName,
        business_name: params.businessName,
        service_name: params.serviceName,
        employee_name: params.employeeName,
        date_time_label: dateTimeLabel,
        business_address: params.businessAddress,
        management_url: managementUrl,
      },
    });
  }

  if (settings?.whatsapp_send_reminders !== false) {
    const apptMs = new Date(`${params.appointmentDate}T${params.startTime.slice(0, 5)}:00Z`).getTime();
    const reminderMs = apptMs - 24 * 60 * 60 * 1000;
    if (reminderMs > Date.now()) {
      rows.push({
        business_id: params.businessId,
        booking_id: params.bookingId,
        channel: "whatsapp",
        notification_type: "reminder_24h",
        sender_type: senderType,
        recipient_phone: params.customerPhone,
        template_name: "appointment_reminder_24h",
        status: "pending",
        scheduled_for: new Date(reminderMs).toISOString(),
        idempotency_key: `remind24:${params.bookingId}:${params.appointmentDate}:${params.startTime.slice(0, 5)}`,
        payload: {
          customer_name: params.customerName,
          business_name: params.businessName,
          service_name: params.serviceName,
          employee_name: params.employeeName,
          date_time_label: dateTimeLabel,
          management_url: managementUrl,
        },
      });
    }
  }

  if (rows.length > 0) {
    await admin
      .from("booking_notifications")
      .upsert(rows, { onConflict: "idempotency_key", ignoreDuplicates: true });
  }
}

export async function rescheduleBookingReminder(params: {
  businessId: string;
  bookingId: string;
  newDate: string;
  newStartTime: string;
}) {
  await cancelPendingBookingNotifications(params.businessId, params.bookingId, [
    "reminder_24h",
  ]);

  const admin = createAdminClient();
  const [{ data: booking }, { data: settings }] = await Promise.all([
    admin.from("bookings").select("*").eq("id", params.bookingId).single(),
    admin
      .from("business_settings")
      .select("whatsapp_sender_type, whatsapp_send_reminders")
      .eq("business_id", params.businessId)
      .single(),
  ]);

  if (!booking || settings?.whatsapp_send_reminders === false) return;

  const apptMs = new Date(`${params.newDate}T${params.newStartTime.slice(0, 5)}:00Z`).getTime();
  const reminderMs = apptMs - 24 * 60 * 60 * 1000;
  if (reminderMs <= Date.now()) return;

  const [{ data: business }, { data: service }, { data: employee }] =
    await Promise.all([
      admin.from("businesses").select("name").eq("id", params.businessId).single(),
      admin.from("services").select("name").eq("id", booking.service_id).single(),
      admin.from("employees").select("name").eq("id", booking.employee_id).single(),
    ]);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://mawid.com";
  await admin.from("booking_notifications").upsert(
    {
      business_id: params.businessId,
      booking_id: params.bookingId,
      channel: "whatsapp",
      notification_type: "reminder_24h",
      sender_type: settings?.whatsapp_sender_type === "business" ? "business" : "platform",
      recipient_phone: booking.customer_phone,
      template_name: "appointment_reminder_24h",
      status: "pending",
      scheduled_for: new Date(reminderMs).toISOString(),
      idempotency_key: `remind24:${params.bookingId}:${params.newDate}:${params.newStartTime.slice(0, 5)}`,
      payload: {
        customer_name: booking.customer_name,
        business_name: business?.name ?? "",
        service_name: service?.name ?? "",
        employee_name: employee?.name ?? "",
        date_time_label: `${params.newDate} ${params.newStartTime.slice(0, 5)}`,
        management_url: `${appUrl}/booking/${booking.management_token}`,
      },
    },
    { onConflict: "idempotency_key", ignoreDuplicates: true }
  );
}

export async function scheduleThankYouNotification(
  businessId: string,
  bookingId: string
) {
  await cancelPendingBookingNotifications(businessId, bookingId, ["reminder_24h"]);

  const admin = createAdminClient();
  const { data: settings } = await admin
    .from("business_settings")
    .select("whatsapp_send_thank_you, whatsapp_sender_type, whatsapp_review_url")
    .eq("business_id", businessId)
    .single();

  if (!settings?.whatsapp_send_thank_you) return;

  const [{ data: booking }, { data: business }] = await Promise.all([
    admin.from("bookings").select("*").eq("id", bookingId).single(),
    admin.from("businesses").select("name").eq("id", businessId).single(),
  ]);

  if (!booking) return;

  const scheduledFor = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  await admin.from("booking_notifications").upsert(
    {
      business_id: businessId,
      booking_id: bookingId,
      channel: "whatsapp",
      notification_type: "thank_you",
      sender_type: settings.whatsapp_sender_type === "business" ? "business" : "platform",
      recipient_phone: booking.customer_phone,
      template_name: "post_visit_thank_you",
      status: "pending",
      scheduled_for: scheduledFor,
      idempotency_key: `thankyou:${bookingId}`,
      payload: {
        customer_name: booking.customer_name,
        business_name: business?.name ?? "",
        review_url: settings.whatsapp_review_url || "",
      },
    },
    { onConflict: "idempotency_key", ignoreDuplicates: true }
  );
}

export async function processDueWhatsAppNotifications(
  limit = 50,
  fetchImpl?: typeof fetch
): Promise<{
  processed: number;
  sent: number;
  failed: number;
  blocked: number;
  cancelled: number;
}> {
  const admin = createAdminClient();
  const stats = { processed: 0, sent: 0, failed: 0, blocked: 0, cancelled: 0 };

  const { data: due } = await admin
    .from("booking_notifications")
    .select("*")
    .eq("channel", "whatsapp")
    .eq("status", "pending")
    .lte("scheduled_for", new Date().toISOString())
    .order("scheduled_for", { ascending: true })
    .limit(limit);

  for (const notif of due ?? []) {
    stats.processed++;

    // Optimistic lock to prevent duplicate sends across concurrent workers
    const { data: locked } = await admin
      .from("booking_notifications")
      .update({
        status: "processing",
        last_attempt_at: new Date().toISOString(),
        attempt_count: (notif.attempt_count ?? 0) + 1,
      })
      .eq("id", notif.id)
      .eq("status", "pending")
      .select("*")
      .maybeSingle();

    if (!locked) continue;

    // Validate booking state
    const { data: booking } = await admin
      .from("bookings")
      .select("status")
      .eq("id", notif.booking_id)
      .single();

    if (
      !booking ||
      booking.status === "cancelled" ||
      (notif.notification_type === "reminder_24h" && booking.status === "completed")
    ) {
      await admin
        .from("booking_notifications")
        .update({ status: "cancelled", error_message: "Booking cancelled or completed" })
        .eq("id", notif.id);
      stats.cancelled++;
      continue;
    }

    // Validate active business subscription
    const [{ data: business }, { data: subscription }, { data: settings }] =
      await Promise.all([
        admin.from("businesses").select("is_active").eq("id", notif.business_id).single(),
        admin
          .from("subscriptions")
          .select("status, expires_at")
          .eq("business_id", notif.business_id)
          .single(),
        admin
          .from("business_settings")
          .select(
            "whatsapp_sender_type, whatsapp_connection_status, whatsapp_phone_number_id, whatsapp_access_token_encrypted"
          )
          .eq("business_id", notif.business_id)
          .single(),
      ]);

    const access = evaluateSubscriptionAccess(
      subscription ?? null,
      business?.is_active ?? false
    );
    if (!access.allowed) {
      await admin
        .from("booking_notifications")
        .update({
          status: "blocked",
          error_message: `Subscription ${access.effectiveStatus}`,
        })
        .eq("id", notif.id);
      stats.blocked++;
      continue;
    }

    const senderType: WhatsAppSenderType =
      settings?.whatsapp_sender_type === "business" ? "business" : "platform";

    const credResult = resolveSenderCredentials({
      senderType,
      businessPhoneNumberId: settings?.whatsapp_phone_number_id,
      businessAccessToken: settings?.whatsapp_access_token_encrypted,
      businessConnectionStatus: settings?.whatsapp_connection_status,
    });

    if (!credResult.ok) {
      await admin
        .from("booking_notifications")
        .update({
          status: "blocked",
          sender_type: senderType,
          error_message: credResult.errorMessage,
        })
        .eq("id", notif.id);
      stats.blocked++;
      continue;
    }

    const payload = (notif.payload ?? {}) as Record<string, string>;
    const template =
      notif.notification_type === "reminder_24h"
        ? buildReminder24hTemplate({
            customerName: payload.customer_name || "",
            businessName: payload.business_name || "",
            serviceName: payload.service_name || "",
            employeeName: payload.employee_name || "",
            dateTimeLabel: payload.date_time_label || "",
            managementUrl: payload.management_url || "",
          })
        : notif.notification_type === "thank_you"
          ? buildThankYouTemplate({
              customerName: payload.customer_name || "",
              businessName: payload.business_name || "",
              reviewUrl: payload.review_url || undefined,
            })
          : buildConfirmationTemplate({
              customerName: payload.customer_name || "",
              businessName: payload.business_name || "",
              serviceName: payload.service_name || "",
              employeeName: payload.employee_name || "",
              dateTimeLabel: payload.date_time_label || "",
              businessAddress: payload.business_address || "",
              managementUrl: payload.management_url || "",
            });

    const result = await sendWhatsAppTemplateMessage({
      toPhone: notif.recipient_phone,
      credentials: credResult.credentials,
      template,
      fetchImpl,
    });

    if (result.ok) {
      await admin
        .from("booking_notifications")
        .update({
          status: "sent",
          sender_type: senderType,
          sent_at: new Date().toISOString(),
          provider_message_id: result.providerMessageId ?? null,
          provider_response: result.providerResponse ?? {},
          error_message: null,
        })
        .eq("id", notif.id);
      stats.sent++;
    } else {
      const attempt = (notif.attempt_count ?? 0) + 1;
      const shouldRetry = result.retryable && attempt < MAX_ATTEMPTS;
      const nextRetry = shouldRetry
        ? new Date(Date.now() + computeBackoffMinutes(attempt) * 60 * 1000).toISOString()
        : notif.scheduled_for;

      await admin
        .from("booking_notifications")
        .update({
          status: shouldRetry ? "pending" : "failed",
          sender_type: senderType,
          scheduled_for: nextRetry,
          error_message: `[${result.errorCode}] ${result.errorMessage}`,
          provider_response: result.providerResponse ?? {},
        })
        .eq("id", notif.id);
      stats.failed++;
    }
  }

  return stats;
}
