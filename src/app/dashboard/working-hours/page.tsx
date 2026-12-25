import { requireActiveSubscriberPage } from "@/lib/auth/guards";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { WorkingHoursManager } from "@/components/dashboard/working-hours-manager";
import type { BlockedSlot, Employee, WorkingHour } from "@/types/database";

export default async function WorkingHoursPage() {
  const { business, remainingDays } = await requireActiveSubscriberPage();
  const { locale, t } = await getServerI18n();
  const supabase = await createClient();

  const [{ data: businessHours }, { data: blockedSlots }, { data: employees }] =
    await Promise.all([
      supabase
        .from("working_hours")
        .select("*")
        .eq("business_id", business.id)
        .is("employee_id", null)
        .order("day_of_week", { ascending: true }),
      supabase
        .from("blocked_slots")
        .select("*")
        .eq("business_id", business.id)
        .order("blocked_date", { ascending: true }),
      supabase
        .from("employees")
        .select("*")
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
      <WorkingHoursManager
        initialBusinessHours={(businessHours ?? []) as WorkingHour[]}
        initialBlockedSlots={(blockedSlots ?? []) as BlockedSlot[]}
        employees={(employees ?? []) as Employee[]}
        locale={locale}
      />
    </DashboardShell>
  );
}
