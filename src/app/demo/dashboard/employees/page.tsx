import { getServerI18n } from "@/lib/i18n/server";
import {
  DEMO_BUSINESS,
  DEMO_EMPLOYEES,
  DEMO_SERVICES,
} from "@/lib/demo-data";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { EmployeesManager } from "@/components/dashboard/employees-manager";

export default async function DemoEmployeesPage() {
  const { locale, t } = await getServerI18n();
  const initialEmployees = DEMO_EMPLOYEES.map((e) => ({
    ...e,
    service_ids: DEMO_SERVICES.map((s) => s.id),
    working_hours: [],
  }));

  return (
    <div>
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
        وضع المعاينة التجريبية — الأطباء والموظفون
      </div>
      <DashboardShell
        business={DEMO_BUSINESS}
        remainingDays={20}
        locale={locale}
        t={t}
        basePath="/demo/dashboard"
        publicBookingHref="/demo/book"
      >
        <EmployeesManager
          initialEmployees={initialEmployees}
          services={DEMO_SERVICES}
          locale={locale}
        />
      </DashboardShell>
    </div>
  );
}
