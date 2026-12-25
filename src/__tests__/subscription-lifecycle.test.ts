import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  calculateExpirationDate,
  calculateRenewalResult,
  evaluateSubscriptionAccess,
  getExpirationWarningLevel,
  getRemainingDays,
} from "@/lib/subscription/lifecycle";

// Mock server-only so route handlers and server modules can be imported in Vitest
vi.mock("server-only", () => ({}));

const mockValidatePublicBusinessAccess = vi.fn();
vi.mock("@/lib/subscription/server", () => ({
  validatePublicBusinessAccess: (...args: unknown[]) =>
    mockValidatePublicBusinessAccess(...args),
  syncOverdueExpirationIfNeeded: vi.fn((_id, sub) => Promise.resolve(sub)),
}));

const mockGetAuthenticatedContext = vi.fn();
vi.mock("@/lib/auth/guards", () => ({
  requireSuperAdminApi: async () => {
    const ctx = await mockGetAuthenticatedContext();
    if (!ctx) return { error: "Unauthorized", status: 401 as const };
    if (ctx.profile.role !== "super_admin") {
      return { error: "Forbidden: Super Admin access required", status: 403 as const };
    }
    return { ctx };
  },
}));

const mockAdminSingle = vi.fn();
const mockAdminMaybeSingle = vi.fn();
const mockAdminUpdateSingle = vi.fn();
const mockAdminInsert = vi.fn(() => Promise.resolve({ error: null }));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "subscriptions") {
        return {
          select: () => ({
            eq: () => ({
              single: () => mockAdminSingle(),
            }),
          }),
          update: () => ({
            eq: () => ({
              select: () => ({
                single: () => mockAdminUpdateSingle(),
              }),
            }),
          }),
        };
      }
      if (table === "subscription_history") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () => mockAdminMaybeSingle(),
            }),
          }),
          insert: () => mockAdminInsert(),
        };
      }
      return {
        update: () => ({ eq: () => Promise.resolve({ error: null }) }),
        insert: () => mockAdminInsert(),
      };
    },
  }),
}));

describe("MAWID Phase 3: Subscription Lifecycle & Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. New 30-day subscription calculates expiration and grants active access", () => {
    const start = new Date("2026-12-01T00:00:00.000Z");
    const expiresAt = calculateExpirationDate(start, 30);
    expect(expiresAt.toISOString()).toBe("2026-12-31T00:00:00.000Z");

    const access = evaluateSubscriptionAccess(
      { status: "active", expires_at: expiresAt.toISOString() },
      true,
      start
    );
    expect(access.allowed).toBe(true);
    expect(access.effectiveStatus).toBe("active");
    expect(access.remainingDays).toBe(30);
  });

  it("2. Subscription with one day remaining stays active and triggers critical warning", () => {
    const now = new Date("2026-12-25T10:00:00.000Z");
    const expiresAt = new Date("2026-12-26T08:00:00.000Z");

    const remaining = getRemainingDays(expiresAt, now);
    expect(remaining).toBe(1);
    expect(getExpirationWarningLevel(remaining)).toBe("critical_1");
    expect(getExpirationWarningLevel(3)).toBe("urgent_3");
    expect(getExpirationWarningLevel(7)).toBe("upcoming_7");

    const access = evaluateSubscriptionAccess(
      { status: "active", expires_at: expiresAt.toISOString() },
      true,
      now
    );
    expect(access.allowed).toBe(true);
    expect(access.effectiveStatus).toBe("active");
  });

  it("3. Expired subscription blocks access and flags needsExpirationSync when DB status is stale", () => {
    const now = new Date("2026-12-25T10:00:00.000Z");
    const expiresAt = new Date("2026-12-24T10:00:00.000Z");

    const access = evaluateSubscriptionAccess(
      { status: "active", expires_at: expiresAt.toISOString() },
      true,
      now
    );
    expect(access.allowed).toBe(false);
    expect(access.effectiveStatus).toBe("expired");
    expect(access.remainingDays).toBe(0);
    expect(access.needsExpirationSync).toBe(true);
  });

  it("4. Renewal of active subscription adds days to existing expiration date", () => {
    const now = new Date("2026-12-20T00:00:00.000Z");
    const existingExpiry = "2026-12-25T00:00:00.000Z";

    const result = calculateRenewalResult(
      { status: "active", expires_at: existingExpiry, duration_days: 30 },
      30,
      now
    );

    expect(result.newExpiresAt.toISOString()).toBe("2027-01-24T00:00:00.000Z");
    expect(result.newDurationDays).toBe(60);
    expect(result.newStatus).toBe("active");
    expect(result.previousStatus).toBe("active");
  });

  it("5. Renewal of expired subscription starts from renewal date (now)", () => {
    const now = new Date("2026-12-25T00:00:00.000Z");
    const pastExpiry = "2026-12-10T00:00:00.000Z";

    const result = calculateRenewalResult(
      { status: "expired", expires_at: pastExpiry, duration_days: 30 },
      30,
      now
    );

    expect(result.newExpiresAt.toISOString()).toBe("2027-01-24T00:00:00.000Z");
    expect(result.newDurationDays).toBe(60);
    expect(result.newStatus).toBe("active");
    expect(result.previousStatus).toBe("expired");
  });

  it("6. Manual suspension blocks access even when expiration date is in the future", () => {
    const now = new Date("2026-12-25T00:00:00.000Z");
    const futureExpiry = "2027-02-01T00:00:00.000Z";

    const access = evaluateSubscriptionAccess(
      { status: "suspended", expires_at: futureExpiry },
      true,
      now
    );
    expect(access.allowed).toBe(false);
    expect(access.effectiveStatus).toBe("suspended");
  });

  it("7. Reactivation restores active status when subscription is not expired", async () => {
    mockGetAuthenticatedContext.mockResolvedValue({
      user: { id: "admin-1" },
      profile: { role: "super_admin" },
    });

    const futureExpiry = new Date(Date.now() + 10 * 86400000).toISOString();
    mockAdminSingle.mockResolvedValue({
      data: {
        id: "sub-1",
        business_id: "biz-1",
        status: "suspended",
        expires_at: futureExpiry,
        duration_days: 30,
      },
      error: null,
    });
    mockAdminUpdateSingle.mockResolvedValue({
      data: {
        id: "sub-1",
        business_id: "biz-1",
        status: "active",
        expires_at: futureExpiry,
        duration_days: 30,
      },
      error: null,
    });

    const { POST } = await import(
      "@/app/api/admin/subscribers/[id]/subscription/route"
    );
    const req = new Request("http://localhost/api/admin/subscribers/biz-1/subscription", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reactivate", notes: "Payment cleared" }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: "biz-1" }) });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.subscription.status).toBe("active");
  });

  it("8. Suspended subscription renewal extends duration but does NOT override manual suspension", () => {
    const now = new Date("2026-12-25T00:00:00.000Z");
    const futureExpiry = "2026-12-30T00:00:00.000Z";

    const result = calculateRenewalResult(
      { status: "suspended", expires_at: futureExpiry, duration_days: 30 },
      30,
      now
    );

    expect(result.newExpiresAt.toISOString()).toBe("2027-01-29T00:00:00.000Z");
    expect(result.newDurationDays).toBe(60);
    expect(result.newStatus).toBe("suspended");
  });

  it("9. Expired public booking endpoint rejects GET and POST with 403", async () => {
    mockValidatePublicBusinessAccess.mockResolvedValue({
      allowed: false,
      reason: "expired",
    });

    const { GET, POST } = await import("@/app/api/public/businesses/[slug]/route");

    const getRes = await GET(new Request("http://localhost/api/public/businesses/noor"), {
      params: Promise.resolve({ slug: "noor" }),
    });
    expect(getRes.status).toBe(403);

    const postRes = await POST(
      new Request("http://localhost/api/public/businesses/noor", { method: "POST" }),
      { params: Promise.resolve({ slug: "noor" }) }
    );
    expect(postRes.status).toBe(403);
  });

  it("10. Unauthorized subscriber attempting to modify subscription data is rejected with 403", async () => {
    mockGetAuthenticatedContext.mockResolvedValue({
      user: { id: "sub-user-1" },
      profile: { role: "subscriber", business_id: "biz-1" },
    });

    const { POST } = await import(
      "@/app/api/admin/subscribers/[id]/subscription/route"
    );
    const req = new Request("http://localhost/api/admin/subscribers/biz-1/subscription", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "renew", daysToAdd: 365 }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: "biz-1" }) });
    expect(res.status).toBe(403);
  });
});
