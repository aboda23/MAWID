import { requireActiveSubscriberPage } from "@/lib/auth/guards";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SettingsManager } from "@/components/dashboard/settings-manager";
import type { BusinessSettings } from "@/types/database";

export default async function BusinessSettingsPage() {
  const { business, remainingDays } = await requireActiveSubscriberPage();
  const { locale, t } = await getServerI18n();
  const supabase = await createClient();

  const { data: settings } = await supabase
    .from("business_settings")
    .select(
      "id, business_id, timezone, currency, default_language, slot_interval_minutes, booking_lead_time_minutes, max_advance_days, buffer_minutes, cancellation_deadline_hours, reschedule_deadline_hours, allow_auto_employee_assignment"
    )
    .eq("business_id", business.id)
    .single<BusinessSettings>();

  return (
    <DashboardShell
      business={business}
      remainingDays={remainingDays}
      locale={locale}
      t={t}
    >
      <SettingsManager
        initialBusiness={business}
        initialSettings={settings ?? null}
        locale={locale}
      />
    </DashboardShell>
  );
}
