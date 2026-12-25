import { NextResponse } from "next/server";
import { z } from "zod";
import { validatePublicBusinessAccess } from "@/lib/subscription/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAvailableTimeSlots } from "@/lib/booking/availability";
import { scheduleBookingConfirmationAndReminder } from "@/lib/whatsapp/notifications";
import type {
  BlockedSlot,
  Booking,
  BusinessSettings,
  Service,
  WorkingHour,
} from "@/types/database";

const createBookingSchema = z.object({
  serviceId: z.string().uuid(),
  employeeId: z.string().uuid().or(z.literal("auto")),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  customerName: z.string().min(2).max(120),
  customerPhone: z.string().min(6).max(30),
  customerEmail: z.string().email().or(z.literal("")).optional().default(""),
  notes: z.string().max(500).optional().default(""),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await validatePublicBusinessAccess(slug);

  if (!access.allowed || !access.business) {
    const status = access.reason === "not_found" ? 404 : 403;
    return NextResponse.json(
      {
        error:
          access.reason === "not_found"
            ? "المنشأة غير موجودة"
            : "عذراً، الحجز غير متاح حالياً لهذه المنشأة",
        reason: access.reason,
      },
      { status }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "يرجى التحقق من جميع الحقول المطلوبة",
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const business = access.business;
  const admin = createAdminClient();
  const startTimeNormalized = input.startTime.slice(0, 5);

  // Resolve authoritative service, settings, and eligible employee(s)
  const [{ data: service }, { data: settings }] = await Promise.all([
    admin
      .from("services")
      .select("*")
      .eq("id", input.serviceId)
      .eq("business_id", business.id)
      .eq("is_active", true)
      .single<Service>(),
    admin
      .from("business_settings")
      .select("*")
      .eq("business_id", business.id)
      .single<BusinessSettings>(),
  ]);

  if (!service) {
    return NextResponse.json(
      { error: "الخدمة المختارة غير متاحة حالياً" },
      { status: 400 }
    );
  }

  let resolvedEmployeeId = input.employeeId;

  if (resolvedEmployeeId === "auto") {
    if (settings && !settings.allow_auto_employee_assignment) {
      return NextResponse.json(
        { error: "يرجى اختيار الموظف المطلوب" },
        { status: 400 }
      );
    }

    const [{ data: links }, { data: activeEmps }, { data: wh }, { data: blocks }, { data: existing }] =
      await Promise.all([
        admin
          .from("employee_services")
          .select("employee_id")
          .eq("business_id", business.id)
          .eq("service_id", service.id),
        admin
          .from("employees")
          .select("id")
          .eq("business_id", business.id)
          .eq("is_active", true),
        admin.from("working_hours").select("*").eq("business_id", business.id),
        admin
          .from("blocked_slots")
          .select("*")
          .eq("business_id", business.id)
          .eq("blocked_date", input.appointmentDate),
        admin
          .from("bookings")
          .select("employee_id, appointment_date, start_time, end_time, status")
          .eq("business_id", business.id)
          .eq("appointment_date", input.appointmentDate)
          .not("status", "in", "(cancelled,no_show)"),
      ]);

    const activeSet = new Set((activeEmps ?? []).map((e) => e.id));
    const eligibleIds = (links ?? [])
      .map((l) => l.employee_id)
      .filter((id) => activeSet.has(id));

    const match = eligibleIds.find((empId) =>
      getAvailableTimeSlots({
        dateStr: input.appointmentDate,
        employeeId: empId,
        serviceDurationMinutes: service.duration_minutes,
        slotIntervalMinutes: settings?.slot_interval_minutes ?? 30,
        bufferMinutes: settings?.buffer_minutes ?? 0,
        leadTimeMinutes: settings?.booking_lead_time_minutes ?? 60,
        maxAdvanceDays: settings?.max_advance_days ?? 30,
        workingHours: (wh ?? []) as WorkingHour[],
        blockedSlots: (blocks ?? []) as BlockedSlot[],
        existingBookings: (existing ?? []) as Pick<
          Booking,
          "employee_id" | "appointment_date" | "start_time" | "end_time" | "status"
        >[],
      }).includes(startTimeNormalized)
    );

    if (!match) {
      return NextResponse.json(
        { error: "عذراً، هذا الموعد لم يعد متاحاً. يرجى اختيار وقت آخر." },
        { status: 409 }
      );
    }

    resolvedEmployeeId = match;
  }

  // Execute atomic PostgreSQL booking transaction
  const { data: booking, error: rpcError } = await admin.rpc(
    "create_public_booking_tx",
    {
      p_business_id: business.id,
      p_service_id: service.id,
      p_employee_id: resolvedEmployeeId,
      p_customer_name: input.customerName,
      p_customer_phone: input.customerPhone,
      p_customer_email: input.customerEmail,
      p_appointment_date: input.appointmentDate,
      p_start_time: `${startTimeNormalized}:00`,
      p_notes: input.notes,
    }
  );

  if (rpcError || !booking) {
    const msg = rpcError?.message || "";
    const code = rpcError?.code || "";

    // PostgreSQL GIST exclusion constraint violation (concurrent double booking)
    if (code === "23P01" || msg.includes("no_overlapping_employee_bookings")) {
      return NextResponse.json(
        {
          error:
            "عذراً، تم حجز هذا الموعد للتو من قبل عميل آخر. يرجى اختيار وقت آخر.",
          code: "SLOT_CONFLICT",
        },
        { status: 409 }
      );
    }

    if (msg.includes("BUSINESS_INACTIVE")) {
      return NextResponse.json(
        { error: "عذراً، الحجز متوقف مؤقتاً لهذه المنشأة." },
        { status: 403 }
      );
    }

    if (msg.includes("SERVICE_UNAVAILABLE") || msg.includes("EMPLOYEE_UNAVAILABLE")) {
      return NextResponse.json(
        { error: "الخدمة أو الموظف المختار غير متاح حالياً." },
        { status: 400 }
      );
    }

    if (msg.includes("OUTSIDE_WORKING_HOURS") || msg.includes("SLOT_BLOCKED")) {
      return NextResponse.json(
        { error: "الوقت المختار خارج ساعات العمل أو في يوم إجازة." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "تعذر إتمام الحجز، يرجى المحاولة مرة أخرى." },
      { status: 500 }
    );
  }

  const { data: employee } = await admin
    .from("employees")
    .select("name")
    .eq("id", resolvedEmployeeId)
    .single();

  // Schedule WhatsApp confirmation & 24h reminder (non-blocking)
  scheduleBookingConfirmationAndReminder({
    businessId: business.id,
    bookingId: booking.id,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    serviceName: service.name,
    employeeName: employee?.name ?? "",
    appointmentDate: booking.appointment_date,
    startTime: booking.start_time,
    businessName: business.name,
    businessAddress: business.address || business.city,
    managementToken: booking.management_token,
  }).catch(() => {});

  return NextResponse.json(
    {
      booking: {
        id: booking.id,
        booking_reference: booking.booking_reference,
        management_token: booking.management_token,
        appointment_date: booking.appointment_date,
        start_time: booking.start_time,
        end_time: booking.end_time,
        duration_minutes: booking.duration_minutes,
        price_snapshot: booking.price_snapshot,
        status: booking.status,
        service_name: service.name,
        employee_name: employee?.name ?? "",
        business_name: business.name,
        business_slug: business.slug,
      },
    },
    { status: 201 }
  );
}
