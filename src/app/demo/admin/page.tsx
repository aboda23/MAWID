import { notFound } from "next/navigation";
import { getServerI18n } from "@/lib/i18n/server";
import { DEMO_SUBSCRIBERS } from "@/lib/demo-data";
import { SuperAdminDashboard } from "@/components/admin/super-admin-dashboard";

export default async function DemoAdminPage() {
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
        وضع المعاينة التجريبية (بيانات وهمية بدون Supabase) — رقم واتساب المالك المربوط: +201070459789
      </div>
      <SuperAdminDashboard
        initialSubscribers={DEMO_SUBSCRIBERS}
        locale={locale}
        t={t}
        basePath="/demo/admin"
      />
    </div>
  );
}
