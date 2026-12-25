import { getServerI18n } from "@/lib/i18n/server";
import { DEMO_SUBSCRIBERS } from "@/lib/demo-data";
import { SubscriptionsManager } from "@/components/admin/subscriptions-manager";

export default async function DemoAdminSubscriptionsPage() {
  const { locale, t } = await getServerI18n();
  return (
    <div>
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
        وضع المعاينة التجريبية — إدارة الاشتراكات
      </div>
      <SubscriptionsManager
        initialSubscribers={DEMO_SUBSCRIBERS}
        locale={locale}
        t={t}
        basePath="/demo/admin"
      />
    </div>
  );
}
