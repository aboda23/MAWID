import type { Booking } from "@/types/database";

export interface DashboardOverviewStats {
  todayTotal: number;
  confirmed: number;
  waiting: number;
  completed: number;
  cancelled: number;
  dailyRevenue: number;
  monthlyRevenue: number;
  attendanceRate: number;
  todayAppointments: Booking[];
  upcomingAppointments: Booking[];
}

export function computeDashboardStats(
  bookings: Booking[],
  todayDateStr: string
): DashboardOverviewStats {
  const currentMonthPrefix = todayDateStr.slice(0, 7); // YYYY-MM

  const todayAppointments = bookings
    .filter((b) => b.appointment_date === todayDateStr)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));

  const upcomingAppointments = bookings
    .filter(
      (b) =>
        b.appointment_date >= todayDateStr &&
        b.status !== "cancelled" &&
        b.status !== "completed" &&
        b.status !== "no_show"
    )
    .sort((a, b) => {
      const dateCmp = a.appointment_date.localeCompare(b.appointment_date);
      return dateCmp !== 0 ? dateCmp : a.start_time.localeCompare(b.start_time);
    })
    .slice(0, 8);

  let confirmed = 0;
  let waiting = 0;
  let completed = 0;
  let cancelled = 0;
  let noShow = 0;
  let dailyRevenue = 0;
  let monthlyRevenue = 0;

  for (const b of bookings) {
    if (b.status === "confirmed") confirmed++;
    else if (b.status === "waiting") waiting++;
    else if (b.status === "completed") completed++;
    else if (b.status === "cancelled") cancelled++;
    else if (b.status === "no_show") noShow++;

    const countsAsRevenue = b.status === "completed" || b.status === "confirmed";
    if (countsAsRevenue) {
      if (b.appointment_date === todayDateStr) {
        dailyRevenue += Number(b.price_snapshot || 0);
      }
      if (b.appointment_date.startsWith(currentMonthPrefix)) {
        monthlyRevenue += Number(b.price_snapshot || 0);
      }
    }
  }

  const attendanceDenominator = completed + noShow;
  const attendanceRate =
    attendanceDenominator > 0
      ? Math.round((completed / attendanceDenominator) * 100)
      : 100;

  return {
    todayTotal: todayAppointments.length,
    confirmed,
    waiting,
    completed,
    cancelled,
    dailyRevenue,
    monthlyRevenue,
    attendanceRate,
    todayAppointments,
    upcomingAppointments,
  };
}
