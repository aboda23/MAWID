import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { evaluateSubscriptionAccess } from "@/lib/subscription/lifecycle";
import {
  formatMinutesToTime,
  parseTimeToMinutes,
  resolveWorkingHoursForDay,
} from "@/lib/booking/availability";
import {
  checkRateLimit,
  isManagementTokenExpired,
} from "@/lib/booking/security";
import {
  cancelPendingBookingNotifications,
  rescheduleBookingReminder,
} from "@/lib/whatsapp/notifications";
import type { BlockedSlot, WorkingHour } from "@/types/database";

const manageBookingSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("confirm_attendance"),
  }),
  z.object({
    action: z.literal("cancel"),
    reason: z.string().max(300).optional().default(""),
  }),
  z.object({
    action: z.literal("reschedule"),
    appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  }),
]);

function getClientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`manage-get:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "تم تجاوز الحد المسموح من الطلبات، يرجى المحاولة لاحقاً" },
      { status: 429 }
    );
  }

  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json({ error: "رابط غير صالح" }, { status: 404 });
  }

  const admin = createAdminClient();
  const { data: booking } = await admin
    .from("bookings")
    .select(
      "id, business_id, service_id, employee_id, customer_name, customer_phone, appointment_date, start_time, end_time, duration_minutes, price_snapshot, status, booking_reference, customer_confirmed_at, cancelled_at, cancelled_by, cancellation_reason, management_token_expires_at, notes"
    )
    .eq("management_token", token)
    .single();

  if (!booking) {
    return NextResponse.json({ error: "الموعد غير موجود" }, { status: 404 });
  }

  if (isManagementTokenExpired(booking.management_token_expires_at)) {
    return NextResponse.json(
      { error: "انتهت صلاحية رابط إدارة الموعد" },
      { status: 410 }
    );
  }

  const [{ data: business }, { data: service }, { data: employee }, { data: settings }] =
    await Promise.all([
      admin
        .from("businesses")
        .select(
          "id, name, slug, city, address, phone, logo_url, owner_whatsapp_number, owner_whatsapp_link, whatsapp_number"
        )
        .eq("id", booking.business_id)
        .single(),
      admin
        .from("services")
        .select("id, name")
        .eq("id", booking.service_id)
        .single(),
      admin
        .from("employees")
        .select("id, name, job_title")
        .eq("id", booking.employee_id)
        .single(),
      admin
        .from("business_settings")
        .select("currency, cancellation_deadline_hours, reschedule_deadline_hours")
        .eq("business_id", booking.business_id)
        .single(),
    ]);

  return NextResponse.json({
    booking,
    business,
    service,
    employee,
    settings,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`manage-patch:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "تم تجاوز الحد المسموح من الطلبات، يرجى المحاولة لاحقاً" },
      { status: 429 }
    );
  }

  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json({ error: "رابط غير صالح" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = manageBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات غير صالحة" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: booking } = await admin
    .from("bookings")
    .select("*")
    .eq("management_token", token)
    .single();

  if (!booking) {
    return NextResponse.json({ error: "الموعد غير موجود" }, { status: 404 });
  }

  if (isManagementTokenExpired(booking.management_token_expires_at)) {
    return NextResponse.json(
      { error: "انتهت صلاحية رابط إدارة الموعد" },
      { status: 410 }
    );
  }

  if (booking.status === "cancelled" || booking.status === "completed") {
    return NextResponse.json(
      { error: "لا يمكن تعديل هذا الموعد في حالته الحالية" },
      { status: 400 }
    );
  }

  const [{ data: business }, { data: subscription }, { data: settings }] =
    await Promise.all([
      admin
        .from("businesses")
        .select("is_active")
        .eq("id", booking.business_id)
        .single(),
      admin
        .from("subscriptions")
        .select("status, expires_at")
        .eq("business_id", booking.business_id)
        .single(),
      admin
        .from("business_settings")
        .select("cancellation_deadline_hours, reschedule_deadline_hours")
        .eq("business_id", booking.business_id)
        .single(),
    ]);

  const access = evaluateSubscriptionAccess(
    subscription ?? null,
    business?.is_active ?? false
  );
  if (!access.allowed) {
    return NextResponse.json(
      { error: "عذراً، إدارة المواعيد متوقفة مؤقتاً لهذه المنشأة" },
      { status: 403 }
    );
  }

  const payload = parsed.data;

  // ACTION 1: Confirm Attendance (does NOT mark booking as Completed)
  if (payload.action === "confirm_attendance") {
    const confirmedAt = new Date().toISOString();
    const { data: updated, error } = await admin
      .from("bookings")
      .update({
        customer_confirmed_at: confirmedAt,
      })
      .eq("id", booking.id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await admin.from("booking_status_history").insert({
      business_id: booking.business_id,
      booking_id: booking.id,
      previous_status: booking.status,
      new_status: booking.status,
      reason: "Customer confirmed attendance",
      changed_by_role: "customer",
    });

    return NextResponse.json({ booking: updated });
  }

  const appointmentMs = new Date(
    `${booking.appointment_date}T${booking.start_time}Z`
  ).getTime();
  const hoursUntil = (appointmentMs - Date.now()) / (1000 * 60 * 60);

  // ACTION 2: Cancel Appointment
  if (payload.action === "cancel") {
    const minHours = settings?.cancellation_deadline_hours ?? 12;
    if (hoursUntil < minHours) {
      return NextResponse.json(
        {
          error: `لا يمكن إلغاء الموعد قبل أقل من ${minHours} ساعة من موعده. يرجى التواصل مع المنشأة مباشرة.`,
          code: "CANCELLATION_DEADLINE_PASSED",
        },
        { status: 400 }
      );
    }

    const cancelledAt = new Date().toISOString();
    const reason = payload.reason?.trim() || "Cancelled by customer";

    const { data: updated, error } = await admin
      .from("bookings")
      .update({
        status: "cancelled",
        cancelled_at: cancelledAt,
        cancelled_by: "customer",
        cancellation_reason: reason,
      })
      .eq("id", booking.id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await admin.from("booking_status_history").insert({
      business_id: booking.business_id,
      booking_id: booking.id,
      previous_status: booking.status,
      new_status: "cancelled",
      reason,
      changed_by_role: "customer",
    });

    cancelPendingBookingNotifications(booking.business_id, booking.id).catch(() => {});

    return NextResponse.json({ booking: updated });
  }

  // ACTION 3: Reschedule Appointment (with full server-side availability revalidation)
  const minHours = settings?.reschedule_deadline_hours ?? 12;
  if (hoursUntil < minHours) {
    return NextResponse.json(
      {
        error: `لا يمكن إعادة جدولة الموعد قبل أقل من ${minHours} ساعة من موعده. يرجى التواصل مع المنشأة مباشرة.`,
        code: "RESCHEDULE_DEADLINE_PASSED",
      },
      { status: 400 }
    );
  }

  const startTimeNorm = payload.startTime.slice(0, 5);
  const startMin = parseTimeToMinutes(startTimeNorm);
  const durationMin = booking.duration_minutes || 30;
  const endMin = startMin + durationMin;

  if (endMin > 24 * 60) {
    return NextResponse.json({ error: "الموعد يتجاوز منتصف الليل" }, { status: 400 });
  }
  const endTimeNorm = formatMinutesToTime(endMin);

  const [{ data: whRows }, { data: blocks }] = await Promise.all([
    admin.from("working_hours").select("*").eq("business_id", booking.business_id),
    admin
      .from("blocked_slots")
      .select("*")
      .eq("business_id", booking.business_id)
      .eq("blocked_date", payload.appointmentDate),
  ]);

  const dow = new Date(`${payload.appointmentDate}T00:00:00Z`).getUTCDay();
  const wh = resolveWorkingHoursForDay(
    (whRows ?? []) as WorkingHour[],
    booking.employee_id,
    dow
  );

  if (!wh || wh.is_closed || !wh.start_time || !wh.end_time) {
    return NextResponse.json(
      { error: "المنشأة أو الموظف مغلق في هذا اليوم" },
      { status: 400 }
    );
  }

  if (
    startMin < parseTimeToMinutes(wh.start_time) ||
    endMin > parseTimeToMinutes(wh.end_time)
  ) {
    return NextResponse.json(
      { error: "الوقت المختار خارج ساعات العمل" },
      { status: 400 }
    );
  }

  if (wh.break_start && wh.break_end) {
    if (
      startMin < parseTimeToMinutes(wh.break_end) &&
      endMin > parseTimeToMinutes(wh.break_start)
    ) {
      return NextResponse.json(
        { error: "الوقت المختار يتعارض مع فترة الاستراحة" },
        { status: 400 }
      );
    }
  }

  const isBlocked = ((blocks ?? []) as BlockedSlot[]).some((blk) => {
    if (blk.employee_id && blk.employee_id !== booking.employee_id) return false;
    if (blk.is_full_day) return true;
    if (!blk.start_time || !blk.end_time) return false;
    return (
      startMin < parseTimeToMinutes(blk.end_time) &&
      endMin > parseTimeToMinutes(blk.start_time)
    );
  });

  if (isBlocked) {
    return NextResponse.json(
      { error: "التاريخ أو الوقت المختار محجوب" },
      { status: 400 }
    );
  }

  const { data: updated, error } = await admin
    .from("bookings")
    .update({
      appointment_date: payload.appointmentDate,
      start_time: `${startTimeNorm}:00`,
      end_time: `${endTimeNorm}:00`,
      status: "confirmed",
    })
    .eq("id", booking.id)
    .select("*")
    .single();

  if (error) {
    if (error.code === "23P01") {
      return NextResponse.json(
        { error: "عذراً، الموعد الجديد محجوز بالفعل. يرجى اختيار وقت آخر." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await admin.from("booking_change_history").insert({
    business_id: booking.business_id,
    booking_id: booking.id,
    previous_date: booking.appointment_date,
    previous_start_time: booking.start_time,
    previous_end_time: booking.end_time,
    previous_employee_id: booking.employee_id,
    new_date: payload.appointmentDate,
    new_start_time: `${startTimeNorm}:00`,
    new_end_time: `${endTimeNorm}:00`,
    new_employee_id: booking.employee_id,
    reason: "Rescheduled by customer",
  });

  rescheduleBookingReminder({
    businessId: booking.business_id,
    bookingId: booking.id,
    newDate: payload.appointmentDate,
    newStartTime: startTimeNorm,
  }).catch(() => {});

  return NextResponse.json({ booking: updated });
}
