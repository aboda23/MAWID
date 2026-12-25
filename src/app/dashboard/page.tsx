import {
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Clock,
  DollarSign,
  TrendingUp,
  UserCheck,
  XCircle,
} from "lucide-react";
import { requireActiveSubscriberPage } from "@/lib/auth/guards";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { computeDashboardStats } from "@/lib/dashboard/stats";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Booking } from "@/types/database";

export default async function SubscriberDashboardPage() {
  const { business, remainingDays } = await requireActiveSubscriberPage();
  const { locale, t } = await getServerI18n();
  const supabase = await createClient();

  const todayStr = new Date().toISOString().slice(0, 10);
  const [{ data: bookings }, { data: settings }] = await Promise.all([
    supabase
      .from("bookings")
      .select("*")
      .eq("business_id", business.id)
      .order("appointment_date", { ascending: true }),
    supabase
      .from("business_settings")
      .select("currency")
      .eq("business_id", business.id)
      .single(),
  ]);

  const currency = settings?.currency ?? "SAR";
  const stats = computeDashboardStats((bookings ?? []) as Booking[], todayStr);

  const kpis = [
    {
      label: locale === "ar" ? "حجوزات اليوم" : "Today's Bookings",
      value: stats.todayTotal,
      icon: CalendarCheck2,
      color: "text-primary",
    },
    {
      label: locale === "ar" ? "مؤكدة" : "Confirmed",
      value: stats.confirmed,
      icon: CheckCircle2,
      color: "text-emerald-600",
    },
    {
      label: locale === "ar" ? "قيد الانتظار" : "Waiting",
      value: stats.waiting,
      icon: Clock,
      color: "text-amber-600",
    },
    {
      label: locale === "ar" ? "مكتملة" : "Completed",
      value: stats.completed,
      icon: UserCheck,
      color: "text-secondary",
    },
    {
      label: locale === "ar" ? "ملغاة" : "Cancelled",
      value: stats.cancelled,
      icon: XCircle,
      color: "text-red-600",
    },
    {
      label: locale === "ar" ? "نسبة الحضور" : "Attendance Rate",
      value: `${stats.attendanceRate}%`,
      icon: TrendingUp,
      color: "text-primary",
    },
    {
      label: locale === "ar" ? "إيرادات اليوم" : "Daily Revenue",
      value: `${stats.dailyRevenue.toFixed(0)} ${currency}`,
      icon: DollarSign,
      color: "text-emerald-700",
    },
    {
      label: locale === "ar" ? "إيرادات الشهر" : "Monthly Revenue",
      value: `${stats.monthlyRevenue.toFixed(0)} ${currency}`,
      icon: DollarSign,
      color: "text-secondary",
    },
  ];

  return (
    <DashboardShell
      business={business}
      remainingDays={remainingDays}
      locale={locale}
      t={t}
    >
      <div>
        <h2 className="text-2xl font-extrabold text-foreground">
          {locale === "ar" ? "لوحة التحكم" : "Dashboard Overview"}
        </h2>
        <p className="text-sm text-muted-foreground">
          {locale === "ar"
            ? "ملخص المواعيد والإيرادات المباشر من قاعدة البيانات"
            : "Live appointments and revenue summary"}
        </p>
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
            <CardTitle className="text-base">
              {locale === "ar" ? "مواعيد اليوم" : "Today's Appointments"}
            </CardTitle>
            <CalendarCheck2 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            {stats.todayAppointments.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {locale === "ar"
                  ? "لا توجد مواعيد مسجلة لهذا اليوم"
                  : "No appointments scheduled for today"}
              </p>
            ) : (
              <div className="space-y-3">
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
                    <Badge variant="neutral">{b.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">
              {locale === "ar" ? "المواعيد القادمة" : "Upcoming Appointments"}
            </CardTitle>
            <CalendarClock className="h-4 w-4 text-secondary" />
          </CardHeader>
          <CardContent>
            {stats.upcomingAppointments.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {locale === "ar"
                  ? "لا توجد مواعيد قادمة حالياً"
                  : "No upcoming appointments"}
              </p>
            ) : (
              <div className="space-y-3">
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
                    <Badge variant="active">{b.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
