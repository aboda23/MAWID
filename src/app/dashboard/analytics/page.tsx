import { requireActiveSubscriberPage } from "@/lib/auth/guards";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { BusinessAnalyticsClient } from "@/components/dashboard/business-analytics-client";

export default async function DashboardAnalyticsPage() {
  const { business, remainingDays } = await requireActiveSubscriberPage();
  const { locale, t } = await getServerI18n();
  const supabase = await createClient();

  const [{ data: services }, { data: employees }] = await Promise.all([
    supabase
      .from("services")
      .select("id, name")
      .eq("business_id", business.id)
      .order("name", { ascending: true }),
    supabase
      .from("employees")
      .select("id, name")
      .eq("business_id", business.id)
      .order("name", { ascending: true }),
  ]);

  return (
    <DashboardShell
      business={business}
      remainingDays={remainingDays}
      locale={locale}
      t={t}
    >
      <BusinessAnalyticsClient
        services={services ?? []}
        employees={employees ?? []}
        locale={locale}
      />
    </DashboardShell>
  );
}
