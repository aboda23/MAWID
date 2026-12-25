import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  checkRateLimit,
  hashManagementToken,
  isManagementTokenExpired,
  resetRateLimitBuckets,
} from "@/lib/booking/security";
import { buildWhatsAppLink } from "@/lib/whatsapp/phone";

vi.mock("server-only", () => ({}));

const mockCancelNotifications = vi.fn(() => Promise.resolve());
const mockRescheduleReminder = vi.fn(() => Promise.resolve());

vi.mock("@/lib/whatsapp/notifications", () => ({
  cancelPendingBookingNotifications: (...args: unknown[]) =>
    mockCancelNotifications(...(args as [])),
  rescheduleBookingReminder: (...args: unknown[]) =>
    mockRescheduleReminder(...(args as [])),
}));

let mockBookingRow: Record<string, unknown> | null = null;
let mockUpdateError: { code?: string; message: string } | null = null;
let mockHistoryInserts: Array<{ table: string; payload: unknown }> = [];

function createChain(table: string) {
  let isUpdate = false;
  let updatePayload: Record<string, unknown> = {};

  const chain: Record<string, unknown> = {
    select: () => chain,
    update: (payload: Record<string, unknown>) => {
      isUpdate = true;
      updatePayload = payload;
      return chain;
    },
    insert: (payload: unknown) => {
      mockHistoryInserts.push({ table, payload });
      return Promise.resolve({ error: null });
    },
    upsert: (payload: unknown) => {
      mockHistoryInserts.push({ table, payload });
      return Promise.resolve({ error: null });
    },
    eq: () => chain,
    maybeSingle: () => Promise.resolve({ data: mockBookingRow, error: null }),
    single: () => {
      if (table === "bookings") {
        if (isUpdate) {
          if (mockUpdateError) return Promise.resolve({ data: null, error: mockUpdateError });
          return Promise.resolve({
            data: mockBookingRow ? { ...mockBookingRow, ...updatePayload } : null,
            error: null,
          });
        }
        return Promise.resolve({ data: mockBookingRow, error: null });
      }
      if (table === "businesses") {
        return Promise.resolve({
          data: {
            is_active: true,
            name: "Noor Clinic",
            owner_whatsapp_number: "+966551234567",
            owner_whatsapp_link: "https://wa.me/966551234567",
          },
          error: null,
        });
      }
      if (table === "subscriptions") {
        return Promise.resolve({
          data: { status: "active", expires_at: "2027-06-01T00:00:00Z" },
          error: null,
        });
      }
      if (table === "business_settings") {
        return Promise.resolve({
          data: {
            currency: "SAR",
            cancellation_deadline_hours: 12,
            reschedule_deadline_hours: 12,
          },
          error: null,
        });
      }
      return Promise.resolve({ data: { name: "Test" }, error: null });
    },
    then: (resolve: (val: unknown) => void) => {
      if (table === "working_hours") {
        return resolve({
          data: [
            {
              id: "wh-0",
              employee_id: null,
              day_of_week: 0, // Sunday
              is_closed: false,
              start_time: "09:00:00",
              end_time: "17:00:00",
              break_start: null,
              break_end: null,
            },
          ],
          error: null,
        });
      }
      return resolve({ data: [], error: null });
    },
  };
  return chain;
}

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => createChain(table),
  }),
}));

const VALID_TOKEN = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

describe("MAWID Phase 9: Customer Self-Service Portal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitBuckets();
    mockUpdateError = null;
    mockHistoryInserts = [];
    const futureDate = new Date(Date.now() + 72 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    mockBookingRow = {
      id: "booking-1",
      business_id: "biz-1",
      service_id: "svc-1",
      employee_id: "emp-1",
      customer_name: "Sara",
      customer_phone: "+966501234567",
      booking_reference: "MWD-999999",
      appointment_date: futureDate,
      start_time: "10:00:00",
      end_time: "10:30:00",
      duration_minutes: 30,
      price_snapshot: 200,
      status: "confirmed",
      management_token: VALID_TOKEN,
      management_token_expires_at: new Date(Date.now() + 30 * 86400000).toISOString(),
      customer_confirmed_at: null,
    };
  });

  it("1 & 2. Token hashing & opening a valid management link succeeds", async () => {
    expect(hashManagementToken(VALID_TOKEN)).toHaveLength(64);
    expect(hashManagementToken(VALID_TOKEN)).not.toBe(VALID_TOKEN);

    const { GET } = await import("@/app/api/public/bookings/[token]/route");
    const res = await GET(
      new Request(`http://localhost/api/public/bookings/${VALID_TOKEN}`),
      { params: Promise.resolve({ token: VALID_TOKEN }) }
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.booking.booking_reference).toBe("MWD-999999");
  });

  it("3. Rejects invalid and expired tokens", async () => {
    expect(isManagementTokenExpired("2020-01-01T00:00:00Z")).toBe(true);
    mockBookingRow!.management_token_expires_at = "2020-01-01T00:00:00Z";

    const { GET } = await import("@/app/api/public/bookings/[token]/route");
    const expiredRes = await GET(
      new Request(`http://localhost/api/public/bookings/${VALID_TOKEN}`),
      { params: Promise.resolve({ token: VALID_TOKEN }) }
    );
    expect(expiredRes.status).toBe(410);

    const shortRes = await GET(
      new Request("http://localhost/api/public/bookings/123"),
      { params: Promise.resolve({ token: "123" }) }
    );
    expect(shortRes.status).toBe(404);
  });

  it("4. Confirming attendance records timestamp without marking Completed", async () => {
    const { PATCH } = await import("@/app/api/public/bookings/[token]/route");
    const res = await PATCH(
      new Request(`http://localhost/api/public/bookings/${VALID_TOKEN}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm_attendance" }),
      }),
      { params: Promise.resolve({ token: VALID_TOKEN }) }
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.booking.customer_confirmed_at).toBeTruthy();
    expect(data.booking.status).toBe("confirmed"); // NOT completed
  });

  it("5 & 9. Rescheduling to an available slot updates time and refreshes WhatsApp reminder", async () => {
    const { PATCH } = await import("@/app/api/public/bookings/[token]/route");
    const res = await PATCH(
      new Request(`http://localhost/api/public/bookings/${VALID_TOKEN}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reschedule",
          appointmentDate: "2027-01-03", // Sunday
          startTime: "11:00",
        }),
      }),
      { params: Promise.resolve({ token: VALID_TOKEN }) }
    );
    expect(res.status).toBe(200);
    expect(mockHistoryInserts.some((h) => h.table === "booking_change_history")).toBe(true);
    expect(mockRescheduleReminder).toHaveBeenCalledTimes(1);
  });

  it("6. Prevents rescheduling into an occupied slot (409)", async () => {
    mockUpdateError = { code: "23P01", message: "no_overlapping_employee_bookings" };
    const { PATCH } = await import("@/app/api/public/bookings/[token]/route");
    const res = await PATCH(
      new Request(`http://localhost/api/public/bookings/${VALID_TOKEN}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reschedule",
          appointmentDate: "2027-01-03",
          startTime: "11:00",
        }),
      }),
      { params: Promise.resolve({ token: VALID_TOKEN }) }
    );
    expect(res.status).toBe(409);
  });

  it("7 & 10. Cancelling within allowed period records customer source and cancels pending notifications", async () => {
    const { PATCH } = await import("@/app/api/public/bookings/[token]/route");
    const res = await PATCH(
      new Request(`http://localhost/api/public/bookings/${VALID_TOKEN}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel", reason: "Schedule conflict" }),
      }),
      { params: Promise.resolve({ token: VALID_TOKEN }) }
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.booking.status).toBe("cancelled");
    expect(data.booking.cancelled_by).toBe("customer");
    expect(mockCancelNotifications).toHaveBeenCalledTimes(1);
  });

  it("8. Rejects cancellation outside allowed deadline", async () => {
    // Appointment in 2 hours (deadline is 12h)
    const soon = new Date(Date.now() + 2 * 60 * 60 * 1000);
    mockBookingRow!.appointment_date = soon.toISOString().slice(0, 10);
    mockBookingRow!.start_time = soon.toISOString().slice(11, 19);

    const { PATCH } = await import("@/app/api/public/bookings/[token]/route");
    const res = await PATCH(
      new Request(`http://localhost/api/public/bookings/${VALID_TOKEN}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      }),
      { params: Promise.resolve({ token: VALID_TOKEN }) }
    );
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.code).toBe("CANCELLATION_DEADLINE_PASSED");
  });

  it("11. Lookup returns identical generic response and enforces rate limiting", async () => {
    const { POST } = await import("@/app/api/public/bookings/lookup/route");

    const r1 = await POST(
      new Request("http://localhost/api/public/bookings/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "1.2.3.4" },
        body: JSON.stringify({ bookingReference: "MWD-999999", phone: "501234567" }),
      })
    );
    const d1 = await r1.json();

    mockBookingRow = null; // Non-existent booking
    const r2 = await POST(
      new Request("http://localhost/api/public/bookings/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "1.2.3.4" },
        body: JSON.stringify({ bookingReference: "MWD-000000", phone: "599999999" }),
      })
    );
    const d2 = await r2.json();

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(d1.message).toBe(d2.message); // No enumeration leak

    // Rate limit test
    for (let i = 0; i < 3; i++) {
      checkRateLimit("test-rl", 5, 60_000);
    }
    const blocked = checkRateLimit("lookup:1.2.3.4", 2, 60_000);
    expect(blocked.allowed).toBe(false);
  });

  it("12. Builds correct business owner WhatsApp contact link", () => {
    expect(buildWhatsAppLink("+966551234567")).toBe("https://wa.me/966551234567");
  });
});
