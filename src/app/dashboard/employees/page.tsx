import { requireActiveSubscriberPage } from "@/lib/auth/guards";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { EmployeesManager } from "@/components/dashboard/employees-manager";
import type { Employee, Service, WorkingHour } from "@/types/database";

export default async function EmployeesPage() {
  const { business, remainingDays } = await requireActiveSubscriberPage();
  const { locale, t } = await getServerI18n();
  const supabase = await createClient();

  const [{ data: employees }, { data: services }, { data: links }, { data: empHours }] =
    await Promise.all([
      supabase
        .from("employees")
        .select("*")
        .eq("business_id", business.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("services")
        .select("*")
        .eq("business_id", business.id)
        .order("name", { ascending: true }),
      supabase
        .from("employee_services")
        .select("employee_id, service_id")
        .eq("business_id", business.id),
      supabase
        .from("working_hours")
        .select("*")
        .eq("business_id", business.id)
        .not("employee_id", "is", null)
        .order("day_of_week", { ascending: true }),
    ]);

  const svcMap = new Map<string, string[]>();
  for (const l of links ?? []) {
    const arr = svcMap.get(l.employee_id) ?? [];
    arr.push(l.service_id);
    svcMap.set(l.employee_id, arr);
  }

  const whMap = new Map<string, WorkingHour[]>();
  for (const w of (empHours ?? []) as WorkingHour[]) {
    if (!w.employee_id) continue;
    const arr = whMap.get(w.employee_id) ?? [];
    arr.push(w);
    whMap.set(w.employee_id, arr);
  }

  const initialEmployees = ((employees ?? []) as Employee[]).map((e) => ({
    ...e,
    service_ids: svcMap.get(e.id) ?? [],
    working_hours: whMap.get(e.id) ?? [],
  }));

  return (
    <DashboardShell
      business={business}
      remainingDays={remainingDays}
      locale={locale}
      t={t}
    >
      <EmployeesManager
        initialEmployees={initialEmployees}
        services={(services ?? []) as Service[]}
        locale={locale}
      />
    </DashboardShell>
  );
}
