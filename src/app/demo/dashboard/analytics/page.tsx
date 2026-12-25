import { getServerI18n } from "@/lib/i18n/server";
import { computeBusinessAnalytics } from "@/lib/analytics/calculations";
import {
  DEMO_BOOKINGS,
  DEMO_BUSINESS,
  DEMO_EMPLOYEES,
  DEMO_SERVICES,
} from "@/lib/demo-data";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function DemoAnalyticsPage() {
  const { locale, t } = await getServerI18n();
  const year = new Date().getUTCFullYear();
  const data = computeBusinessAnalytics({
    bookings: DEMO_BOOKINGS,
    yearBookings: DEMO_BOOKINGS,
    services: DEMO_SERVICES,
    employees: DEMO_EMPLOYEES,
    year,
  });

  return (
    <div>
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
        وضع المعاينة التجريبية — الإحصائيات والتقارير
      </div>
      <DashboardShell
        business={DEMO_BUSINESS}
        remainingDays={20}
        locale={locale}
        t={t}
        basePath="/demo/dashboard"
        publicBookingHref="/demo/book"
      >
        <h2 className="text-2xl font-extrabold">الإحصائيات والتقارير (تجريبي)</h2>
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="text-xs text-muted-foreground">إجمالي الحجوزات</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-extrabold">{data.kpis.total}</CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="text-xs text-muted-foreground">معدل الحضور</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-extrabold text-primary">
              {data.kpis.attendanceRate}%
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="text-xs text-muted-foreground">معدل الإلغاء</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-extrabold text-red-600">
              {data.kpis.cancellationRate}%
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="text-xs text-muted-foreground">إيرادات مسجلة</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-extrabold text-emerald-700">
              {data.kpis.completedRevenue} EGP
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">أداء الخدمات</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {data.servicePerformance.map((s) => (
              <div
                key={s.id}
                className="flex justify-between rounded-lg border border-border px-3 py-2"
              >
                <span className="font-bold">{s.name}</span>
                <span>
                  {s.total} حجز · {s.revenue} EGP
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </DashboardShell>
    </div>
  );
}
