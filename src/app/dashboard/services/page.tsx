import { requireActiveSubscriberPage } from "@/lib/auth/guards";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ServicesManager } from "@/components/dashboard/services-manager";
import type { Employee, Service } from "@/types/database";

export default async function ServicesPage() {
  const { business, remainingDays } = await requireActiveSubscriberPage();
  const { locale, t } = await getServerI18n();
  const supabase = await createClient();

  const [{ data: services }, { data: employees }, { data: links }, { data: settings }] =
    await Promise.all([
      supabase
        .from("services")
        .select("*")
        .eq("business_id", business.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("employees")
        .select("*")
        .eq("business_id", business.id)
        .order("name", { ascending: true }),
      supabase
        .from("employee_services")
        .select("service_id, employee_id")
        .eq("business_id", business.id),
      supabase
        .from("business_settings")
        .select("currency")
        .eq("business_id", business.id)
        .single(),
    ]);

  const empMap = new Map<string, string[]>();
  for (const l of links ?? []) {
    const arr = empMap.get(l.service_id) ?? [];
    arr.push(l.employee_id);
    empMap.set(l.service_id, arr);
  }

  const initialServices = ((services ?? []) as Service[]).map((s) => ({
    ...s,
    employee_ids: empMap.get(s.id) ?? [],
  }));

  return (
    <DashboardShell
      business={business}
      remainingDays={remainingDays}
      locale={locale}
      t={t}
    >
      <ServicesManager
        initialServices={initialServices}
        employees={(employees ?? []) as Employee[]}
        currency={settings?.currency ?? "SAR"}
        locale={locale}
      />
    </DashboardShell>
  );
}
