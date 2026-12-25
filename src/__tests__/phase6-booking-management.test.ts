import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  aggregateCustomersFromBookings,
  isValidStatusTransition,
} from "@/lib/booking/management";
import { getAvailableTimeSlots } from "@/lib/booking/availability";
import type { Booking, WorkingHour } from "@/types/database";

vi.mock("server-only", () => ({}));

const BUSINESS_A_ID = "11111111-1111-4111-8111-111111111111";
const BUSINESS_B_ID = "22222222-2222-4222-8222-222222222222";
const BOOKING_ID = "33333333-3333-4333-8333-333333333333";
const SERVICE_ID = "44444444-4444-4444-8444-444444444444";
const EMPLOYEE_ID = "55555555-5555-4555-8555-555555555555";

const mockAuthResult = vi.fn();
vi.mock("@/lib/auth/guards", () => ({
  requireActiveSubscriberApi: () => mockAuthResult(),
}));

let mockBookingRow: Booking | null = null;
let mockUpdateError: { code?: string; message: string } | null = null;
let mockEqFilters: Array<[string, unknown]> = [];
let mockInsertedHistory: Array<{ table: string; payload: unknown }> = [];
let mockBookingsList: Booking[] = [];

const sampleWorkingHours: WorkingHour[] = [
  {
    id: "wh-0",
    business_id: BUSINESS_A_ID,
    employee_id: null,
    day_of_week: 0, // Sunday
    is_closed: false,
    start_time: "09:00:00",
    end_time: "17:00:00",
    break_start: null,
    break_end: null,
    created_at: "",
    updated_at: "",
  },
];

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
      mockInsertedHistory.push({ table, payload });
      return Promise.resolve({ error: null });
    },
    eq: (col: string, val: unknown) => {
      mockEqFilters.push([col, val]);
      return chain;
    },
    gte: () => chain,
    lte: () => chain,
    order: () => chain,
    maybeSingle: () => {
      if (table === "employee_services") {
        return Promise.resolve({ data: { id: "link-1" }, error: null });
      }
      return Promise.resolve({ data: null, error: null });
    },
    single: () => {
      if (table === "bookings") {
        if (isUpdate) {
          if (mockUpdateError) {
            return Promise.resolve({ data: null, error: mockUpdateError });
          }
          return Promise.resolve({
            data: mockBookingRow ? { ...mockBookingRow, ...updatePayload } : null,
            error: null,
          });
        }
        return Promise.resolve({ data: mockBookingRow, error: null });
      }
      if (table === "employees") {
        return Promise.resolve({ data: { id: EMPLOYEE_ID, is_active: true }, error: null });
      }
      return Promise.resolve({ data: null, error: null });
    },
    then: (resolve: (val: unknown) => void) => {
      if (table === "bookings") return resolve({ data: mockBookingsList, error: null });
      if (table === "working_hours") return resolve({ data: sampleWorkingHours, error: null });
      if (table === "blocked_slots") return resolve({ data: [], error: null });
      if (table === "booking_status_history") {
        return resolve({ data: [{ id: "sh-1", new_status: "confirmed" }], error: null });
      }
      if (table === "booking_change_history") {
        return resolve({ data: [], error: null });
      }
      return resolve({ data: [], error: null });
    },
  };
  return chain;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => createChain(table),
  }),
}));

function setActiveSubscriber(businessId = BUSINESS_A_ID) {
  mockAuthResult.mockResolvedValue({
    ctx: {
      user: { id: "user-1" },
      profile: { role: "subscriber", business_id: businessId },
    },
    business: { id: businessId, name: "Noor Clinic" },
    subscription: { status: "active" },
    remainingDays: 20,
  });
}

describe("MAWID Phase 6: Booking Management System", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateError = null;
    mockEqFilters = [];
    mockInsertedHistory = [];
    mockBookingRow = {
      id: BOOKING_ID,
      business_id: BUSINESS_A_ID,
      service_id: SERVICE_ID,
      employee_id: EMPLOYEE_ID,
      customer_name: "Ahmad Ali",
      customer_phone: "+966501234567",
      customer_email: "ahmad@example.com",
      appointment_date: "2026-12-27", // Sunday
      start_time: "09:00:00",
      end_time: "09:30:00",
      duration_minutes: 30,
      price_snapshot: 250,
      status: "pending",
      management_token: "99999999-9999-4999-8999-999999999999",
      booking_reference: "MWD-TEST01",
      notes: "",
      created_at: "2026-12-25T00:00:00Z",
      updated_at: "2026-12-25T00:00:00Z",
    };
    mockBookingsList = [mockBookingRow];
  });

  it("1 & 2. View today's appointments and weekly range via bookings API", async () => {
    setActiveSubscriber();
    const { GET } = await import("@/app/api/dashboard/bookings/route");
    const res = await GET(
      new Request(
        "http://localhost/api/dashboard/bookings?date_from=2026-12-27&date_to=2027-01-02"
      )
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.bookings).toHaveLength(1);
    expect(mockEqFilters).toContainEqual(["business_id", BUSINESS_A_ID]);
  });

  it("3. Open appointment details returns booking with history", async () => {
    setActiveSubscriber();
    const { GET } = await import("@/app/api/dashboard/bookings/[id]/route");
    const res = await GET(
      new Request(`http://localhost/api/dashboard/bookings/${BOOKING_ID}`),
      { params: Promise.resolve({ id: BOOKING_ID }) }
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.booking.booking_reference).toBe("MWD-TEST01");
    expect(data.status_history).toHaveLength(1);
  });

  it("4. Confirm a booking and record status history", async () => {
    setActiveSubscriber();
    const { PATCH } = await import("@/app/api/dashboard/bookings/[id]/route");
    const res = await PATCH(
      new Request(`http://localhost/api/dashboard/bookings/${BOOKING_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "status", status: "confirmed" }),
      }),
      { params: Promise.resolve({ id: BOOKING_ID }) }
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.booking.status).toBe("confirmed");
    expect(mockInsertedHistory.some((h) => h.table === "booking_status_history")).toBe(true);
  });

  it("5. Mark appointment completed and reject invalid transitions", async () => {
    expect(isValidStatusTransition("confirmed", "completed")).toBe(true);
    expect(isValidStatusTransition("completed", "cancelled")).toBe(false);
    expect(isValidStatusTransition("cancelled", "confirmed")).toBe(false);

    setActiveSubscriber();
    mockBookingRow!.status = "completed";
    const { PATCH } = await import("@/app/api/dashboard/bookings/[id]/route");
    const res = await PATCH(
      new Request(`http://localhost/api/dashboard/bookings/${BOOKING_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "status", status: "cancelled" }),
      }),
      { params: Promise.resolve({ id: BOOKING_ID }) }
    );
    expect(res.status).toBe(400);
  });

  it("6. Cancel a booking and record cancellation reason", async () => {
    setActiveSubscriber();
    mockBookingRow!.status = "confirmed";
    const { PATCH } = await import("@/app/api/dashboard/bookings/[id]/route");
    const res = await PATCH(
      new Request(`http://localhost/api/dashboard/bookings/${BOOKING_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "status",
          status: "cancelled",
          reason: "Customer requested cancellation",
        }),
      }),
      { params: Promise.resolve({ id: BOOKING_ID }) }
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.booking.status).toBe("cancelled");
  });

  it("7. Reschedule a booking and log change history", async () => {
    setActiveSubscriber();
    mockBookingRow!.status = "confirmed";
    const { PATCH } = await import("@/app/api/dashboard/bookings/[id]/route");
    const res = await PATCH(
      new Request(`http://localhost/api/dashboard/bookings/${BOOKING_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reschedule",
          appointment_date: "2026-12-27", // Sunday
          start_time: "11:00",
          reason: "Moved to 11 AM",
        }),
      }),
      { params: Promise.resolve({ id: BOOKING_ID }) }
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.booking.start_time).toBe("11:00:00");
    expect(mockInsertedHistory.some((h) => h.table === "booking_change_history")).toBe(true);
  });

  it("8. Prevent overlapping appointments on reschedule (409)", async () => {
    setActiveSubscriber();
    mockBookingRow!.status = "confirmed";
    mockUpdateError = { code: "23P01", message: "no_overlapping_employee_bookings" };
    const { PATCH } = await import("@/app/api/dashboard/bookings/[id]/route");
    const res = await PATCH(
      new Request(`http://localhost/api/dashboard/bookings/${BOOKING_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reschedule",
          appointment_date: "2026-12-27",
          start_time: "10:00",
        }),
      }),
      { params: Promise.resolve({ id: BOOKING_ID }) }
    );
    expect(res.status).toBe(409);
  });

  it("9. Cancelled appointment releases time slot for re-booking", () => {
    const slots = getAvailableTimeSlots({
      dateStr: "2026-12-27",
      employeeId: EMPLOYEE_ID,
      serviceDurationMinutes: 30,
      slotIntervalMinutes: 30,
      bufferMinutes: 0,
      leadTimeMinutes: 0,
      maxAdvanceDays: 30,
      workingHours: sampleWorkingHours,
      blockedSlots: [],
      existingBookings: [
        {
          employee_id: EMPLOYEE_ID,
          appointment_date: "2026-12-27",
          start_time: "09:00:00",
          end_time: "09:30:00",
          status: "cancelled",
        },
      ],
      now: new Date("2026-12-26T08:00:00Z"),
    });
    expect(slots).toContain("09:00");
  });

  it("10. Prevent cross-business data access", async () => {
    setActiveSubscriber(BUSINESS_A_ID);
    mockBookingRow = null; // Filtered out by business_id = BUSINESS_A_ID
    const { GET } = await import("@/app/api/dashboard/bookings/[id]/route");
    const res = await GET(
      new Request(`http://localhost/api/dashboard/bookings/${BOOKING_ID}`),
      { params: Promise.resolve({ id: BOOKING_ID }) }
    );
    expect(res.status).toBe(404);
    expect(mockEqFilters).toContainEqual(["business_id", BUSINESS_A_ID]);
    expect(mockEqFilters).not.toContainEqual(["business_id", BUSINESS_B_ID]);
  });

  it("11. Expired subscribers cannot manage bookings", async () => {
    mockAuthResult.mockResolvedValue({
      error: "Subscription is expired",
      status: 403,
    });
    const { GET } = await import("@/app/api/dashboard/bookings/route");
    const { PATCH } = await import("@/app/api/dashboard/bookings/[id]/route");
    const r1 = await GET(new Request("http://localhost/api/dashboard/bookings"));
    const r2 = await PATCH(
      new Request(`http://localhost/api/dashboard/bookings/${BOOKING_ID}`, {
        method: "PATCH",
      }),
      { params: Promise.resolve({ id: BOOKING_ID }) }
    );
    expect(r1.status).toBe(403);
    expect(r2.status).toBe(403);
  });

  it("Bonus: Aggregates customers without duplicates by normalized phone", () => {
    const customers = aggregateCustomersFromBookings([
      { ...mockBookingRow!, id: "1", customer_phone: "+966 50-123-4567", status: "completed", price_snapshot: 200 },
      { ...mockBookingRow!, id: "2", customer_phone: "+966501234567", status: "cancelled", price_snapshot: 150 },
    ]);
    expect(customers).toHaveLength(1);
    expect(customers[0].total_bookings).toBe(2);
    expect(customers[0].completed_bookings).toBe(1);
    expect(customers[0].cancelled_bookings).toBe(1);
    expect(customers[0].total_spending).toBe(200);
  });
});
