import { getServerI18n } from "@/lib/i18n/server";
import { DEMO_WA_LINK, DEMO_WA_NUMBER } from "@/lib/demo-data";
import { AdminInquiriesManager } from "@/components/admin/admin-inquiries-manager";

export default async function DemoAdminInquiriesPage() {
  const { locale, t } = await getServerI18n();
  const sampleInquiries = [
    {
      id: "demo-inq-1",
      business_name: "مركز النخبة لطب الأسنان",
      owner_name: "د. محمد حسن",
      business_type: "clinic",
      whatsapp_number: DEMO_WA_NUMBER,
      whatsapp_link: DEMO_WA_LINK,
      city: "القاهرة",
      requested_plan: "growth",
      message: "نرغب بتفعيل النظام لـ 3 أطباء",
      status: "pending" as const,
      created_at: new Date().toISOString(),
    },
  ];

  return (
    <div>
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
        وضع المعاينة التجريبية — طلبات الاشتراك الجديدة
      </div>
      <AdminInquiriesManager
        initialInquiries={sampleInquiries}
        locale={locale}
        t={t}
        basePath="/demo/admin"
      />
    </div>
  );
}
