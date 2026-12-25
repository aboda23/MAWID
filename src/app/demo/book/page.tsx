import { notFound } from "next/navigation";
import { getServerI18n } from "@/lib/i18n/server";
import {
  DEMO_BUSINESS,
  DEMO_EMP_SERVICES,
  DEMO_EMPLOYEES,
  DEMO_SERVICES,
  DEMO_WORKING_HOURS,
} from "@/lib/demo-data";
import { PublicBookingFlow } from "@/components/public/public-booking-flow";

export default async function DemoPublicBookingPage() {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PUBLIC_SUPABASE_URL
  ) {
    notFound();
  }

  const { locale, t } = await getServerI18n();

  return (
    <div>
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
        معاينة صفحة الحجز العامة للعميل (عيادة النور التجريبية — واتساب: +201070459789)
      </div>
      <PublicBookingFlow
        business={DEMO_BUSINESS}
        services={DEMO_SERVICES}
        employees={DEMO_EMPLOYEES}
        employeeServices={DEMO_EMP_SERVICES}
        workingHours={DEMO_WORKING_HOURS}
        currency="EGP"
        allowAutoAssign={true}
        announcementText=""
        announcementEnabled={false}
        locale={locale}
        switchLangLabel={t.nav.switchLang}
        demoMode={true}
      />
    </div>
  );
}
