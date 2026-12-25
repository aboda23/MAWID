import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getAvailableDates,
  getAvailableTimeSlots,
} from "@/lib/booking/availability";
import type { BlockedSlot, Booking, WorkingHour } from "@/types/database";

vi.mock("server-only", () => ({}));

const BUSINESS_ID = "11111111-1111-4111-8111-111111111111";
const SERVICE_ID = "22222222-2222-4222-8222-222222222222";
const EMPLOYEE_ID = "33333333-3333-4333-8333-333333333333";

const mockValidatePublicBusinessAccess = vi.fn();
vi.mock("@/lib/subscription/server", () => ({
  validatePublicBusinessAccess: (...args: unknown[]) =>
    mockValidatePublicBusinessAccess(...args),
}));

let mockServiceRow: Record<string, unknown> | null = null;
let mockEmpLinks: Array<{ employee_id: string }> = [];
let mockActiveEmployees: Array<{ id: string }> = [];
let mockRpcResult: { data: unknown; error: unknown } = { data: null, error: null };

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        in: () => chain,
        gte: () => chain,
        not: () => Promise.resolve({ data: [], error: null }),
        single: () => {
          if (table === "services") return Promise.resolve({ data: mockServiceRow, error: null });
          if (table === "employees") return Promise.resolve({ data: { name: "Dr. Sarah" }, error: null });
          if (table === "business_settings") {
            return Promise.resolve({
              data: {
                slot_interval_minutes: 30,
                buffer_minutes: 0,
                booking_lead_time_minutes: 0,
                max_advance_days: 30,
                allow_auto_employee_assignment: true,
              },
              error: null,
            });
          }
          return Promise.resolve({ data: null, error: null });
        },
        then: (resolve: (val: unknown) => void) => {
          if (table === "employee_services") return resolve({ data: mockEmpLinks, error: null });
          if (table === "employees") return resolve({ data: mockActiveEmployees, error: null });
          return resolve({ data: [], error: null });
        },
      };
      return chain;
    },
    rpc: () => Promise.resolve(mockRpcResult),
  }),
}));

const sampleWorkingHours: WorkingHour[] = [
  {
    id: "wh-0",
    business_id: BUSINESS_ID,
    employee_id: null,
    day_of_week: 0, // Sunday
    is_closed: false,
    start_time: "09:00:00",
    end_time: "13:00:00",
    break_start: "11:00:00",
    break_end: "11:30:00",
    created_at: "",
    updated_at: "",
  },
  {
    id: "wh-5",
    business_id: BUSINESS_ID,
    employee_id: null,
    day_of_week: 5, // Friday holiday
    is_closed: true,
    start_time: null,
    end_time: null,
    break_start: null,
    break_end: null,
    created_at: "",
    updated_at: "",
  },
];

describe("MAWID Phase 5: Public Booking System & Double-Booking Protection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockValidatePublicBusinessAccess.mockResolvedValue({
      allowed: true,
      business: {
        id: BUSINESS_ID,
        name: "Smile Clinic",
        slug: "smile-clinic",
        category: "clinic",
        city: "Riyadh",
        address: "Olaya St",
        logo_url: null,
      },
    });
    mockServiceRow = {
      id: SERVICE_ID,
      business_id: BUSINESS_ID,
      name: "Dental Cleaning",
      price: 250,
      duration_minutes: 30,
      is_active: true,
    };
    mockEmpLinks = [{ employee_id: EMPLOYEE_ID }];
    mockActiveEmployees = [{ id: EMPLOYEE_ID }];
    mockRpcResult = {
      data: {
        id: "booking-1",
        booking_reference: "MWD-ABC123",
        management_token: "99999999-9999-4999-8999-999999999999",
        appointment_date: "2026-12-27",
        start_time: "09:00:00",
        end_time: "09:30:00",
        duration_minutes: 30,
        price_snapshot: 250,
        status: "confirmed",
      },
      error: null,
    };
  });

  it("1. Open an active business public endpoint returns 200", async () => {
    const { GET } = await import("@/app/api/public/businesses/[slug]/route");
    const res = await GET(new Request("http://localhost/api/public/businesses/smile-clinic"), {
      params: Promise.resolve({ slug: "smile-clinic" }),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.business.slug).toBe("smile-clinic");
  });

  it("2. Open an expired business public endpoint returns 403", async () => {
    mockValidatePublicBusinessAccess.mockResolvedValue({
      allowed: false,
      reason: "expired",
    });
    const { GET } = await import("@/app/api/public/businesses/[slug]/route");
    const res = await GET(new Request("http://localhost/api/public/businesses/smile-clinic"), {
      params: Promise.resolve({ slug: "smile-clinic" }),
    });
    expect(res.status).toBe(403);
  });

  it("3 & 4. Availability validates service and rejects unassigned employee", async () => {
    const { GET } = await import(
      "@/app/api/public/businesses/[slug]/availability/route"
    );
    const unassignedId = "44444444-4444-4444-8444-444444444444";
    const res = await GET(
      new Request(
        `http://localhost/api/public/businesses/smile-clinic/availability?serviceId=${SERVICE_ID}&employeeId=${unassignedId}`
      ),
      { params: Promise.resolve({ slug: "smile-clinic" }) }
    );
    expect(res.status).toBe(400);
  });

  it("5 & 6. Available dates & time slots exclude holidays, breaks, blocks, and existing bookings", () => {
    const now = new Date("2026-12-26T08:00:00Z"); // Saturday
    const blocked: BlockedSlot[] = [
      {
        id: "blk-1",
        business_id: BUSINESS_ID,
        employee_id: EMPLOYEE_ID,
        blocked_date: "2026-12-27", // Sunday
        start_time: "12:00:00",
        end_time: "13:00:00",
        is_full_day: false,
        reason: "Meeting",
        created_at: "",
      },
    ];
    const existing: Pick<
      Booking,
      "employee_id" | "appointment_date" | "start_time" | "end_time" | "status"
    >[] = [
      {
        employee_id: EMPLOYEE_ID,
        appointment_date: "2026-12-27",
        start_time: "09:30:00",
        end_time: "10:00:00",
        status: "confirmed",
      },
    ];

    const dates = getAvailableDates({
      employeeIds: [EMPLOYEE_ID],
      serviceDurationMinutes: 30,
      slotIntervalMinutes: 30,
      bufferMinutes: 0,
      leadTimeMinutes: 0,
      maxAdvanceDays: 7,
      workingHours: sampleWorkingHours,
      blockedSlots: blocked,
      existingBookings: existing,
      now,
    });
    expect(dates).toContain("2026-12-27"); // Sunday open
    expect(dates).not.toContain("2027-01-01"); // Friday holiday

    const slots = getAvailableTimeSlots({
      dateStr: "2026-12-27",
      employeeId: EMPLOYEE_ID,
      serviceDurationMinutes: 30,
      slotIntervalMinutes: 30,
      bufferMinutes: 0,
      leadTimeMinutes: 0,
      maxAdvanceDays: 7,
      workingHours: sampleWorkingHours,
      blockedSlots: blocked,
      existingBookings: existing,
      now,
    });

    expect(slots).toContain("09:00");
    expect(slots).not.toContain("09:30"); // booked
    expect(slots).toContain("10:00");
    expect(slots).toContain("10:30");
    expect(slots).not.toContain("11:00"); // break
    expect(slots).toContain("11:30");
    expect(slots).not.toContain("12:00"); // blocked
    expect(slots).not.toContain("12:30"); // blocked
  });

  it("7. Invalid customer information is rejected with 400", async () => {
    const { POST } = await import("@/app/api/public/businesses/[slug]/book/route");
    const res = await POST(
      new Request("http://localhost/api/public/businesses/smile-clinic/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: SERVICE_ID,
          employeeId: EMPLOYEE_ID,
          appointmentDate: "2026-12-27",
          startTime: "09:00",
          customerName: "",
          customerPhone: "12",
        }),
      }),
      { params: Promise.resolve({ slug: "smile-clinic" }) }
    );
    expect(res.status).toBe(400);
  });

  it("8. Successfully creates a booking with reference and management token", async () => {
    const { POST } = await import("@/app/api/public/businesses/[slug]/book/route");
    const res = await POST(
      new Request("http://localhost/api/public/businesses/smile-clinic/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: SERVICE_ID,
          employeeId: EMPLOYEE_ID,
          appointmentDate: "2026-12-27",
          startTime: "09:00",
          customerName: "Ahmad Ali",
          customerPhone: "0501234567",
        }),
      }),
      { params: Promise.resolve({ slug: "smile-clinic" }) }
    );
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.booking.booking_reference).toBe("MWD-ABC123");
    expect(data.booking.management_token).toBeTruthy();
  });

  it("9 & 10. Double booking or overlapping appointment returns 409 SLOT_CONFLICT", async () => {
    mockRpcResult = {
      data: null,
      error: {
        code: "23P01",
        message: 'conflicting key value violates exclusion constraint "no_overlapping_employee_bookings"',
      },
    };
    const { POST } = await import("@/app/api/public/businesses/[slug]/book/route");
    const res = await POST(
      new Request("http://localhost/api/public/businesses/smile-clinic/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: SERVICE_ID,
          employeeId: EMPLOYEE_ID,
          appointmentDate: "2026-12-27",
          startTime: "09:00",
          customerName: "Second Customer",
          customerPhone: "0509999999",
        }),
      }),
      { params: Promise.resolve({ slug: "smile-clinic" }) }
    );
    expect(res.status).toBe(409);
    const data = await res.json();
    expect(data.code).toBe("SLOT_CONFLICT");
  });

  it("11 & 12. Booking outside working hours or on a holiday is rejected", async () => {
    // Holiday slot calculation returns empty
    const holidaySlots = getAvailableTimeSlots({
      dateStr: "2027-01-01", // Friday
      employeeId: EMPLOYEE_ID,
      serviceDurationMinutes: 30,
      slotIntervalMinutes: 30,
      bufferMinutes: 0,
      leadTimeMinutes: 0,
      maxAdvanceDays: 30,
      workingHours: sampleWorkingHours,
      blockedSlots: [],
      existingBookings: [],
      now: new Date("2026-12-26T08:00:00Z"),
    });
    expect(holidaySlots).toEqual([]);

    // Backend RPC enforces working hours
    mockRpcResult = {
      data: null,
      error: { message: "OUTSIDE_WORKING_HOURS: Selected time is outside working hours" },
    };
    const { POST } = await import("@/app/api/public/businesses/[slug]/book/route");
    const res = await POST(
      new Request("http://localhost/api/public/businesses/smile-clinic/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: SERVICE_ID,
          employeeId: EMPLOYEE_ID,
          appointmentDate: "2027-01-01",
          startTime: "23:00",
          customerName: "Ahmad",
          customerPhone: "0501234567",
        }),
      }),
      { params: Promise.resolve({ slug: "smile-clinic" }) }
    );
    expect(res.status).toBe(400);
  });

  it("13. Booking with an inactive employee is rejected", async () => {
    mockRpcResult = {
      data: null,
      error: { message: "EMPLOYEE_UNAVAILABLE: Selected employee is inactive" },
    };
    const { POST } = await import("@/app/api/public/businesses/[slug]/book/route");
    const res = await POST(
      new Request("http://localhost/api/public/businesses/smile-clinic/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: SERVICE_ID,
          employeeId: EMPLOYEE_ID,
          appointmentDate: "2026-12-27",
          startTime: "09:00",
          customerName: "Ahmad",
          customerPhone: "0501234567",
        }),
      }),
      { params: Promise.resolve({ slug: "smile-clinic" }) }
    );
    expect(res.status).toBe(400);
  });

  it("14. Booking with an inactive service is rejected", async () => {
    mockServiceRow = null; // Inactive / not found
    const { POST } = await import("@/app/api/public/businesses/[slug]/book/route");
    const res = await POST(
      new Request("http://localhost/api/public/businesses/smile-clinic/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: SERVICE_ID,
          employeeId: EMPLOYEE_ID,
          appointmentDate: "2026-12-27",
          startTime: "09:00",
          customerName: "Ahmad",
          customerPhone: "0501234567",
        }),
      }),
      { params: Promise.resolve({ slug: "smile-clinic" }) }
    );
    expect(res.status).toBe(400);
  });

  it("15. Booking for an expired business is rejected with 403", async () => {
    mockValidatePublicBusinessAccess.mockResolvedValue({
      allowed: false,
      reason: "expired",
    });
    const { POST } = await import("@/app/api/public/businesses/[slug]/book/route");
    const res = await POST(
      new Request("http://localhost/api/public/businesses/smile-clinic/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: SERVICE_ID,
          employeeId: EMPLOYEE_ID,
          appointmentDate: "2026-12-27",
          startTime: "09:00",
          customerName: "Ahmad",
          customerPhone: "0501234567",
        }),
      }),
      { params: Promise.resolve({ slug: "smile-clinic" }) }
    );
    expect(res.status).toBe(403);
  });
});
