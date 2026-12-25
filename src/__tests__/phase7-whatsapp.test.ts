import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  buildWhatsAppLink,
  isValidE164,
  normalizePhoneE164,
} from "@/lib/whatsapp/phone";
import {
  computeBackoffMinutes,
  isRetryableMetaError,
  resolveSenderCredentials,
  sendWhatsAppTemplateMessage,
} from "@/lib/whatsapp/cloud-api";
import {
  buildConfirmationTemplate,
  buildReminder24hTemplate,
  buildThankYouTemplate,
} from "@/lib/whatsapp/templates";

vi.mock("server-only", () => ({}));

describe("MAWID Phase 7: WhatsApp Integration & Contact Management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.META_WA_PHONE_NUMBER_ID = "platform-phone-id-123";
    process.env.META_WA_ACCESS_TOKEN = "platform-secret-token";
  });

  it("1 & 2. Normalizes owner WhatsApp number to E.164 and builds wa.me link", () => {
    const normalized = normalizePhoneE164("055 123 4567", "+966");
    expect(normalized).toBe("+966551234567");
    expect(isValidE164(normalized)).toBe(true);
    expect(buildWhatsAppLink(normalized)).toBe("https://wa.me/966551234567");
  });

  it("3. Handles different country codes when editing owner contact number", () => {
    expect(normalizePhoneE164("01012345678", "+20")).toBe("+201012345678");
    expect(normalizePhoneE164("00971501234567", "+966")).toBe("+971501234567");
    expect(normalizePhoneE164("+96591234567", "+966")).toBe("+96591234567");
  });

  it("4. Builds booking confirmation template with all required variables", () => {
    const tpl = buildConfirmationTemplate({
      customerName: "سارة",
      businessName: "عيادة النور",
      serviceName: "تنظيف أسنان",
      employeeName: "د. خالد",
      dateTimeLabel: "2026-12-27 10:00",
      businessAddress: "الرياض",
      managementUrl: "https://mawid.com/booking/tok",
    });
    expect(tpl.name).toBe("booking_confirmation");
    expect(tpl.language.code).toBe("ar");
    expect(tpl.components[0].parameters).toHaveLength(7);
  });

  it("5. Builds 24-hour reminder template with management link", () => {
    const tpl = buildReminder24hTemplate({
      customerName: "سارة",
      businessName: "عيادة النور",
      serviceName: "تنظيف أسنان",
      employeeName: "د. خالد",
      dateTimeLabel: "2026-12-27 10:00",
      managementUrl: "https://mawid.com/booking/tok",
    });
    expect(tpl.name).toBe("appointment_reminder_24h");
    expect(tpl.components[0].parameters[5].text).toBe("https://mawid.com/booking/tok");
  });

  it("8. Builds optional post-visit thank-you template with review link", () => {
    const tpl = buildThankYouTemplate({
      customerName: "سارة",
      businessName: "عيادة النور",
      reviewUrl: "https://g.page/r/review",
    });
    expect(tpl.name).toBe("post_visit_thank_you");
    expect(tpl.components[0].parameters).toHaveLength(3);
  });

  it("9. Resolves MAWID platform sender credentials correctly", () => {
    const res = resolveSenderCredentials({ senderType: "platform" });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.credentials.senderType).toBe("platform");
      expect(res.credentials.phoneNumberId).toBe("platform-phone-id-123");
    }
  });

  it("10. Resolves connected individual business sender credentials", () => {
    const res = resolveSenderCredentials({
      senderType: "business",
      businessConnectionStatus: "connected",
      businessPhoneNumberId: "biz-phone-999",
      businessAccessToken: "biz-token-999",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.credentials.senderType).toBe("business");
      expect(res.credentials.phoneNumberId).toBe("biz-phone-999");
    }
  });

  it("11. Refuses to silently fall back when individual business sender is disconnected", () => {
    const res = resolveSenderCredentials({
      senderType: "business",
      businessConnectionStatus: "not_connected",
      businessPhoneNumberId: null,
      businessAccessToken: null,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe("BUSINESS_SENDER_DISCONNECTED");
    }
  });

  it("13. Sends template message via mocked Meta Cloud API successfully", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ messages: [{ id: "wamid.MOCK123" }] }),
    });

    const result = await sendWhatsAppTemplateMessage({
      toPhone: "0551234567",
      credentials: {
        senderType: "platform",
        phoneNumberId: "platform-phone-id-123",
        accessToken: "platform-secret-token",
      },
      template: buildThankYouTemplate({
        customerName: "سارة",
        businessName: "عيادة النور",
      }),
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(result.ok).toBe(true);
    expect(result.providerMessageId).toBe("wamid.MOCK123");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("13b. Classifies permanent vs retryable Meta API errors and computes exponential backoff", async () => {
    expect(isRetryableMetaError(429)).toBe(true);
    expect(isRetryableMetaError(500)).toBe(true);
    expect(isRetryableMetaError(400, "132001")).toBe(false); // Unapproved template
    expect(isRetryableMetaError(401, "190")).toBe(false); // Expired token
    expect(computeBackoffMinutes(1)).toBe(5);
    expect(computeBackoffMinutes(2)).toBe(15);
    expect(computeBackoffMinutes(3)).toBe(45);

    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        error: { code: 132001, message: "Template does not exist" },
      }),
    });

    const result = await sendWhatsAppTemplateMessage({
      toPhone: "+966551234567",
      credentials: {
        senderType: "platform",
        phoneNumberId: "platform-phone-id-123",
        accessToken: "platform-secret-token",
      },
      template: buildThankYouTemplate({
        customerName: "سارة",
        businessName: "عيادة النور",
      }),
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(result.ok).toBe(false);
    expect(result.retryable).toBe(false);
    expect(result.errorCode).toBe("132001");
  });

  it("13c. Rejects invalid recipient phone numbers without calling Meta API", async () => {
    const mockFetch = vi.fn();
    const result = await sendWhatsAppTemplateMessage({
      toPhone: "123",
      credentials: {
        senderType: "platform",
        phoneNumberId: "platform-phone-id-123",
        accessToken: "platform-secret-token",
      },
      template: buildThankYouTemplate({
        customerName: "سارة",
        businessName: "عيادة النور",
      }),
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(result.ok).toBe(false);
    expect(result.errorCode).toBe("INVALID_PHONE");
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("15. Meta webhook verification succeeds only with matching verify token", async () => {
    process.env.META_WA_WEBHOOK_VERIFY_TOKEN = "mawid-verify-secret";
    const { GET } = await import("@/app/api/webhooks/whatsapp/route");

    const okRes = await GET(
      new Request(
        "http://localhost/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=mawid-verify-secret&hub.challenge=CHALLENGE_99"
      )
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.text()).toBe("CHALLENGE_99");

    const badRes = await GET(
      new Request(
        "http://localhost/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=CHALLENGE_99"
      )
    );
    expect(badRes.status).toBe(403);
  });
});
