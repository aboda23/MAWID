import { NextResponse } from "next/server";
import { validatePublicBusinessAccess } from "@/lib/subscription/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getAvailableDates,
  getAvailableTimeSlots,
} from "@/lib/booking/availability";
import type {
  BlockedSlot,
  Booking,
  BusinessSettings,
  Service,
  WorkingHour,
} from "@/types/database";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await validatePublicBusinessAccess(slug);

  if (!access.allowed || !access.business) {
    const status = access.reason === "not_found" ? 404 : 403;
    return NextResponse.json(
      { error: `Booking unavailable: ${access.reason}`, reason: access.reason },
      { status }
    );
  }

  const { searchParams } = new URL(request.url);
  const serviceId = searchParams.get("serviceId");
  const employeeId = searchParams.get("employeeId"); // UUID or "auto"
  const dateStr = searchParams.get("date"); // optional YYYY-MM-DD

  if (!serviceId) {
    return NextResponse.json({ error: "serviceId is required" }, { status: 400 });
  }

  const admin = createAdminClient();
  const businessId = access.business.id;

  const [
    { data: service },
    { data: empLinks },
    { data: activeEmployees },
    { data: settings },
    { data: workingHours },
    { data: blockedSlots },
  ] = await Promise.all([
    admin
      .from("services")
      .select("*")
      .eq("id", serviceId)
      .eq("business_id", businessId)
      .eq("is_active", true)
      .single<Service>(),
    admin
      .from("employee_services")
      .select("employee_id")
      .eq("business_id", businessId)
      .eq("service_id", serviceId),
    admin
      .from("employees")
      .select("id")
      .eq("business_id", businessId)
      .eq("is_active", true),
    admin
      .from("business_settings")
      .select("*")
      .eq("business_id", businessId)
      .single<BusinessSettings>(),
    admin.from("working_hours").select("*").eq("business_id", businessId),
    admin.from("blocked_slots").select("*").eq("business_id", businessId),
  ]);

  if (!service) {
    return NextResponse.json(
      { error: "Service not found or inactive" },
      { status: 404 }
    );
  }

  const activeEmpSet = new Set((activeEmployees ?? []).map((e) => e.id));
  const assignedEmpIds = (empLinks ?? [])
    .map((l) => l.employee_id)
    .filter((id) => activeEmpSet.has(id));

  let targetEmployeeIds = assignedEmpIds;
  if (employeeId && employeeId !== "auto") {
    if (!assignedEmpIds.includes(employeeId)) {
      return NextResponse.json(
        { error: "Selected employee is inactive or not assigned to this service" },
        { status: 400 }
      );
    }
    targetEmployeeIds = [employeeId];
  }

  if (targetEmployeeIds.length === 0) {
    return NextResponse.json({ availableDates: [], slots: [] });
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const { data: existingBookings } = await admin
    .from("bookings")
    .select("employee_id, appointment_date, start_time, end_time, status")
    .eq("business_id", businessId)
    .in("employee_id", targetEmployeeIds)
    .gte("appointment_date", todayStr)
    .not("status", "in", "(cancelled,no_show)");

  const commonParams = {
    serviceDurationMinutes: service.duration_minutes,
    slotIntervalMinutes: settings?.slot_interval_minutes ?? 30,
    bufferMinutes: settings?.buffer_minutes ?? 0,
    leadTimeMinutes: settings?.booking_lead_time_minutes ?? 60,
    maxAdvanceDays: settings?.max_advance_days ?? 30,
    workingHours: (workingHours ?? []) as WorkingHour[],
    blockedSlots: (blockedSlots ?? []) as BlockedSlot[],
    existingBookings: (existingBookings ?? []) as Pick<
      Booking,
      "employee_id" | "appointment_date" | "start_time" | "end_time" | "status"
    >[],
  };

  if (dateStr) {
    const slotMap = new Map<string, string>();
    for (const empId of targetEmployeeIds) {
      const empSlots = getAvailableTimeSlots({
        ...commonParams,
        dateStr,
        employeeId: empId,
      });
      for (const time of empSlots) {
        if (!slotMap.has(time)) {
          slotMap.set(time, empId);
        }
      }
    }

    const slots = Array.from(slotMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([time, assignedEmpId]) => ({ time, employeeId: assignedEmpId }));

    return NextResponse.json({ slots });
  }

  const availableDates = getAvailableDates({
    ...commonParams,
    employeeIds: targetEmployeeIds,
  });

  return NextResponse.json({ availableDates });
}
