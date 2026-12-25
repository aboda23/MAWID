import { requireActiveSubscriberPage } from "@/lib/auth/guards";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { aggregateCustomersFromBookings } from "@/lib/booking/management";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { CustomersManager } from "@/components/dashboard/customers-manager";
import type { Booking } from "@/types/database";

export default async function CustomersPage() {
  const { business, remainingDays } = await requireActiveSubscriberPage();
  const { locale, t } = await getServerI18n();
  const supabase = await createClient();

  const [{ data: bookings }, { data: settings }] = await Promise.all([
    supabase
      .from("bookings")
      .select("*")
      .eq("business_id", business.id)
      .order("appointment_date", { ascending: false }),
    supabase
      .from("business_settings")
      .select("currency")
      .eq("business_id", business.id)
      .single(),
  ]);

  const customers = aggregateCustomersFromBookings((bookings ?? []) as Booking[]);

  return (
    <DashboardShell
      business={business}
      remainingDays={remainingDays}
      locale={locale}
      t={t}
    >
      <CustomersManager
        initialCustomers={customers}
        currency={settings?.currency ?? "SAR"}
        locale={locale}
      />
    </DashboardShell>
  );
}
