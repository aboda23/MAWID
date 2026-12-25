import { describe, it, expect, vi, beforeEach } from "vitest";
import { computeDashboardStats } from "@/lib/dashboard/stats";
import type { Booking } from "@/types/database";

vi.mock("server-only", () => ({}));

const mockAuthResult = vi.fn();
vi.mock("@/lib/auth/guards", () => ({
  requireActiveSubscriberApi: () => mockAuthResult(),
}));

const BUSINESS_A_ID = "11111111-1111-4111-8111-111111111111";
const BUSINESS_B_ID = "22222222-2222-4222-8222-222222222222";
const SERVICE_1_ID = "33333333-3333-4333-8333-333333333333";
const EMPLOYEE_1_ID = "44444444-4444-4444-8444-444444444444";

let lastInserted: Record<string, unknown> | null = null;
let lastEqFilters: Array<[string, unknown]> = [];
let mockQuerySingleResult: { data: unknown; error: unknown } = {
  data: null,
  error: null,
};
let mockSlugConflict: { data: unknown } = { data: null };

function createChain(table: string) {
  const chain: Record<string, unknown> = {
    select: () => chain,
    insert: (payload: unknown) => {
      lastInserted = Array.isArray(payload) ? payload[0] : (payload as Record<string, unknown>);
      return chain;
    },
    update: () => chain,
    delete: () => chain,
    eq: (col: string, val: unknown) => {
      lastEqFilters.push([col, val]);
      return chain;
    },
    neq: () => chain,
    is: () => chain,
    in: () => Promise.resolve({ data: [{ id: EMPLOYEE_1_ID }, { id: SERVICE_1_ID }], error: null }),
    order: () => chain,
    maybeSingle: () => Promise.resolve(mockSlugConflict),
    single: () => {
      if (table === "services" && lastInserted) {
        return Promise.resolve({
          data: { id: SERVICE_1_ID, ...lastInserted },
          error: null,
        });
      }
      if (table === "employees" && lastInserted) {
        return Promise.resolve({
          data: { id: EMPLOYEE_1_ID, ...lastInserted },
          error: null,
        });
      }
      if (table === "blocked_slots" && lastInserted) {
        return Promise.resolve({
          data: { id: "55555555-5555-5555-5555-555555555555", ...lastInserted },
          error: null,
        });
      }
      return Promise.resolve(mockQuerySingleResult);
    },
    then: (resolve: (val: unknown) => void) =>
      resolve({ data: [], error: null }),
  };
  return chain;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => createChain(table),
    storage: {
      from: () => ({
        upload: () => Promise.resolve({ error: null }),
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `https://cdn.example.com/${path}` },
        }),
      }),
    },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => createChain(table),
  }),
}));

function setActiveSubscriber(businessId = BUSINESS_A_ID) {
  mockAuthResult.mockResolvedValue({
    ctx: { user: { id: "user-1" }, profile: { role: "subscriber", business_id: businessId } },
    business: {
      id: businessId,
      name: "Noor Clinic",
      slug: "noor-clinic",
      category: "clinic",
      city: "Riyadh",
      address: "",
      phone: "+966500000000",
      logo_url: null,
      cover_url: null,
      description: "",
      google_maps_url: "",
      whatsapp_number: "",
      is_active: true,
    },
    subscription: { status: "active" },
    remainingDays: 20,
  });
}

describe("MAWID Phase 4: Subscriber Dashboard & Tenant Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lastInserted = null;
    lastEqFilters = [];
    mockSlugConflict = { data: null };
    mockQuerySingleResult = { data: { id: SERVICE_1_ID, name: "Updated" }, error: null };
  });

  it("0. Dashboard statistics compute live KPIs from bookings", () => {
    const bookings = [
      {
        id: "1",
        appointment_date: "2026-12-25",
        start_time: "09:00:00",
        status: "completed",
        price_snapshot: 200,
      },
      {
        id: "2",
        appointment_date: "2026-12-25",
        start_time: "10:00:00",
        status: "confirmed",
        price_snapshot: 150,
      },
      {
        id: "3",
        appointment_date: "2026-12-25",
        start_time: "11:00:00",
        status: "waiting",
        price_snapshot: 100,
      },
      {
        id: "4",
        appointment_date: "2026-12-10",
        start_time: "12:00:00",
        status: "no_show",
        price_snapshot: 100,
      },
      {
        id: "5",
        appointment_date: "2026-12-10",
        start_time: "13:00:00",
        status: "cancelled",
        price_snapshot: 100,
      },
    ] as Booking[];

    const stats = computeDashboardStats(bookings, "2026-12-25");
    expect(stats.todayTotal).toBe(3);
    expect(stats.confirmed).toBe(1);
    expect(stats.waiting).toBe(1);
    expect(stats.completed).toBe(1);
    expect(stats.cancelled).toBe(1);
    expect(stats.dailyRevenue).toBe(350);
    expect(stats.monthlyRevenue).toBe(350);
    expect(stats.attendanceRate).toBe(50); // 1 completed / (1 completed + 1 no_show)
  });

  it("1. Creating a service enforces authenticated business_id", async () => {
    setActiveSubscriber(BUSINESS_A_ID);
    const { POST } = await import("@/app/api/dashboard/services/route");

    const res = await POST(
      new Request("http://localhost/api/dashboard/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          business_id: BUSINESS_B_ID, // Attempted spoofing should be ignored
          name: "Dental Cleaning",
          price: 250,
          duration_minutes: 45,
        }),
      })
    );

    const data = await res.json();
    expect(res.status).toBe(201);
    expect(data.service.business_id).toBe(BUSINESS_A_ID);
  });

  it("2. Editing and deleting a service scopes queries to business_id", async () => {
    setActiveSubscriber(BUSINESS_A_ID);
    const { PATCH, DELETE } = await import("@/app/api/dashboard/services/[id]/route");

    const patchRes = await PATCH(
      new Request(`http://localhost/api/dashboard/services/${SERVICE_1_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Teeth Whitening", price: 500 }),
      }),
      { params: Promise.resolve({ id: SERVICE_1_ID }) }
    );
    expect(patchRes.status).toBe(200);
    expect(lastEqFilters).toContainEqual(["business_id", BUSINESS_A_ID]);

    const delRes = await DELETE(
      new Request(`http://localhost/api/dashboard/services/${SERVICE_1_ID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: SERVICE_1_ID }) }
    );
    expect(delRes.status).toBe(200);
  });

  it("3 & 4. Creating employees and assigning services", async () => {
    setActiveSubscriber(BUSINESS_A_ID);
    const { POST } = await import("@/app/api/dashboard/employees/route");

    const res = await POST(
      new Request("http://localhost/api/dashboard/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Dr. Sarah",
          job_title: "Dentist",
          specialty: "Cosmetic Dentistry",
          service_ids: [SERVICE_1_ID],
        }),
      })
    );

    const data = await res.json();
    expect(res.status).toBe(201);
    expect(data.employee.business_id).toBe(BUSINESS_A_ID);
    expect(data.employee.service_ids).toEqual([SERVICE_1_ID]);
  });

  it("5. Setting weekly working hours", async () => {
    setActiveSubscriber(BUSINESS_A_ID);
    const { PUT } = await import("@/app/api/dashboard/working-hours/route");

    const days = Array.from({ length: 7 }, (_, i) => ({
      day_of_week: i,
      is_closed: i === 5,
      start_time: "09:00",
      end_time: "17:00",
    }));

    const res = await PUT(
      new Request("http://localhost/api/dashboard/working-hours", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employee_id: null, days }),
      })
    );

    expect(res.status).toBe(200);
  });

  it("6. Blocking dates and times", async () => {
    setActiveSubscriber(BUSINESS_A_ID);
    const { POST } = await import("@/app/api/dashboard/blocked-slots/route");

    const res = await POST(
      new Request("http://localhost/api/dashboard/blocked-slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          blocked_date: "2026-12-30",
          is_full_day: true,
          reason: "National Holiday",
        }),
      })
    );

    const data = await res.json();
    expect(res.status).toBe(201);
    expect(data.blocked_slot.business_id).toBe(BUSINESS_A_ID);
  });

  it("7. Updating business information and validating unique slug", async () => {
    setActiveSubscriber(BUSINESS_A_ID);
    mockSlugConflict = { data: { id: BUSINESS_B_ID } }; // Simulate slug already taken
    const { PATCH } = await import("@/app/api/dashboard/settings/route");

    const conflictRes = await PATCH(
      new Request("http://localhost/api/dashboard/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Noor Clinic",
          category: "clinic",
          city: "Riyadh",
          phone: "+966500000000",
          slug: "taken-slug",
          currency: "SAR",
          timezone: "Asia/Riyadh",
          default_language: "ar",
          slot_interval_minutes: 30,
          booking_lead_time_minutes: 60,
          max_advance_days: 30,
        }),
      })
    );
    expect(conflictRes.status).toBe(409);

    mockSlugConflict = { data: null };
    const okRes = await PATCH(
      new Request("http://localhost/api/dashboard/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Noor Dental Clinic",
          category: "clinic",
          city: "Riyadh",
          phone: "+966500000000",
          slug: "noor-dental",
          currency: "SAR",
          timezone: "Asia/Riyadh",
          default_language: "ar",
          slot_interval_minutes: 30,
          booking_lead_time_minutes: 60,
          max_advance_days: 30,
        }),
      })
    );
    expect(okRes.status).toBe(200);
  });

  it("8. Uploading images stores under business_id folder in allowed bucket", async () => {
    setActiveSubscriber(BUSINESS_A_ID);
    const { POST } = await import("@/app/api/dashboard/upload/route");

    const fd = new FormData();
    fd.append("bucket", "service-images");
    fd.append("file", new File(["fake-img"], "dental.png", { type: "image/png" }));

    const res = await POST(
      new Request("http://localhost/api/dashboard/upload", {
        method: "POST",
        body: fd,
      })
    );
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.path.startsWith(`${BUSINESS_A_ID}/`)).toBe(true);
  });

  it("9. Business A cannot access or modify Business B data", async () => {
    setActiveSubscriber(BUSINESS_A_ID);
    mockQuerySingleResult = { data: null, error: null }; // RLS / business_id filter returns no row
    const { PATCH } = await import("@/app/api/dashboard/services/[id]/route");

    const res = await PATCH(
      new Request(`http://localhost/api/dashboard/services/${SERVICE_1_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Hacked" }),
      }),
      { params: Promise.resolve({ id: SERVICE_1_ID }) }
    );

    expect(res.status).toBe(404);
    expect(lastEqFilters).toContainEqual(["business_id", BUSINESS_A_ID]);
    expect(lastEqFilters).not.toContainEqual(["business_id", BUSINESS_B_ID]);
  });

  it("10. Expired subscribers cannot modify records", async () => {
    mockAuthResult.mockResolvedValue({
      error: "Subscription is expired",
      status: 403,
      reason: "expired",
    });

    const { POST: createService } = await import("@/app/api/dashboard/services/route");
    const { POST: createEmployee } = await import("@/app/api/dashboard/employees/route");
    const { PUT: updateHours } = await import("@/app/api/dashboard/working-hours/route");
    const { PATCH: updateSettings } = await import("@/app/api/dashboard/settings/route");

    const r1 = await createService(new Request("http://localhost/api/dashboard/services", { method: "POST" }));
    const r2 = await createEmployee(new Request("http://localhost/api/dashboard/employees", { method: "POST" }));
    const r3 = await updateHours(new Request("http://localhost/api/dashboard/working-hours", { method: "PUT" }));
    const r4 = await updateSettings(new Request("http://localhost/api/dashboard/settings", { method: "PATCH" }));

    expect(r1.status).toBe(403);
    expect(r2.status).toBe(403);
    expect(r3.status).toBe(403);
    expect(r4.status).toBe(403);
  });
});
