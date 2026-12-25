import { getServerI18n } from "@/lib/i18n/server";
import { DEMO_SUBSCRIBERS } from "@/lib/demo-data";
import { AdminWhatsAppManager } from "@/components/admin/admin-whatsapp-manager";

export default async function DemoAdminWhatsAppPage() {
  const { locale, t } = await getServerI18n();
  const items = DEMO_SUBSCRIBERS.map((s) => ({
    id: s.id,
    name: s.name,
    owner_name: s.owner_name,
    slug: s.slug,
    phone: s.phone,
    owner_whatsapp_number: s.owner_whatsapp_number,
    owner_whatsapp_link: s.owner_whatsapp_link,
    whatsapp: {
      whatsapp_sender_type: "platform" as const,
      whatsapp_connection_status: "connected" as const,
      whatsapp_template_status: "approved" as const,
      whatsapp_connected_phone: s.owner_whatsapp_number,
    },
  }));

  return (
    <div>
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
        وضع المعاينة التجريبية — إدارة واتساب (+201070459789)
      </div>
      <AdminWhatsAppManager
        initialBusinesses={items}
        totals={{ total: 24, sent: 19, failed: 1, blocked: 0, pending: 4 }}
        recentErrors={[]}
        locale={locale}
        t={t}
        basePath="/demo/admin"
      />
    </div>
  );
}
