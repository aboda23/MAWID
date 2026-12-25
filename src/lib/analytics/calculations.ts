import type {
  Booking,
  BookingStatus,
  Business,
  Employee,
  Service,
  Subscription,
  SubscriptionHistory,
} from "@/types/database";

export type DateRangePreset =
  | "today"
  | "yesterday"
  | "last7"
  | "last30"
  | "this_month"
  | "last_month"
  | "custom";

export function formatDateUTC(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function resolveDateRange(
  preset: DateRangePreset,
  customFrom?: string | null,
  customTo?: string | null,
  now: Date = new Date()
): { from: string; to: string } {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  if (preset === "today") {
    const s = formatDateUTC(today);
    return { from: s, to: s };
  }
  if (preset === "yesterday") {
    const y = new Date(today);
    y.setUTCDate(y.getUTCDate() - 1);
    const s = formatDateUTC(y);
    return { from: s, to: s };
  }
  if (preset === "last7") {
    const start = new Date(today);
    start.setUTCDate(start.getUTCDate() - 6);
    return { from: formatDateUTC(start), to: formatDateUTC(today) };
  }
  if (preset === "this_month") {
    const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    return { from: formatDateUTC(start), to: formatDateUTC(today) };
  }
  if (preset === "last_month") {
    const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
    const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0));
    return { from: formatDateUTC(start), to: formatDateUTC(end) };
  }
  if (preset === "custom" && customFrom && customTo) {
    return customFrom <= customTo
      ? { from: customFrom, to: customTo }
      : { from: customTo, to: customFrom };
  }
  // Default: last30
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 29);
  return { from: formatDateUTC(start), to: formatDateUTC(today) };
}

/**
 * Metric Definitions (documented consistently for all views):
 * - Eligible Appointments = Completed + No-show (cancelled/pending/confirmed/waiting excluded).
 * - Attendance Rate (%) = Eligible > 0 ? round((Completed / Eligible) * 100) : 0.
 * - No-show Rate (%) = Eligible > 0 ? round((No-show / Eligible) * 100) : 0.
 * - Cancellation Rate (%) = Total > 0 ? round((Cancelled / Total) * 100) : 0.
 * - Revenue: Because MAWID does not currently store separate payment transactions,
 *   revenue metrics represent **recorded/estimated** booking values (`price_snapshot`),
 *   NOT confirmed collected cash.
 *     - recordedRevenue = sum(price_snapshot) for confirmed + completed bookings.
 *     - completedRevenue = sum(price_snapshot) for completed bookings only.
 *     - averageAppointmentValue = Completed > 0 ? completedRevenue / Completed : 0.
 */
export interface BusinessAnalyticsKPIs {
  total: number;
  confirmed: number;
  completed: number;
  cancelled: number;
  no_show: number;
  pending: number;
  waiting: number;
  eligible: number;
  attendanceRate: number;
  noShowRate: number;
  cancellationRate: number;
  recordedRevenue: number;
  completedRevenue: number;
  averageAppointmentValue: number;
}

export interface MonthlyReportRow {
  month: number; // 1..12
  labelAr: string;
  labelEn: string;
  total: number;
  completed: number;
  cancelled: number;
  no_show: number;
  attendanceRate: number;
  recordedRevenue: number;
}

export interface WeeklyReportRow {
  date: string; // YYYY-MM-DD
  dayOfWeek: number; // 0..6
  labelAr: string;
  labelEn: string;
  total: number;
  completed: number;
  cancelled: number;
  no_show: number;
  attendanceRate: number;
  recordedRevenue: number;
}

export const MONTH_LABELS = {
  ar: [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
  ],
  en: [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ],
};

const DAY_LABELS = {
  ar: ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};

export function computeKPIs(bookings: Booking[]): BusinessAnalyticsKPIs {
  // Deduplicate by booking ID to guarantee zero double counting
  const uniqueMap = new Map<string, Booking>();
  for (const b of bookings) uniqueMap.set(b.id, b);
  const rows = Array.from(uniqueMap.values());

  let confirmed = 0;
  let completed = 0;
  let cancelled = 0;
  let no_show = 0;
  let pending = 0;
  let waiting = 0;
  let recordedRevenue = 0;
  let completedRevenue = 0;

  for (const b of rows) {
    const price = Number(b.price_snapshot) || 0;
    if (b.status === "confirmed") {
      confirmed++;
      recordedRevenue += price;
    } else if (b.status === "completed") {
      completed++;
      recordedRevenue += price;
      completedRevenue += price;
    } else if (b.status === "cancelled") {
      cancelled++;
    } else if (b.status === "no_show") {
      no_show++;
    } else if (b.status === "pending") {
      pending++;
    } else if (b.status === "waiting") {
      waiting++;
    }
  }

  const total = rows.length;
  const eligible = completed + no_show;
  const attendanceRate = eligible > 0 ? Math.round((completed / eligible) * 100) : 0;
  const noShowRate = eligible > 0 ? Math.round((no_show / eligible) * 100) : 0;
  const cancellationRate = total > 0 ? Math.round((cancelled / total) * 100) : 0;
  const averageAppointmentValue =
    completed > 0 ? Math.round((completedRevenue / completed) * 100) / 100 : 0;

  return {
    total,
    confirmed,
    completed,
    cancelled,
    no_show,
    pending,
    waiting,
    eligible,
    attendanceRate,
    noShowRate,
    cancellationRate,
    recordedRevenue: Math.round(recordedRevenue * 100) / 100,
    completedRevenue: Math.round(completedRevenue * 100) / 100,
    averageAppointmentValue,
  };
}

export function computeBusinessAnalytics(params: {
  bookings: Booking[];
  yearBookings: Booking[];
  services: Service[];
  employees: Employee[];
  year: number;
  now?: Date;
}) {
  const { bookings, yearBookings, services, employees, year, now = new Date() } = params;
  const kpis = computeKPIs(bookings);

  const svcNameMap = new Map(services.map((s) => [s.id, s.name]));
  const empNameMap = new Map(employees.map((e) => [e.id, e.name]));

  // Time series by date
  const byDateMap = new Map<string, number>();
  const dayOfWeekCounts = Array(7).fill(0) as number[];
  const hourCounts = new Map<number, number>();

  const serviceAgg = new Map<
    string,
    { id: string; name: string; total: number; completed: number; revenue: number }
  >();
  const empAgg = new Map<
    string,
    {
      id: string;
      name: string;
      total: number;
      completed: number;
      cancelled: number;
      no_show: number;
    }
  >();

  const uniqueFiltered = Array.from(new Map(bookings.map((b) => [b.id, b])).values());

  for (const b of uniqueFiltered) {
    byDateMap.set(b.appointment_date, (byDateMap.get(b.appointment_date) ?? 0) + 1);

    const dow = new Date(`${b.appointment_date}T00:00:00Z`).getUTCDay();
    if (dow >= 0 && dow <= 6) dayOfWeekCounts[dow] += 1;

    const hour = Number(b.start_time.slice(0, 2));
    if (!Number.isNaN(hour)) {
      hourCounts.set(hour, (hourCounts.get(hour) ?? 0) + 1);
    }

    // Service performance
    const sItem = serviceAgg.get(b.service_id) ?? {
      id: b.service_id,
      name: svcNameMap.get(b.service_id) ?? "Unknown",
      total: 0,
      completed: 0,
      revenue: 0,
    };
    sItem.total += 1;
    if (b.status === "completed") {
      sItem.completed += 1;
      sItem.revenue += Number(b.price_snapshot) || 0;
    }
    serviceAgg.set(b.service_id, sItem);

    // Employee performance
    const eItem = empAgg.get(b.employee_id) ?? {
      id: b.employee_id,
      name: empNameMap.get(b.employee_id) ?? "Unknown",
      total: 0,
      completed: 0,
      cancelled: 0,
      no_show: 0,
    };
    eItem.total += 1;
    if (b.status === "completed") eItem.completed += 1;
    else if (b.status === "cancelled") eItem.cancelled += 1;
    else if (b.status === "no_show") eItem.no_show += 1;
    empAgg.set(b.employee_id, eItem);
  }

  const bookingsOverTime = Array.from(byDateMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  const peakDays = dayOfWeekCounts.map((count, idx) => ({
    day: idx,
    labelAr: DAY_LABELS.ar[idx],
    labelEn: DAY_LABELS.en[idx],
    count,
  }));

  const peakHours = Array.from(hourCounts.entries())
    .sort(([a], [b]) => a - b)
    .map(([hour, count]) => ({
      hour: `${String(hour).padStart(2, "0")}:00`,
      count,
    }));

  const servicePerformance = Array.from(serviceAgg.values()).sort(
    (a, b) => b.total - a.total
  );

  const employeePerformance = Array.from(empAgg.values())
    .map((e) => {
      const eligible = e.completed + e.no_show;
      return {
        ...e,
        attendanceRate: eligible > 0 ? Math.round((e.completed / eligible) * 100) : 0,
      };
    })
    .sort((a, b) => b.total - a.total);

  // Status distribution
  const statusDistribution: Array<{ status: BookingStatus; count: number }> = [
    { status: "completed", count: kpis.completed },
    { status: "confirmed", count: kpis.confirmed },
    { status: "pending", count: kpis.pending + kpis.waiting },
    { status: "cancelled", count: kpis.cancelled },
    { status: "no_show", count: kpis.no_show },
  ];

  // Monthly Report (1..12 for selected year)
  const monthlyReport: MonthlyReportRow[] = Array.from({ length: 12 }, (_, idx) => {
    const monthNum = idx + 1;
    const prefix = `${year}-${String(monthNum).padStart(2, "0")}`;
    const monthRows = yearBookings.filter((b) =>
      b.appointment_date.startsWith(prefix)
    );
    const mKpi = computeKPIs(monthRows);
    return {
      month: monthNum,
      labelAr: MONTH_LABELS.ar[idx],
      labelEn: MONTH_LABELS.en[idx],
      total: mKpi.total,
      completed: mKpi.completed,
      cancelled: mKpi.cancelled,
      no_show: mKpi.no_show,
      attendanceRate: mKpi.attendanceRate,
      recordedRevenue: mKpi.completedRevenue,
    };
  });

  // Weekly Report (7 days: Sat -> Fri of current week, using real bookings)
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  // Distance back to Saturday (day 6)
  const daysSinceSaturday = (todayUtc.getUTCDay() + 1) % 7;
  const weekStart = new Date(todayUtc);
  weekStart.setUTCDate(weekStart.getUTCDate() - daysSinceSaturday);

  const combinedUnique = Array.from(
    new Map([...yearBookings, ...bookings].map((b) => [b.id, b])).values()
  );

  const weeklyReport: WeeklyReportRow[] = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(weekStart);
    d.setUTCDate(weekStart.getUTCDate() + idx);
    const dateStr = formatDateUTC(d);
    const dow = d.getUTCDay();
    const dayRows = combinedUnique.filter((b) => b.appointment_date === dateStr);
    const dKpi = computeKPIs(dayRows);
    return {
      date: dateStr,
      dayOfWeek: dow,
      labelAr: DAY_LABELS.ar[dow],
      labelEn: DAY_LABELS.en[dow].slice(0, 3),
      total: dKpi.total,
      completed: dKpi.completed,
      cancelled: dKpi.cancelled,
      no_show: dKpi.no_show,
      attendanceRate: dKpi.attendanceRate,
      recordedRevenue: dKpi.completedRevenue,
    };
  });

  // Factual Top Insights (only emitted when enough data exists)
  const insights: Array<{ ar: string; en: string }> = [];
  if (uniqueFiltered.length >= 3) {
    const topDay = [...peakDays].sort((a, b) => b.count - a.count)[0];
    if (topDay && topDay.count > 0) {
      insights.push({
        ar: `اليوم الأكثر ازدحاماً هو ${topDay.labelAr} (${topDay.count} حجوزات).`,
        en: `Your busiest day is ${topDay.labelEn} (${topDay.count} bookings).`,
      });
    }
    if (servicePerformance.length > 0) {
      const topSvc = servicePerformance[0];
      insights.push({
        ar: `الخدمة الأكثر طلباً هي "${topSvc.name}" (${topSvc.total} حجز).`,
        en: `Your most booked service is "${topSvc.name}" (${topSvc.total} bookings).`,
      });
    }
  }

  return {
    kpis,
    bookingsOverTime,
    statusDistribution,
    peakDays,
    peakHours,
    servicePerformance,
    employeePerformance,
    monthlyReport,
    weeklyReport,
    insights,
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildBookingsCsv(
  bookings: Booking[],
  services: Service[],
  employees: Employee[]
): string {
  const svcMap = new Map(services.map((s) => [s.id, s.name]));
  const empMap = new Map(employees.map((e) => [e.id, e.name]));

  const header = [
    "Booking Reference",
    "Appointment Date",
    "Start Time",
    "Customer Name",
    "Customer Phone",
    "Service",
    "Employee",
    "Status",
    "Recorded Amount (Estimated)",
  ];

  const rows = bookings.map((b) =>
    [
      b.booking_reference || b.id.slice(0, 8),
      b.appointment_date,
      b.start_time.slice(0, 5),
      b.customer_name,
      b.customer_phone,
      svcMap.get(b.service_id) ?? "",
      empMap.get(b.employee_id) ?? "",
      b.status,
      b.price_snapshot,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  // Prefix UTF-8 BOM for proper Arabic rendering in Excel
  return `\uFEFF${[header.join(","), ...rows].join("\n")}`;
}

export function computePlatformAnalytics(params: {
  businesses: Pick<Business, "id" | "name" | "slug" | "city" | "is_active">[];
  subscriptions: Pick<Subscription, "business_id" | "status" | "expires_at">[];
  history: Pick<SubscriptionHistory, "action" | "created_at">[];
  bookings: Pick<Booking, "business_id" | "appointment_date" | "status">[];
  notifications: Array<{ status: string }>;
  now?: Date;
}) {
  const now = params.now ?? new Date();
  const currentMonthPrefix = formatDateUTC(now).slice(0, 7);
  const thirtyDaysAgo = formatDateUTC(
    new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  );

  const subByBiz = new Map(params.subscriptions.map((s) => [s.business_id, s]));

  let activeSubscribers = 0;
  let expiredSubscriptions = 0;
  let suspendedBusinesses = 0;

  for (const b of params.businesses) {
    const sub = subByBiz.get(b.id);
    if (!b.is_active || sub?.status === "suspended") {
      suspendedBusinesses++;
    } else if (
      !sub ||
      sub.status === "expired" ||
      new Date(sub.expires_at).getTime() <= now.getTime()
    ) {
      expiredSubscriptions++;
    } else {
      activeSubscribers++;
    }
  }

  const totalBookings = params.bookings.length;
  const bookingsThisMonth = params.bookings.filter((b) =>
    b.appointment_date.startsWith(currentMonthPrefix)
  ).length;

  const bookingCountByBiz = new Map<string, number>();
  const recentBookingBiz = new Set<string>();
  const monthlyGrowthMap = new Map<string, number>();

  for (const bk of params.bookings) {
    bookingCountByBiz.set(bk.business_id, (bookingCountByBiz.get(bk.business_id) ?? 0) + 1);
    if (bk.appointment_date >= thirtyDaysAgo) {
      recentBookingBiz.add(bk.business_id);
    }
    const ym = bk.appointment_date.slice(0, 7);
    monthlyGrowthMap.set(ym, (monthlyGrowthMap.get(ym) ?? 0) + 1);
  }

  const mostActiveBusinesses = [...params.businesses]
    .map((b) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      city: b.city,
      bookingCount: bookingCountByBiz.get(b.id) ?? 0,
    }))
    .sort((a, b) => b.bookingCount - a.bookingCount)
    .slice(0, 10);

  const inactiveBusinesses = params.businesses
    .filter((b) => !recentBookingBiz.has(b.id))
    .map((b) => ({ id: b.id, name: b.name, slug: b.slug, city: b.city }));

  const newSubscribersByMonth = new Map<string, number>();
  let renewedCount = 0;
  let expiredHistoryCount = 0;

  for (const h of params.history) {
    const ym = h.created_at.slice(0, 7);
    if (h.action === "created") {
      newSubscribersByMonth.set(ym, (newSubscribersByMonth.get(ym) ?? 0) + 1);
    } else if (h.action === "renewed") {
      renewedCount++;
    } else if (h.action === "expired") {
      expiredHistoryCount++;
    }
  }

  const whatsappOverview = {
    total: params.notifications.length,
    sent: params.notifications.filter((n) => n.status === "sent").length,
    delivered: params.notifications.filter(
      (n) => n.status === "delivered" || n.status === "read"
    ).length,
    failed: params.notifications.filter((n) => n.status === "failed").length,
  };

  return {
    overview: {
      totalBusinesses: params.businesses.length,
      activeSubscribers,
      expiredSubscriptions,
      suspendedBusinesses,
      totalBookings,
      bookingsThisMonth,
    },
    subscriptionAnalytics: {
      newSubscribersByMonth: Array.from(newSubscribersByMonth.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, count]) => ({ month, count })),
      renewedCount,
      expiredHistoryCount,
      statusDistribution: [
        { status: "active", count: activeSubscribers },
        { status: "expired", count: expiredSubscriptions },
        { status: "suspended", count: suspendedBusinesses },
      ],
    },
    mostActiveBusinesses,
    inactiveBusinesses,
    monthlyBookingGrowth: Array.from(monthlyGrowthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, count })),
    whatsappOverview,
  };
}
