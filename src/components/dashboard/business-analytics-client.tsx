"use client";

import * as React from "react";
import {
  BarChart3,
  Calendar,
  Download,
  Lightbulb,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type {
  BusinessAnalyticsKPIs,
  DateRangePreset,
  MonthlyReportRow,
  WeeklyReportRow,
} from "@/lib/analytics/calculations";
import type { Employee, Locale, Service } from "@/types/database";

interface AnalyticsData {
  range: { preset: string; from: string; to: string };
  year: number;
  currency: string;
  kpis: BusinessAnalyticsKPIs;
  bookingsOverTime: Array<{ date: string; count: number }>;
  statusDistribution: Array<{ status: string; count: number }>;
  peakDays: Array<{ day: number; labelAr: string; labelEn: string; count: number }>;
  peakHours: Array<{ hour: string; count: number }>;
  servicePerformance: Array<{
    id: string;
    name: string;
    total: number;
    completed: number;
    revenue: number;
  }>;
  employeePerformance: Array<{
    id: string;
    name: string;
    total: number;
    completed: number;
    cancelled: number;
    no_show: number;
    attendanceRate: number;
  }>;
  monthlyReport: MonthlyReportRow[];
  weeklyReport?: WeeklyReportRow[];
  insights: Array<{ ar: string; en: string }>;
}

const STATUS_LABELS: Record<string, { ar: string; en: string; color: string }> = {
  completed: { ar: "مكتمل", en: "Completed", color: "bg-teal-600" },
  confirmed: { ar: "مؤكد", en: "Confirmed", color: "bg-emerald-600" },
  pending: { ar: "انتظار", en: "Pending/Waiting", color: "bg-amber-500" },
  cancelled: { ar: "ملغي", en: "Cancelled", color: "bg-red-500" },
  no_show: { ar: "لم يحضر", en: "No-show", color: "bg-orange-500" },
};

export function BusinessAnalyticsClient({
  services,
  employees,
  locale,
}: {
  services: Pick<Service, "id" | "name">[];
  employees: Pick<Employee, "id" | "name">[];
  locale: Locale;
}) {
  const currentYear = new Date().getUTCFullYear();
  const [preset, setPreset] = React.useState<DateRangePreset>("last30");
  const [customFrom, setCustomFrom] = React.useState("");
  const [customTo, setCustomTo] = React.useState("");
  const [year, setYear] = React.useState(currentYear);
  const [reportView, setReportView] = React.useState<"monthly" | "weekly">("weekly");
  const [serviceId, setServiceId] = React.useState("all");
  const [employeeId, setEmployeeId] = React.useState("all");
  const [status, setStatus] = React.useState("all");

  const [data, setData] = React.useState<AnalyticsData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const queryString = React.useMemo(() => {
    const qs = new URLSearchParams();
    qs.set("range", preset);
    qs.set("year", String(year));
    if (preset === "custom" && customFrom && customTo) {
      qs.set("from", customFrom);
      qs.set("to", customTo);
    }
    if (serviceId !== "all") qs.set("serviceId", serviceId);
    if (employeeId !== "all") qs.set("employeeId", employeeId);
    if (status !== "all") qs.set("status", status);
    return qs.toString();
  }, [preset, customFrom, customTo, year, serviceId, employeeId, status]);

  React.useEffect(() => {
    let active = true;
    fetch(`/api/dashboard/analytics?${queryString}`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || "Failed to load analytics");
        return json as AnalyticsData;
      })
      .then((json) => {
        if (!active) return;
        setData(json);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Error");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [queryString]);

  const handleReset = () => {
    setPreset("last30");
    setCustomFrom("");
    setCustomTo("");
    setYear(currentYear);
    setServiceId("all");
    setEmployeeId("all");
    setStatus("all");
  };

  const maxMonthlyTotal = Math.max(
    1,
    ...(data?.monthlyReport.map((m) => m.total) ?? [1])
  );
  const weeklyRows = data?.weeklyReport ?? [];
  const maxWeeklyTotal = Math.max(1, ...weeklyRows.map((w) => w.total));
  const maxDayCount = Math.max(1, ...(data?.peakDays.map((d) => d.count) ?? [1]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-foreground">
            {locale === "ar" ? "الإحصائيات والتقارير" : "Analytics & Reports"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "إحصائيات دقيقة ومباشرة من سجلات الحجوزات الفعلية"
              : "Real-time statistics calculated directly from your booking records"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="h-4 w-4" />
            <span>{locale === "ar" ? "إعادة تعيين" : "Reset"}</span>
          </Button>
          <a href={`/api/dashboard/analytics/export?${queryString}`}>
            <Button type="button" size="sm">
              <Download className="h-4 w-4" />
              <span>{locale === "ar" ? "تصدير CSV" : "Export CSV"}</span>
            </Button>
          </a>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select
            value={preset}
            onChange={(e) => setPreset(e.target.value as DateRangePreset)}
          >
            <option value="today">{locale === "ar" ? "اليوم" : "Today"}</option>
            <option value="yesterday">{locale === "ar" ? "أمس" : "Yesterday"}</option>
            <option value="last7">{locale === "ar" ? "آخر 7 أيام" : "Last 7 Days"}</option>
            <option value="last30">{locale === "ar" ? "آخر 30 يوماً" : "Last 30 Days"}</option>
            <option value="this_month">{locale === "ar" ? "هذا الشهر" : "This Month"}</option>
            <option value="last_month">{locale === "ar" ? "الشهر الماضي" : "Last Month"}</option>
            <option value="custom">{locale === "ar" ? "فترة مخصصة" : "Custom Range"}</option>
          </Select>

          <Select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
            <option value="all">{locale === "ar" ? "جميع الخدمات" : "All Services"}</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>

          <Select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
            <option value="all">{locale === "ar" ? "جميع الموظفين" : "All Employees"}</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>

          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">{locale === "ar" ? "جميع الحالات" : "All Statuses"}</option>
            <option value="confirmed">{locale === "ar" ? "مؤكد" : "Confirmed"}</option>
            <option value="completed">{locale === "ar" ? "مكتمل" : "Completed"}</option>
            <option value="pending">{locale === "ar" ? "قيد الانتظار" : "Pending"}</option>
            <option value="cancelled">{locale === "ar" ? "ملغي" : "Cancelled"}</option>
            <option value="no_show">{locale === "ar" ? "لم يحضر" : "No-show"}</option>
          </Select>

          <Select value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>

          {preset === "custom" && (
            <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap gap-3 pt-1">
              <Input
                type="date"
                dir="ltr"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-44"
              />
              <Input
                type="date"
                dir="ltr"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-44"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="py-16 flex items-center justify-center text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin me-2" />
          <span>{locale === "ar" ? "جاري حساب الإحصائيات..." : "Loading analytics..."}</span>
        </div>
      ) : data ? (
        <>
          {/* KPI Cards */}
          <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {locale === "ar" ? "إجمالي الحجوزات" : "Total Bookings"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold">{data.kpis.total}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {locale === "ar" ? "معدل الحضور" : "Attendance Rate"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-primary">
                  {data.kpis.attendanceRate}%
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {data.kpis.completed} / {data.kpis.eligible}{" "}
                  {locale === "ar" ? "موعد مؤهل" : "eligible"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {locale === "ar" ? "معدل الإلغاء / عدم الحضور" : "Cancel / No-show"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-extrabold text-red-600">
                  {data.kpis.cancellationRate}% / {data.kpis.noShowRate}%
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {locale === "ar"
                    ? "إيرادات مسجلة (تقديرية)"
                    : "Recorded Revenue (Est.)"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-emerald-700">
                  {data.kpis.completedRevenue.toFixed(0)} {data.currency}
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {locale === "ar" ? "متوسط الموعد:" : "Avg:"}{" "}
                  {data.kpis.averageAppointmentValue.toFixed(0)} {data.currency}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Factual Insights */}
          {data.insights.length > 0 && (
            <Card className="border-emerald-200 bg-emerald-50/40">
              <CardContent className="p-4 flex items-start gap-3">
                <Lightbulb className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div className="space-y-1 text-sm text-emerald-950 font-medium">
                  {data.insights.map((ins, i) => (
                    <p key={i}>{ins[locale]}</p>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Weekly / Monthly Report Toggle (Real Booking Data) */}
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />
                <span>
                  {reportView === "weekly"
                    ? locale === "ar"
                      ? "التقرير الأسبوعي (السبت – الجمعة)"
                      : "Weekly Report (Sat – Fri)"
                    : locale === "ar"
                      ? `التقرير الشهري (${data.year})`
                      : `Monthly Report (${data.year})`}
                </span>
              </CardTitle>

              <div className="inline-flex rounded-xl bg-muted p-1 text-xs font-bold self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setReportView("weekly")}
                  className={`rounded-lg px-3.5 py-1.5 transition-colors cursor-pointer ${
                    reportView === "weekly"
                      ? "bg-white text-primary shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {locale === "ar" ? "أسبوعي" : "Weekly"}
                </button>
                <button
                  type="button"
                  onClick={() => setReportView("monthly")}
                  className={`rounded-lg px-3.5 py-1.5 transition-colors cursor-pointer ${
                    reportView === "monthly"
                      ? "bg-white text-primary shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {locale === "ar" ? "شهري" : "Monthly"}
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {reportView === "weekly" ? (
                <>
                  {/* Weekly bar chart */}
                  <div className="grid grid-cols-7 gap-2 items-end h-40 pt-4">
                    {weeklyRows.map((w) => {
                      const pct = Math.max(
                        4,
                        Math.round((w.total / maxWeeklyTotal) * 100)
                      );
                      return (
                        <div
                          key={w.date}
                          className="flex flex-col items-center gap-1 h-full justify-end"
                          title={`${w.labelAr} (${w.date}): ${w.total} (${w.attendanceRate}%)`}
                        >
                          <span className="text-[11px] font-bold text-muted-foreground">
                            {w.total > 0 ? w.total : ""}
                          </span>
                          <div
                            className="w-full max-w-12 rounded-t-md bg-teal-600/85 hover:bg-teal-600 transition-all"
                            style={{ height: `${w.total > 0 ? pct : 3}%` }}
                          />
                          <span className="text-[10px] font-semibold text-foreground truncate max-w-full">
                            {locale === "ar" ? w.labelAr : w.labelEn}
                          </span>
                          <span className="text-[9px] text-muted-foreground" dir="ltr">
                            {w.date.slice(5)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="border-y border-border bg-muted/40 text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "اليوم" : "Day"}
                          </th>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "التاريخ" : "Date"}
                          </th>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "الإجمالي" : "Total"}
                          </th>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "مكتمل" : "Completed"}
                          </th>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "ملغي" : "Cancelled"}
                          </th>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "لم يحضر" : "No-show"}
                          </th>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "الحضور %" : "Attendance %"}
                          </th>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "إيرادات مسجلة" : "Est. Revenue"}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border bg-white">
                        {weeklyRows.map((w) => (
                          <tr key={w.date}>
                            <td className="px-3 py-2 font-bold">
                              {locale === "ar" ? w.labelAr : w.labelEn}
                            </td>
                            <td className="px-3 py-2 text-muted-foreground" dir="ltr">
                              {w.date}
                            </td>
                            <td className="px-3 py-2 font-semibold">{w.total}</td>
                            <td className="px-3 py-2 text-emerald-700">{w.completed}</td>
                            <td className="px-3 py-2 text-red-600">{w.cancelled}</td>
                            <td className="px-3 py-2 text-orange-600">{w.no_show}</td>
                            <td className="px-3 py-2 font-bold text-primary">
                              {w.attendanceRate}%
                            </td>
                            <td className="px-3 py-2">
                              {w.recordedRevenue.toFixed(0)} {data.currency}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <>
                  {/* Bar chart comparing months */}
                  <div className="grid grid-cols-12 gap-1.5 items-end h-40 pt-4">
                    {data.monthlyReport.map((m) => {
                      const pct = Math.max(
                        4,
                        Math.round((m.total / maxMonthlyTotal) * 100)
                      );
                      return (
                        <div
                          key={m.month}
                          className="flex flex-col items-center gap-1 h-full justify-end"
                          title={`${m.labelEn}: ${m.total} bookings (${m.attendanceRate}% attendance)`}
                        >
                          <span className="text-[10px] font-bold text-muted-foreground">
                            {m.total > 0 ? m.total : ""}
                          </span>
                          <div
                            className="w-full rounded-t-md bg-primary/85 hover:bg-primary transition-all"
                            style={{ height: `${m.total > 0 ? pct : 3}%` }}
                          />
                          <span className="text-[10px] text-muted-foreground truncate max-w-full">
                            {locale === "ar" ? m.labelAr.slice(0, 3) : m.labelEn}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="border-y border-border bg-muted/40 text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "الشهر" : "Month"}
                          </th>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "الإجمالي" : "Total"}
                          </th>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "مكتمل" : "Completed"}
                          </th>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "ملغي" : "Cancelled"}
                          </th>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "لم يحضر" : "No-show"}
                          </th>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "الحضور %" : "Attendance %"}
                          </th>
                          <th className="px-3 py-2 text-start font-semibold">
                            {locale === "ar" ? "إيرادات مسجلة" : "Est. Revenue"}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border bg-white">
                        {data.monthlyReport.map((m) => (
                          <tr key={m.month}>
                            <td className="px-3 py-2 font-bold">
                              {locale === "ar" ? m.labelAr : m.labelEn}
                            </td>
                            <td className="px-3 py-2 font-semibold">{m.total}</td>
                            <td className="px-3 py-2 text-emerald-700">{m.completed}</td>
                            <td className="px-3 py-2 text-red-600">{m.cancelled}</td>
                            <td className="px-3 py-2 text-orange-600">{m.no_show}</td>
                            <td className="px-3 py-2 font-bold text-primary">
                              {m.attendanceRate}%
                            </td>
                            <td className="px-3 py-2">
                              {m.recordedRevenue.toFixed(0)} {data.currency}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Status Distribution & Peak Days */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  <span>
                    {locale === "ar" ? "توزيع حالات الحجز" : "Status Distribution"}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.statusDistribution.map((item) => {
                  const meta = STATUS_LABELS[item.status];
                  const pct =
                    data.kpis.total > 0
                      ? Math.round((item.count / data.kpis.total) * 100)
                      : 0;
                  return (
                    <div key={item.status} className="space-y-1 text-xs">
                      <div className="flex justify-between font-semibold">
                        <span>{meta[locale]}</span>
                        <span>
                          {item.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full ${meta.color}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {locale === "ar" ? "الأيام الأكثر ازدحاماً" : "Peak Days of Week"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {data.peakDays.map((d) => {
                  const pct = Math.round((d.count / maxDayCount) * 100);
                  return (
                    <div key={d.day} className="space-y-1 text-xs">
                      <div className="flex justify-between font-semibold">
                        <span>{locale === "ar" ? d.labelAr : d.labelEn}</span>
                        <span>{d.count}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-secondary"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          {/* Service & Employee Performance */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {locale === "ar" ? "أداء الخدمات" : "Service Performance"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {data.servicePerformance.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    {locale === "ar" ? "لا توجد بيانات للفترة المحددة" : "No data for range"}
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {data.servicePerformance.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5"
                      >
                        <div>
                          <div className="font-bold text-foreground">{s.name}</div>
                          <div className="text-muted-foreground">
                            {s.total} {locale === "ar" ? "حجز" : "total"} · {s.completed}{" "}
                            {locale === "ar" ? "مكتمل" : "completed"}
                          </div>
                        </div>
                        <Badge variant="active">
                          {s.revenue.toFixed(0)} {data.currency}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {employees.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {locale === "ar" ? "أداء الموظفين" : "Employee Performance"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {data.employeePerformance.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      {locale === "ar" ? "لا توجد بيانات للفترة المحددة" : "No data for range"}
                    </p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {data.employeePerformance.map((e) => (
                        <div
                          key={e.id}
                          className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5"
                        >
                          <div>
                            <div className="font-bold text-foreground">{e.name}</div>
                            <div className="text-muted-foreground">
                              {e.total} {locale === "ar" ? "موعد" : "bookings"} ·{" "}
                              {e.cancelled} {locale === "ar" ? "ملغي" : "cancelled"}
                            </div>
                          </div>
                          <Badge variant="neutral">
                            {e.attendanceRate}% {locale === "ar" ? "حضور" : "att."}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
