import { getServerI18n } from "@/lib/i18n/server";
import { aggregateCustomersFromBookings } from "@/lib/booking/management";
import { DEMO_BOOKINGS, DEMO_BUSINESS } from "@/lib/demo-data";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { CustomersManager } from "@/components/dashboard/customers-manager";

export default async function DemoCustomersPage() {
  const { locale, t } = await getServerI18n();
  const customers = aggregateCustomersFromBookings(DEMO_BOOKINGS);

  return (
    <div>
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
        وضع المعاينة التجريبية — العملاء
      </div>
      <DashboardShell
        business={DEMO_BUSINESS}
        remainingDays={20}
        locale={locale}
        t={t}
        basePath="/demo/dashboard"
        publicBookingHref="/demo/book"
      >
        <CustomersManager
          initialCustomers={customers}
          currency="EGP"
          locale={locale}
        />
      </DashboardShell>
    </div>
  );
}
