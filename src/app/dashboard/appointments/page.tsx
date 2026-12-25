import { requireActiveSubscriberPage } from "@/lib/auth/guards";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { AppointmentsManager } from "@/components/dashboard/appointments-manager";
import type { Booking, Employee, Service } from "@/types/database";

export default async function AppointmentsPage() {
  const { business, remainingDays } = await requireActiveSubscriberPage();
  const { locale, t } = await getServerI18n();
  const supabase = await createClient();

  const [{ data: bookings }, { data: services }, { data: employees }, { data: settings }] =
    await Promise.all([
      supabase
        .from("bookings")
        .select("*")
        .eq("business_id", business.id)
        .order("appointment_date", { ascending: true })
        .order("start_time", { ascending: true }),
      supabase
        .from("services")
        .select("*")
        .eq("business_id", business.id)
        .order("name", { ascending: true }),
      supabase
        .from("employees")
        .select("*")
        .eq("business_id", business.id)
        .order("name", { ascending: true }),
      supabase
        .from("business_settings")
        .select("currency")
        .eq("business_id", business.id)
        .single(),
    ]);

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <DashboardShell
      business={business}
      remainingDays={remainingDays}
      locale={locale}
      t={t}
    >
      <AppointmentsManager
        initialBookings={(bookings ?? []) as Booking[]}
        services={(services ?? []) as Service[]}
        employees={(employees ?? []) as Employee[]}
        currency={settings?.currency ?? "SAR"}
        todayStr={todayStr}
        locale={locale}
      />
    </DashboardShell>
  );
}
