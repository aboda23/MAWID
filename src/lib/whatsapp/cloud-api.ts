import { isValidE164, normalizePhoneE164 } from "./phone";
import type { TemplatePayload } from "./templates";

export type WhatsAppSenderType = "platform" | "business";

export interface SenderCredentials {
  senderType: WhatsAppSenderType;
  phoneNumberId: string;
  accessToken: string;
}

export interface SendMessageResult {
  ok: boolean;
  providerMessageId?: string;
  providerResponse?: Record<string, unknown>;
  errorCode?: string;
  errorMessage?: string;
  retryable: boolean;
}

const PERMANENT_ERROR_CODES = new Set([
  "100", // Invalid parameter
  "131026", // Recipient not on WhatsApp
  "131030", // Recipient phone number not in allowed list
  "132000", // Template parameter count mismatch
  "132001", // Template does not exist / not approved
  "190", // Expired / invalid access token
]);

export function resolveSenderCredentials(params: {
  senderType: WhatsAppSenderType;
  businessPhoneNumberId?: string | null;
  businessAccessToken?: string | null;
  businessConnectionStatus?: string | null;
}):
  | { ok: true; credentials: SenderCredentials }
  | { ok: false; errorCode: string; errorMessage: string } {
  if (params.senderType === "business") {
    // CRITICAL: Never silently switch from an unconnected business sender to the platform sender.
    if (
      params.businessConnectionStatus !== "connected" ||
      !params.businessPhoneNumberId ||
      !params.businessAccessToken
    ) {
      return {
        ok: false,
        errorCode: "BUSINESS_SENDER_DISCONNECTED",
        errorMessage:
          "Individual business WhatsApp sender is not connected or missing credentials.",
      };
    }

    return {
      ok: true,
      credentials: {
        senderType: "business",
        phoneNumberId: params.businessPhoneNumberId,
        accessToken: params.businessAccessToken,
      },
    };
  }

  // Option A: MAWID Platform Sender
  const platformPhoneNumberId = process.env.META_WA_PHONE_NUMBER_ID;
  const platformAccessToken = process.env.META_WA_ACCESS_TOKEN;

  if (!platformPhoneNumberId || !platformAccessToken) {
    return {
      ok: false,
      errorCode: "PLATFORM_SENDER_UNCONFIGURED",
      errorMessage:
        "MAWID platform WhatsApp Cloud API credentials are not configured.",
    };
  }

  return {
    ok: true,
    credentials: {
      senderType: "platform",
      phoneNumberId: platformPhoneNumberId,
      accessToken: platformAccessToken,
    },
  };
}

export function computeBackoffMinutes(attemptCount: number): number {
  // Exponential backoff: 5m, 15m, 45m (capped at 180m)
  return Math.min(180, 5 * Math.pow(3, Math.max(0, attemptCount - 1)));
}

export function isRetryableMetaError(httpStatus: number, errorCode?: string): boolean {
  if (errorCode && PERMANENT_ERROR_CODES.has(String(errorCode))) return false;
  if (httpStatus === 429 || httpStatus >= 500) return true;
  if (httpStatus === 400 || httpStatus === 401 || httpStatus === 403) return false;
  return false;
}

export async function sendWhatsAppTemplateMessage(params: {
  toPhone: string;
  credentials: SenderCredentials;
  template: TemplatePayload;
  fetchImpl?: typeof fetch;
}): Promise<SendMessageResult> {
  const normalizedTo = normalizePhoneE164(params.toPhone);
  if (!isValidE164(normalizedTo)) {
    return {
      ok: false,
      errorCode: "INVALID_PHONE",
      errorMessage: `Invalid E.164 recipient phone number: ${params.toPhone}`,
      retryable: false,
    };
  }

  const graphVersion = process.env.META_WA_GRAPH_VERSION || "v21.0";
  const endpoint = `https://graph.facebook.com/${graphVersion}/${params.credentials.phoneNumberId}/messages`;
  const doFetch = params.fetchImpl ?? fetch;

  try {
    const response = await doFetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.credentials.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: normalizedTo.replace(/\D/g, ""),
        type: "template",
        template: params.template,
      }),
    });

    const body = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id: string }>;
      error?: { code?: number; message?: string };
    };

    if (!response.ok) {
      const code = body.error?.code ? String(body.error.code) : String(response.status);
      return {
        ok: false,
        errorCode: code,
        errorMessage: body.error?.message || `Meta API HTTP ${response.status}`,
        providerResponse: body as Record<string, unknown>,
        retryable: isRetryableMetaError(response.status, code),
      };
    }

    const messageId = body.messages?.[0]?.id;
    return {
      ok: true,
      providerMessageId: messageId,
      providerResponse: body as Record<string, unknown>,
      retryable: false,
    };
  } catch (err) {
    return {
      ok: false,
      errorCode: "NETWORK_ERROR",
      errorMessage: err instanceof Error ? err.message : "Network error",
      retryable: true,
    };
  }
}
