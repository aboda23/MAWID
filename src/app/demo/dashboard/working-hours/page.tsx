import { getServerI18n } from "@/lib/i18n/server";
import {
  DEMO_BUSINESS,
  DEMO_EMPLOYEES,
  DEMO_WORKING_HOURS,
} from "@/lib/demo-data";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { WorkingHoursManager } from "@/components/dashboard/working-hours-manager";

export default async function DemoWorkingHoursPage() {
  const { locale, t } = await getServerI18n();

  return (
    <div>
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
        وضع المعاينة التجريبية — ساعات العمل والإجازات
      </div>
      <DashboardShell
        business={DEMO_BUSINESS}
        remainingDays={20}
        locale={locale}
        t={t}
        basePath="/demo/dashboard"
        publicBookingHref="/demo/book"
      >
        <WorkingHoursManager
          initialBusinessHours={DEMO_WORKING_HOURS}
          initialBlockedSlots={[]}
          employees={DEMO_EMPLOYEES}
          locale={locale}
        />
      </DashboardShell>
    </div>
  );
}
