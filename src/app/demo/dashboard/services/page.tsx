import { getServerI18n } from "@/lib/i18n/server";
import {
  DEMO_BUSINESS,
  DEMO_EMPLOYEES,
  DEMO_SERVICES,
} from "@/lib/demo-data";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ServicesManager } from "@/components/dashboard/services-manager";

export default async function DemoServicesPage() {
  const { locale, t } = await getServerI18n();
  const initialServices = DEMO_SERVICES.map((s) => ({
    ...s,
    employee_ids: [DEMO_EMPLOYEES[0].id],
  }));

  return (
    <div>
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
        وضع المعاينة التجريبية — الخدمات
      </div>
      <DashboardShell
        business={DEMO_BUSINESS}
        remainingDays={20}
        locale={locale}
        t={t}
        basePath="/demo/dashboard"
        publicBookingHref="/demo/book"
      >
        <ServicesManager
          initialServices={initialServices}
          employees={DEMO_EMPLOYEES}
          currency="EGP"
          locale={locale}
        />
      </DashboardShell>
    </div>
  );
}
