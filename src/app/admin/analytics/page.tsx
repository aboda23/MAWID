import { requireSuperAdminPage } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerI18n } from "@/lib/i18n/server";
import { computePlatformAnalytics } from "@/lib/analytics/calculations";
import { AdminHeader } from "@/components/admin/admin-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function AdminAnalyticsPage() {
  await requireSuperAdminPage();
  const { locale, t } = await getServerI18n();
  const admin = createAdminClient();

  const [
    { data: businesses },
    { data: subscriptions },
    { data: history },
    { data: bookings },
    { data: notifications },
  ] = await Promise.all([
    admin.from("businesses").select("id, name, slug, city, is_active"),
    admin.from("subscriptions").select("business_id, status, expires_at"),
    admin.from("subscription_history").select("action, created_at"),
    admin.from("bookings").select("business_id, appointment_date, status"),
    admin.from("booking_notifications").select("status"),
  ]);

  const data = computePlatformAnalytics({
    businesses: businesses ?? [],
    subscriptions: subscriptions ?? [],
    history: history ?? [],
    bookings: bookings ?? [],
    notifications: notifications ?? [],
  });

  return (
    <div className="min-h-screen bg-background">
      <AdminHeader locale={locale} t={t} />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        <div>
          <h2 className="text-2xl font-extrabold text-foreground">
            {locale === "ar"
              ? "إحصائيات المنصة الشاملة"
              : "Platform-Wide Analytics"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "مؤشرات أداء منصة موعد والاشتراكات والحجوزات وإشعارات واتساب"
              : "MAWID SaaS metrics across all subscribers, bookings, and notifications"}
          </p>
        </div>

        {/* Platform KPIs */}
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-6">
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">
                {locale === "ar" ? "إجمالي المنشآت" : "Total Businesses"}
              </div>
              <div className="text-2xl font-extrabold mt-1">
                {data.overview.totalBusinesses}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">
                {locale === "ar" ? "نشط" : "Active"}
              </div>
              <div className="text-2xl font-extrabold text-emerald-700 mt-1">
                {data.overview.activeSubscribers}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">
                {locale === "ar" ? "منتهي" : "Expired"}
              </div>
              <div className="text-2xl font-extrabold text-red-600 mt-1">
                {data.overview.expiredSubscriptions}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">
                {locale === "ar" ? "معلق" : "Suspended"}
              </div>
              <div className="text-2xl font-extrabold text-amber-600 mt-1">
                {data.overview.suspendedBusinesses}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">
                {locale === "ar" ? "إجمالي الحجوزات" : "Total Bookings"}
              </div>
              <div className="text-2xl font-extrabold text-primary mt-1">
                {data.overview.totalBookings}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">
                {locale === "ar" ? "حجوزات الشهر" : "This Month"}
              </div>
              <div className="text-2xl font-extrabold text-secondary mt-1">
                {data.overview.bookingsThisMonth}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Subscription & WhatsApp Summaries */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {locale === "ar" ? "ملخص الاشتراكات" : "Subscription Summary"}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl border border-border p-3">
                <div className="text-xs text-muted-foreground">
                  {locale === "ar" ? "عمليات التجديد" : "Renewals"}
                </div>
                <div className="text-xl font-extrabold text-primary mt-1">
                  {data.subscriptionAnalytics.renewedCount}
                </div>
              </div>
              <div className="rounded-xl border border-border p-3">
                <div className="text-xs text-muted-foreground">
                  {locale === "ar" ? "حالات الانتهاء المسجلة" : "Expired Events"}
                </div>
                <div className="text-xl font-extrabold text-red-600 mt-1">
                  {data.subscriptionAnalytics.expiredHistoryCount}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {locale === "ar" ? "ملخص إشعارات واتساب" : "WhatsApp Overview"}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-4 gap-2 text-center text-xs">
              <div className="rounded-lg border border-border p-2.5">
                <div className="text-muted-foreground">
                  {locale === "ar" ? "الإجمالي" : "Total"}
                </div>
                <div className="text-lg font-extrabold mt-0.5">
                  {data.whatsappOverview.total}
                </div>
              </div>
              <div className="rounded-lg border border-border p-2.5">
                <div className="text-muted-foreground">
                  {locale === "ar" ? "مرسل" : "Sent"}
                </div>
                <div className="text-lg font-extrabold text-primary mt-0.5">
                  {data.whatsappOverview.sent}
                </div>
              </div>
              <div className="rounded-lg border border-border p-2.5">
                <div className="text-muted-foreground">
                  {locale === "ar" ? "مستلم" : "Delivered"}
                </div>
                <div className="text-lg font-extrabold text-emerald-700 mt-0.5">
                  {data.whatsappOverview.delivered}
                </div>
              </div>
              <div className="rounded-lg border border-border p-2.5">
                <div className="text-muted-foreground">
                  {locale === "ar" ? "فشل" : "Failed"}
                </div>
                <div className="text-lg font-extrabold text-red-600 mt-0.5">
                  {data.whatsappOverview.failed}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Most Active & Inactive Businesses */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {locale === "ar"
                  ? "المنشآت الأكثر نشاطاً"
                  : "Most Active Businesses"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {data.mostActiveBusinesses.length === 0 ? (
                <p className="py-6 text-center text-muted-foreground">-</p>
              ) : (
                data.mostActiveBusinesses.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5"
                  >
                    <div>
                      <div className="font-bold">{b.name}</div>
                      <div className="text-muted-foreground">{b.city}</div>
                    </div>
                    <Badge variant="active">
                      {b.bookingCount} {locale === "ar" ? "حجز" : "bookings"}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {locale === "ar"
                  ? "منشآت بدون حجوزات خلال 30 يوماً"
                  : "Businesses Without Recent Bookings (30d)"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {data.inactiveBusinesses.length === 0 ? (
                <p className="py-6 text-center text-muted-foreground">
                  {locale === "ar" ? "جميع المنشآت نشطة" : "All businesses have recent bookings"}
                </p>
              ) : (
                data.inactiveBusinesses.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5"
                  >
                    <div>
                      <div className="font-bold">{b.name}</div>
                      <div className="text-muted-foreground">{b.city}</div>
                    </div>
                    <Badge variant="neutral">/{b.slug}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
