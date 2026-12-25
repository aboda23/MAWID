import { describe, it, expect, vi } from "vitest";
import {
  buildBookingsCsv,
  computeBusinessAnalytics,
  computeKPIs,
  computePlatformAnalytics,
  resolveDateRange,
} from "@/lib/analytics/calculations";
import type { Booking, Employee, Service } from "@/types/database";

vi.mock("server-only", () => ({}));

const BIZ_A = "11111111-1111-4111-8111-111111111111";
const BIZ_B = "22222222-2222-4222-8222-222222222222";
const SVC_1 = "33333333-3333-4333-8333-333333333333";
const SVC_2 = "44444444-4444-4444-8444-444444444444";
const EMP_1 = "55555555-5555-4555-8555-555555555555";
const EMP_2 = "66666666-6666-4666-8666-666666666666";

const sampleServices = [
  { id: SVC_1, name: "Haircut" },
  { id: SVC_2, name: "Facial" },
] as Service[];

const sampleEmployees = [
  { id: EMP_1, name: "Dr. Sarah" },
  { id: EMP_2, name: "Dr. Khaled" },
] as Employee[];

function makeBooking(overrides: Partial<Booking> & { id: string }): Booking {
  return {
    business_id: BIZ_A,
    service_id: SVC_1,
    employee_id: EMP_1,
    customer_name: "Ahmad",
    customer_phone: "+966501234567",
    customer_email: "",
    appointment_date: "2026-12-24", // Thursday
    start_time: "10:00:00",
    end_time: "10:30:00",
    duration_minutes: 30,
    price_snapshot: 100,
    status: "completed",
    management_token: "tok",
    booking_reference: `MWD-${overrides.id}`,
    notes: "",
    created_at: "2026-12-20T00:00:00Z",
    updated_at: "2026-12-20T00:00:00Z",
    ...overrides,
  };
}

describe("MAWID Phase 8: Analytics & Reports", () => {
  it("1 & 2. Computes daily and monthly booking totals accurately", () => {
    const bookings = [
      makeBooking({ id: "1", appointment_date: "2026-12-24", status: "completed", price_snapshot: 200 }),
      makeBooking({ id: "2", appointment_date: "2026-12-24", status: "confirmed", price_snapshot: 150 }),
      makeBooking({ id: "3", appointment_date: "2026-11-10", status: "completed", price_snapshot: 300 }),
    ];

    const analytics = computeBusinessAnalytics({
      bookings: bookings.filter((b) => b.appointment_date === "2026-12-24"),
      yearBookings: bookings,
      services: sampleServices,
      employees: sampleEmployees,
      year: 2026,
    });

    expect(analytics.kpis.total).toBe(2);
    expect(analytics.monthlyReport[11].total).toBe(2); // December (index 11)
    expect(analytics.monthlyReport[10].total).toBe(1); // November (index 10)
  });

  it("3, 4 & 5. Attendance, cancellation, and no-show rates exclude cancelled from eligible denominator", () => {
    const bookings = [
      makeBooking({ id: "1", status: "completed" }),
      makeBooking({ id: "2", status: "completed" }),
      makeBooking({ id: "3", status: "completed" }),
      makeBooking({ id: "4", status: "no_show" }),
      makeBooking({ id: "5", status: "cancelled" }),
    ];

    const kpi = computeKPIs(bookings);
    expect(kpi.total).toBe(5);
    expect(kpi.eligible).toBe(4); // 3 completed + 1 no_show
    expect(kpi.attendanceRate).toBe(75); // 3/4
    expect(kpi.noShowRate).toBe(25); // 1/4
    expect(kpi.cancellationRate).toBe(20); // 1/5
  });

  it("6. Revenue counts only completed and confirmed recorded amounts, never cancelled/no_show", () => {
    const bookings = [
      makeBooking({ id: "1", status: "completed", price_snapshot: 200 }),
      makeBooking({ id: "2", status: "confirmed", price_snapshot: 150 }),
      makeBooking({ id: "3", status: "cancelled", price_snapshot: 500 }),
      makeBooking({ id: "4", status: "no_show", price_snapshot: 300 }),
    ];

    const kpi = computeKPIs(bookings);
    expect(kpi.completedRevenue).toBe(200);
    expect(kpi.recordedRevenue).toBe(350);
    expect(kpi.averageAppointmentValue).toBe(200);
  });

  it("7. Date range presets resolve accurately in UTC", () => {
    const now = new Date("2026-12-25T10:00:00Z");
    expect(resolveDateRange("today", null, null, now)).toEqual({
      from: "2026-12-25",
      to: "2026-12-25",
    });
    expect(resolveDateRange("yesterday", null, null, now)).toEqual({
      from: "2026-12-24",
      to: "2026-12-24",
    });
    expect(resolveDateRange("this_month", null, null, now)).toEqual({
      from: "2026-12-01",
      to: "2026-12-25",
    });
    expect(resolveDateRange("last_month", null, null, now)).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
    });
    expect(resolveDateRange("custom", "2026-12-10", "2026-12-01", now)).toEqual({
      from: "2026-12-01",
      to: "2026-12-10",
    });
  });

  it("8 & 9. Computes service and employee performance breakdowns and factual insights", () => {
    const bookings = [
      makeBooking({ id: "1", service_id: SVC_1, employee_id: EMP_1, status: "completed", price_snapshot: 100 }),
      makeBooking({ id: "2", service_id: SVC_1, employee_id: EMP_1, status: "completed", price_snapshot: 100 }),
      makeBooking({ id: "3", service_id: SVC_2, employee_id: EMP_2, status: "cancelled", price_snapshot: 250 }),
    ];

    const analytics = computeBusinessAnalytics({
      bookings,
      yearBookings: bookings,
      services: sampleServices,
      employees: sampleEmployees,
      year: 2026,
    });

    expect(analytics.servicePerformance[0].name).toBe("Haircut");
    expect(analytics.servicePerformance[0].total).toBe(2);
    expect(analytics.servicePerformance[0].revenue).toBe(200);
    expect(analytics.employeePerformance[0].name).toBe("Dr. Sarah");
    expect(analytics.employeePerformance[0].attendanceRate).toBe(100);
    expect(analytics.insights.length).toBeGreaterThanOrEqual(2);
    expect(analytics.insights[0].en).toContain("Thursday");
  });

  it("10. CSV export includes UTF-8 BOM, escapes special chars, and includes all columns", () => {
    const bookings = [
      makeBooking({ id: "1", customer_name: 'Ali, "VIP"', price_snapshot: 250 }),
    ];
    const csv = buildBookingsCsv(bookings, sampleServices, sampleEmployees);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Booking Reference");
    expect(csv).toContain('"Ali, ""VIP"""');
    expect(csv).toContain("Haircut");
    expect(csv).toContain("Dr. Sarah");
  });

  it("11. Super Admin platform analytics computes cross-platform KPIs and WhatsApp summary", () => {
    const now = new Date("2026-12-25T00:00:00Z");
    const result = computePlatformAnalytics({
      businesses: [
        { id: BIZ_A, name: "Clinic A", slug: "a", city: "Riyadh", is_active: true },
        { id: BIZ_B, name: "Salon B", slug: "b", city: "Jeddah", is_active: true },
      ],
      subscriptions: [
        { business_id: BIZ_A, status: "active", expires_at: "2027-01-20T00:00:00Z" },
        { business_id: BIZ_B, status: "expired", expires_at: "2026-12-01T00:00:00Z" },
      ],
      history: [
        { action: "created", created_at: "2026-12-01T00:00:00Z" },
        { action: "renewed", created_at: "2026-12-10T00:00:00Z" },
      ],
      bookings: [
        { business_id: BIZ_A, appointment_date: "2026-12-20", status: "completed" },
      ],
      notifications: [
        { status: "delivered" },
        { status: "sent" },
        { status: "failed" },
      ],
      now,
    });

    expect(result.overview.totalBusinesses).toBe(2);
    expect(result.overview.activeSubscribers).toBe(1);
    expect(result.overview.expiredSubscriptions).toBe(1);
    expect(result.overview.bookingsThisMonth).toBe(1);
    expect(result.inactiveBusinesses.map((b) => b.id)).toContain(BIZ_B);
    expect(result.whatsappOverview).toEqual({
      total: 3,
      sent: 1,
      delivered: 1,
      failed: 1,
    });
  });

  it("13. Handles empty business dataset gracefully without NaN or errors", () => {
    const analytics = computeBusinessAnalytics({
      bookings: [],
      yearBookings: [],
      services: [],
      employees: [],
      year: 2026,
    });
    expect(analytics.kpis.total).toBe(0);
    expect(analytics.kpis.attendanceRate).toBe(0);
    expect(analytics.kpis.averageAppointmentValue).toBe(0);
    expect(analytics.insights).toEqual([]);
  });

  it("15. Deduplicates bookings by ID to avoid double-counting on joins", () => {
    const dup = makeBooking({ id: "DUP-1", status: "completed", price_snapshot: 150 });
    const kpi = computeKPIs([dup, dup]);
    expect(kpi.total).toBe(1);
    expect(kpi.completedRevenue).toBe(150);
  });
});
