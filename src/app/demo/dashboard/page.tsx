import { notFound } from "next/navigation";
import {
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Clock,
  DollarSign,
  MessageCircle,
  TrendingUp,
  UserCheck,
  XCircle,
} from "lucide-react";
import { getServerI18n } from "@/lib/i18n/server";
import { computeDashboardStats } from "@/lib/dashboard/stats";
import {
  DEMO_BOOKINGS,
  DEMO_BUSINESS,
  DEMO_WA_LINK,
  DEMO_WA_NUMBER,
} from "@/lib/demo-data";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function DemoSubscriberDashboardPage() {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PUBLIC_SUPABASE_URL
  ) {
    notFound();
  }

  const { locale, t } = await getServerI18n();
  const todayStr = new Date().toISOString().slice(0, 10);
  const stats = computeDashboardStats(DEMO_BOOKINGS, todayStr);

  const kpis = [
    { label: "حجوزات اليوم", value: stats.todayTotal, icon: CalendarCheck2, color: "text-primary" },
    { label: "مؤكدة", value: stats.confirmed, icon: CheckCircle2, color: "text-emerald-600" },
    { label: "قيد الانتظار", value: stats.waiting, icon: Clock, color: "text-amber-600" },
    { label: "مكتملة", value: stats.completed, icon: UserCheck, color: "text-secondary" },
    { label: "ملغاة", value: stats.cancelled, icon: XCircle, color: "text-red-600" },
    { label: "نسبة الحضور", value: `${stats.attendanceRate}%`, icon: TrendingUp, color: "text-primary" },
    { label: "إيرادات اليوم", value: `${stats.dailyRevenue} EGP`, icon: DollarSign, color: "text-emerald-700" },
    { label: "إيرادات الشهر", value: `${stats.monthlyRevenue} EGP`, icon: DollarSign, color: "text-secondary" },
  ];

  return (
    <div>
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
        معاينة حساب المشترك (عيادة النور التجريبية) — بيانات تجريبية قبل ربط Supabase
      </div>
      <DashboardShell
        business={DEMO_BUSINESS}
        remainingDays={20}
        locale={locale}
        t={t}
        basePath="/demo/dashboard"
        publicBookingHref="/demo/book"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold text-foreground">لوحة التحكم</h2>
            <p className="text-sm text-muted-foreground">
              واتساب المالك المربوط:{" "}
              <span className="font-mono font-bold" dir="ltr">
                {DEMO_WA_NUMBER}
              </span>
            </p>
          </div>
          <a href={DEMO_WA_LINK} target="_blank" rel="noreferrer">
            <Button variant="outline" size="sm">
              <MessageCircle className="h-4 w-4 text-emerald-600" />
              <span>تجربة محادثة واتساب</span>
            </Button>
          </a>
        </div>

        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Card key={kpi.label}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    {kpi.label}
                  </CardTitle>
                  <Icon className={`h-4 w-4 ${kpi.color}`} />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-extrabold text-foreground">
                    {kpi.value}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">مواعيد اليوم</CardTitle>
              <CalendarCheck2 className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent className="space-y-3">
              {stats.todayAppointments.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl border border-border p-3 text-sm"
                >
                  <div>
                    <p className="font-bold text-foreground">{b.customer_name}</p>
                    <p className="text-xs text-muted-foreground" dir="ltr">
                      {b.customer_phone} · {b.start_time.slice(0, 5)}
                    </p>
                  </div>
                  <Badge variant="active">{b.status}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">المواعيد القادمة</CardTitle>
              <CalendarClock className="h-4 w-4 text-secondary" />
            </CardHeader>
            <CardContent className="space-y-3">
              {stats.upcomingAppointments.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl border border-border p-3 text-sm"
                >
                  <div>
                    <p className="font-bold text-foreground">{b.customer_name}</p>
                    <p className="text-xs text-muted-foreground" dir="ltr">
                      {b.appointment_date} · {b.start_time.slice(0, 5)}
                    </p>
                  </div>
                  <Badge variant="neutral">{b.status}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </DashboardShell>
    </div>
  );
}
