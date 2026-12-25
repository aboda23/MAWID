import type { BlockedSlot, Booking, WorkingHour } from "@/types/database";

export function parseTimeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

export function formatMinutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function resolveWorkingHoursForDay(
  workingHours: WorkingHour[],
  employeeId: string,
  dayOfWeek: number
): WorkingHour | null {
  const empHour = workingHours.find(
    (w) => w.employee_id === employeeId && w.day_of_week === dayOfWeek
  );
  if (empHour) return empHour;

  const bizHour = workingHours.find(
    (w) => w.employee_id === null && w.day_of_week === dayOfWeek
  );
  return bizHour ?? null;
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart;
}

export interface SlotCalculationParams {
  dateStr: string; // YYYY-MM-DD
  employeeId: string;
  serviceDurationMinutes: number;
  slotIntervalMinutes: number;
  bufferMinutes: number;
  leadTimeMinutes: number;
  maxAdvanceDays: number;
  workingHours: WorkingHour[];
  blockedSlots: BlockedSlot[];
  existingBookings: Pick<
    Booking,
    "employee_id" | "appointment_date" | "start_time" | "end_time" | "status"
  >[];
  now?: Date;
}

export function getAvailableTimeSlots(params: SlotCalculationParams): string[] {
  const {
    dateStr,
    employeeId,
    serviceDurationMinutes,
    slotIntervalMinutes,
    bufferMinutes,
    leadTimeMinutes,
    maxAdvanceDays,
    workingHours,
    blockedSlots,
    existingBookings,
    now = new Date(),
  } = params;

  const targetDate = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(targetDate.getTime())) return [];

  const todayStr = now.toISOString().slice(0, 10);
  if (dateStr < todayStr) return [];

  const maxDate = new Date(now.getTime() + maxAdvanceDays * 24 * 60 * 60 * 1000);
  const maxDateStr = maxDate.toISOString().slice(0, 10);
  if (dateStr > maxDateStr) return [];

  const dayOfWeek = targetDate.getUTCDay();
  const wh = resolveWorkingHoursForDay(workingHours, employeeId, dayOfWeek);
  if (!wh || wh.is_closed || !wh.start_time || !wh.end_time) {
    return [];
  }

  // Check full-day blocks
  const dayBlocks = blockedSlots.filter(
    (b) =>
      b.blocked_date === dateStr &&
      (b.employee_id === null || b.employee_id === employeeId)
  );
  if (dayBlocks.some((b) => b.is_full_day)) {
    return [];
  }

  const workStart = parseTimeToMinutes(wh.start_time);
  const workEnd = parseTimeToMinutes(wh.end_time);
  const breakStart = wh.break_start ? parseTimeToMinutes(wh.break_start) : null;
  const breakEnd = wh.break_end ? parseTimeToMinutes(wh.break_end) : null;

  const activeBookings = existingBookings
    .filter(
      (b) =>
        b.employee_id === employeeId &&
        b.appointment_date === dateStr &&
        b.status !== "cancelled" &&
        b.status !== "no_show"
    )
    .map((b) => ({
      start: parseTimeToMinutes(b.start_time),
      end: parseTimeToMinutes(b.end_time) + bufferMinutes,
    }));

  const partialBlocks = dayBlocks
    .filter((b) => !b.is_full_day && b.start_time && b.end_time)
    .map((b) => ({
      start: parseTimeToMinutes(b.start_time!),
      end: parseTimeToMinutes(b.end_time!),
    }));

  // Lead-time cutoff if booking for today
  let minStartMinutes = workStart;
  if (dateStr === todayStr) {
    const nowMinutes = now.getHours() * 60 + now.getMinutes() + leadTimeMinutes;
    minStartMinutes = Math.max(workStart, nowMinutes);
  }

  const slots: string[] = [];
  for (
    let start = workStart;
    start + serviceDurationMinutes <= workEnd;
    start += slotIntervalMinutes
  ) {
    if (start < minStartMinutes) continue;
    const end = start + serviceDurationMinutes;

    // Check break overlap
    if (breakStart !== null && breakEnd !== null && overlaps(start, end, breakStart, breakEnd)) {
      continue;
    }

    // Check partial blocked slots overlap
    if (partialBlocks.some((blk) => overlaps(start, end, blk.start, blk.end))) {
      continue;
    }

    // Check existing bookings (+ buffer) overlap
    if (activeBookings.some((bk) => overlaps(start, end, bk.start, bk.end))) {
      continue;
    }

    slots.push(formatMinutesToTime(start));
  }

  return slots;
}

export function getAvailableDates(params: {
  employeeIds: string[];
  serviceDurationMinutes: number;
  slotIntervalMinutes: number;
  bufferMinutes: number;
  leadTimeMinutes: number;
  maxAdvanceDays: number;
  workingHours: WorkingHour[];
  blockedSlots: BlockedSlot[];
  existingBookings: Pick<
    Booking,
    "employee_id" | "appointment_date" | "start_time" | "end_time" | "status"
  >[];
  now?: Date;
}): string[] {
  const now = params.now ?? new Date();
  const availableDates: string[] = [];

  for (let offset = 0; offset <= params.maxAdvanceDays; offset++) {
    const d = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
    const dateStr = d.toISOString().slice(0, 10);

    const hasSlot = params.employeeIds.some(
      (empId) =>
        getAvailableTimeSlots({
          ...params,
          dateStr,
          employeeId: empId,
          now,
        }).length > 0
    );

    if (hasSlot) {
      availableDates.push(dateStr);
    }
  }

  return availableDates;
}
