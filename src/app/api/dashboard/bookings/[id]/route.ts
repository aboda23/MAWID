import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { isValidStatusTransition } from "@/lib/booking/management";
import {
  formatMinutesToTime,
  parseTimeToMinutes,
  resolveWorkingHoursForDay,
} from "@/lib/booking/availability";
import {
  cancelPendingBookingNotifications,
  rescheduleBookingReminder,
  scheduleThankYouNotification,
} from "@/lib/whatsapp/notifications";
import type {
  BlockedSlot,
  Booking,
  BookingStatus,
  WorkingHour,
} from "@/types/database";

const patchBookingSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("status"),
    status: z.enum([
      "pending",
      "confirmed",
      "waiting",
      "completed",
      "cancelled",
      "no_show",
    ]),
    reason: z.string().max(300).optional().default(""),
  }),
  z.object({
    action: z.literal("reschedule"),
    appointment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    employee_id: z.string().uuid().optional(),
    reason: z.string().max(300).optional().default(""),
  }),
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const supabase = await createClient();

  const { data: booking } = await supabase
    .from("bookings")
    .select("*")
    .eq("id", id)
    .eq("business_id", auth.business.id)
    .single<Booking>();

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const [{ data: statusHistory }, { data: changeHistory }] = await Promise.all([
    supabase
      .from("booking_status_history")
      .select("*")
      .eq("booking_id", id)
      .eq("business_id", auth.business.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("booking_change_history")
      .select("*")
      .eq("booking_id", id)
      .eq("business_id", auth.business.id)
      .order("created_at", { ascending: false }),
  ]);

  return NextResponse.json({
    booking,
    status_history: statusHistory ?? [],
    change_history: changeHistory ?? [],
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = patchBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data: booking } = await supabase
    .from("bookings")
    .select("*")
    .eq("id", id)
    .eq("business_id", auth.business.id)
    .single<Booking>();

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const input = parsed.data;

  // Handle status update / cancellation
  if (input.action === "status") {
    if (!isValidStatusTransition(booking.status, input.status as BookingStatus)) {
      return NextResponse.json(
        {
          error: `لا يمكن تغيير الحالة من "${booking.status}" إلى "${input.status}"`,
        },
        { status: 400 }
      );
    }

    const { data: updated, error } = await supabase
      .from("bookings")
      .update({ status: input.status })
      .eq("id", id)
      .eq("business_id", auth.business.id)
      .select("*")
      .single<Booking>();

    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message || "Failed to update status" },
        { status: 500 }
      );
    }

    await supabase.from("booking_status_history").insert({
      business_id: auth.business.id,
      booking_id: id,
      previous_status: booking.status,
      new_status: input.status,
      reason: input.reason.trim(),
      changed_by: auth.ctx.user.id,
      changed_by_role: auth.ctx.profile.role,
    });

    if (input.status === "cancelled") {
      cancelPendingBookingNotifications(auth.business.id, id).catch(() => {});
    } else if (input.status === "completed") {
      scheduleThankYouNotification(auth.business.id, id).catch(() => {});
    }

    return NextResponse.json({ booking: updated });
  }

  // Handle rescheduling
  if (booking.status === "completed" || booking.status === "cancelled") {
    return NextResponse.json(
      { error: "لا يمكن إعادة جدولة موعد مكتمل أو ملغي" },
      { status: 400 }
    );
  }

  const targetEmployeeId = input.employee_id || booking.employee_id;
  const startTimeNorm = input.start_time.slice(0, 5);
  const startMin = parseTimeToMinutes(startTimeNorm);
  const durationMin = booking.duration_minutes || 30;
  const endMin = startMin + durationMin;

  if (endMin > 24 * 60) {
    return NextResponse.json(
      { error: "الموعد يتجاوز منتصف الليل" },
      { status: 400 }
    );
  }
  const endTimeNorm = formatMinutesToTime(endMin);

  // Revalidate active employee assigned to service
  const [{ data: employee }, { data: empService }, { data: whRows }, { data: blocks }] =
    await Promise.all([
      supabase
        .from("employees")
        .select("id, is_active")
        .eq("id", targetEmployeeId)
        .eq("business_id", auth.business.id)
        .single(),
      supabase
        .from("employee_services")
        .select("id")
        .eq("business_id", auth.business.id)
        .eq("employee_id", targetEmployeeId)
        .eq("service_id", booking.service_id)
        .maybeSingle(),
      supabase
        .from("working_hours")
        .select("*")
        .eq("business_id", auth.business.id),
      supabase
        .from("blocked_slots")
        .select("*")
        .eq("business_id", auth.business.id)
        .eq("blocked_date", input.appointment_date),
    ]);

  if (!employee || !employee.is_active) {
    return NextResponse.json(
      { error: "الموظف المختار غير نشط أو غير موجود" },
      { status: 400 }
    );
  }

  if (!empService) {
    return NextResponse.json(
      { error: "الموظف المختار غير مرتبط بهذه الخدمة" },
      { status: 400 }
    );
  }

  // Revalidate working hours (UTC-safe day-of-week)
  const dow = new Date(`${input.appointment_date}T00:00:00Z`).getUTCDay();
  const wh = resolveWorkingHoursForDay(
    (whRows ?? []) as WorkingHour[],
    targetEmployeeId,
    dow
  );

  if (!wh || wh.is_closed || !wh.start_time || !wh.end_time) {
    return NextResponse.json(
      { error: "الموظف أو المنشأة مغلق في هذا اليوم" },
      { status: 400 }
    );
  }

  const whStart = parseTimeToMinutes(wh.start_time);
  const whEnd = parseTimeToMinutes(wh.end_time);
  if (startMin < whStart || endMin > whEnd) {
    return NextResponse.json(
      { error: "الوقت المختار خارج ساعات العمل" },
      { status: 400 }
    );
  }

  if (wh.break_start && wh.break_end) {
    const bStart = parseTimeToMinutes(wh.break_start);
    const bEnd = parseTimeToMinutes(wh.break_end);
    if (startMin < bEnd && endMin > bStart) {
      return NextResponse.json(
        { error: "الوقت المختار يتعارض مع فترة الاستراحة" },
        { status: 400 }
      );
    }
  }

  // Revalidate blocked slots
  const blocked = ((blocks ?? []) as BlockedSlot[]).some((blk) => {
    if (blk.employee_id && blk.employee_id !== targetEmployeeId) return false;
    if (blk.is_full_day) return true;
    if (!blk.start_time || !blk.end_time) return false;
    return (
      startMin < parseTimeToMinutes(blk.end_time) &&
      endMin > parseTimeToMinutes(blk.start_time)
    );
  });

  if (blocked) {
    return NextResponse.json(
      { error: "التاريخ أو الوقت المختار محجوب" },
      { status: 400 }
    );
  }

  // Perform update (PostgreSQL GIST exclusion constraint prevents overlap)
  const { data: updated, error } = await supabase
    .from("bookings")
    .update({
      appointment_date: input.appointment_date,
      start_time: `${startTimeNorm}:00`,
      end_time: `${endTimeNorm}:00`,
      employee_id: targetEmployeeId,
    })
    .eq("id", id)
    .eq("business_id", auth.business.id)
    .select("*")
    .single<Booking>();

  if (error || !updated) {
    if (error?.code === "23P01" || error?.message?.includes("no_overlapping")) {
      return NextResponse.json(
        { error: "عذراً، هذا الوقت يتعارض مع موعد آخر لنفس الموظف." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: error?.message || "Failed to reschedule booking" },
      { status: 500 }
    );
  }

  await supabase.from("booking_change_history").insert({
    business_id: auth.business.id,
    booking_id: id,
    previous_date: booking.appointment_date,
    previous_start_time: booking.start_time,
    previous_end_time: booking.end_time,
    previous_employee_id: booking.employee_id,
    new_date: input.appointment_date,
    new_start_time: `${startTimeNorm}:00`,
    new_end_time: `${endTimeNorm}:00`,
    new_employee_id: targetEmployeeId,
    reason: input.reason.trim(),
    changed_by: auth.ctx.user.id,
  });

  rescheduleBookingReminder({
    businessId: auth.business.id,
    bookingId: id,
    newDate: input.appointment_date,
    newStartTime: startTimeNorm,
  }).catch(() => {});

  return NextResponse.json({ booking: updated });
}
