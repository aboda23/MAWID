import { notFound } from "next/navigation";
import { Clock } from "lucide-react";
import { validatePublicBusinessAccess } from "@/lib/subscription/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerI18n } from "@/lib/i18n/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PublicBookingFlow } from "@/components/public/public-booking-flow";
import type {
  BusinessSettings,
  Employee,
  EmployeeService,
  Service,
  WorkingHour,
} from "@/types/database";

export default async function PublicBusinessPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { locale, t } = await getServerI18n();
  const access = await validatePublicBusinessAccess(slug);

  if (access.reason === "not_found") {
    notFound();
  }

  if (!access.allowed || !access.business) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md text-center shadow-lg">
          <CardHeader className="space-y-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-red-700">
              <Clock className="h-7 w-7" />
            </div>
            <CardTitle className="text-xl">
              {locale === "ar"
                ? "صفحة الحجز غير متاحة حالياً"
                : "Booking Page Currently Unavailable"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground leading-relaxed">
            {locale === "ar"
              ? "نعتذر، الحجز الإلكتروني لهذه المنشأة متوقف مؤقتاً."
              : "Sorry, online booking for this business is temporarily paused."}
          </CardContent>
        </Card>
      </div>
    );
  }

  const business = access.business;
  const admin = createAdminClient();

  const [
    { data: services },
    { data: employees },
    { data: employeeServices },
    { data: workingHours },
    { data: settings },
  ] = await Promise.all([
    admin
      .from("services")
      .select("*")
      .eq("business_id", business.id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false }),
    admin
      .from("employees")
      .select("*")
      .eq("business_id", business.id)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    admin
      .from("employee_services")
      .select("*")
      .eq("business_id", business.id),
    admin
      .from("working_hours")
      .select("*")
      .eq("business_id", business.id)
      .is("employee_id", null)
      .order("day_of_week", { ascending: true }),
    admin
      .from("business_settings")
      .select("*")
      .eq("business_id", business.id)
      .single<BusinessSettings>(),
  ]);

  return (
    <PublicBookingFlow
      business={business}
      services={(services ?? []) as Service[]}
      employees={(employees ?? []) as Employee[]}
      employeeServices={(employeeServices ?? []) as EmployeeService[]}
      workingHours={(workingHours ?? []) as WorkingHour[]}
      currency={settings?.currency ?? "SAR"}
      allowAutoAssign={settings?.allow_auto_employee_assignment ?? true}
      announcementText={settings?.announcement_text ?? ""}
      announcementEnabled={settings?.announcement_enabled ?? false}
      locale={locale}
      switchLangLabel={t.nav.switchLang}
    />
  );
}
