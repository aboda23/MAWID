import { describe, it, expect, vi, beforeEach } from "vitest";
import { resetRateLimitBuckets } from "@/lib/booking/security";

vi.mock("server-only", () => ({}));

const mockAuthResult = vi.fn();
vi.mock("@/lib/auth/guards", () => ({
  requireSuperAdminApi: () => mockAuthResult(),
}));

let lastInserted: Record<string, unknown> | null = null;
let lastUpdated: Record<string, unknown> | null = null;

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const chain: Record<string, unknown> = {
        select: () => chain,
        insert: (payload: Record<string, unknown>) => {
          lastInserted = payload;
          return chain;
        },
        update: (payload: Record<string, unknown>) => {
          lastUpdated = payload;
          return chain;
        },
        eq: () => chain,
        order: () => Promise.resolve({ data: lastInserted ? [lastInserted] : [], error: null }),
        single: () => {
          if (table === "subscription_requests") {
            return Promise.resolve({
              data: { id: "inq-1", status: lastUpdated?.status ?? "pending" },
              error: null,
            });
          }
          return Promise.resolve({ data: null, error: null });
        },
      };
      return chain;
    },
  }),
}));

describe("MAWID Phase 10: Landing Page & Subscription Inquiries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitBuckets();
    lastInserted = null;
    lastUpdated = null;
  });

  it("1. Submits valid subscription inquiry with E.164 WhatsApp & wa.me link", async () => {
    const { POST } = await import("@/app/api/public/subscription-requests/route");
    const res = await POST(
      new Request("http://localhost/api/public/subscription-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.1" },
        body: JSON.stringify({
          businessName: "عيادة النور",
          ownerName: "أحمد",
          businessType: "clinic",
          countryCode: "+966",
          whatsappNumber: "0551234567",
          city: "الرياض",
          requestedPlan: "growth",
          message: "نرغب بالاشتراك",
        }),
      })
    );

    expect(res.status).toBe(201);
    expect(lastInserted?.whatsapp_number).toBe("+966551234567");
    expect(lastInserted?.whatsapp_link).toBe("https://wa.me/966551234567");
    expect(lastInserted?.status).toBe("pending");
  });

  it("2. Rejects invalid subscription inquiry payloads", async () => {
    const { POST } = await import("@/app/api/public/subscription-requests/route");
    const res = await POST(
      new Request("http://localhost/api/public/subscription-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.2" },
        body: JSON.stringify({
          businessName: "",
          ownerName: "",
          whatsappNumber: "12",
          city: "",
        }),
      })
    );
    expect(res.status).toBe(400);
    expect(lastInserted).toBeNull();
  });

  it("3. Silently ignores honeypot spam submissions without inserting into DB", async () => {
    const { POST } = await import("@/app/api/public/subscription-requests/route");
    const res = await POST(
      new Request("http://localhost/api/public/subscription-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.3" },
        body: JSON.stringify({
          businessName: "Spam Bot",
          ownerName: "Bot",
          businessType: "other",
          countryCode: "+966",
          whatsappNumber: "551234567",
          city: "SpamCity",
          requestedPlan: "free",
          website: "https://spam.example.com",
        }),
      })
    );
    expect(res.status).toBe(201);
    expect(lastInserted).toBeNull();
  });

  it("4. Super Admin can list and update inquiry status (no auto-activation)", async () => {
    mockAuthResult.mockResolvedValue({
      ctx: { user: { id: "admin-1" }, profile: { role: "super_admin" } },
    });

    const { PATCH } = await import("@/app/api/admin/inquiries/route");
    const res = await PATCH(
      new Request("http://localhost/api/admin/inquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: "11111111-1111-4111-8111-111111111111",
          status: "contacted",
        }),
      })
    );
    expect(res.status).toBe(200);
    expect(lastUpdated?.status).toBe("contacted");
  });

  it("5. Non-admin users are rejected from admin inquiries API", async () => {
    mockAuthResult.mockResolvedValue({
      error: "Forbidden: Super Admin access required",
      status: 403,
    });
    const { GET } = await import("@/app/api/admin/inquiries/route");
    const res = await GET(new Request("http://localhost/api/admin/inquiries"));
    expect(res.status).toBe(403);
  });
});
