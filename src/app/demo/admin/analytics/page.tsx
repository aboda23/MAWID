import { getServerI18n } from "@/lib/i18n/server";
import { DEMO_BOOKINGS, DEMO_SUBSCRIBERS } from "@/lib/demo-data";
import { AdminHeader } from "@/components/admin/admin-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function DemoAdminAnalyticsPage() {
  const { locale, t } = await getServerI18n();

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
        وضع المعاينة التجريبية — تقارير المنصة
      </div>
      <AdminHeader locale={locale} t={t} basePath="/demo/admin" />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        <h2 className="text-2xl font-extrabold">إحصائيات المنصة (تجريبي)</h2>
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">إجمالي المنشآت</div>
              <div className="text-2xl font-extrabold mt-1">{DEMO_SUBSCRIBERS.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">نشط</div>
              <div className="text-2xl font-extrabold text-emerald-700 mt-1">2</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">منتهي</div>
              <div className="text-2xl font-extrabold text-red-600 mt-1">1</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">إجمالي الحجوزات</div>
              <div className="text-2xl font-extrabold text-primary mt-1">{DEMO_BOOKINGS.length}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">المنشآت الأكثر نشاطاً</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {DEMO_SUBSCRIBERS.map((b, i) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5"
              >
                <div>
                  <div className="font-bold">{b.name}</div>
                  <div className="text-muted-foreground">{b.city}</div>
                </div>
                <Badge variant="active">{3 - i} حجز</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
