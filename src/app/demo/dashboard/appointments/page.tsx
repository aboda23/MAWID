import { getServerI18n } from "@/lib/i18n/server";
import {
  DEMO_BOOKINGS,
  DEMO_BUSINESS,
  DEMO_EMPLOYEES,
  DEMO_SERVICES,
} from "@/lib/demo-data";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { AppointmentsManager } from "@/components/dashboard/appointments-manager";

export default async function DemoAppointmentsPage() {
  const { locale, t } = await getServerI18n();
  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div>
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
        وضع المعاينة التجريبية — المواعيد والتقويم
      </div>
      <DashboardShell
        business={DEMO_BUSINESS}
        remainingDays={20}
        locale={locale}
        t={t}
        basePath="/demo/dashboard"
        publicBookingHref="/demo/book"
      >
        <AppointmentsManager
          initialBookings={DEMO_BOOKINGS}
          services={DEMO_SERVICES}
          employees={DEMO_EMPLOYEES}
          currency="EGP"
          todayStr={todayStr}
          locale={locale}
        />
      </DashboardShell>
    </div>
  );
}
