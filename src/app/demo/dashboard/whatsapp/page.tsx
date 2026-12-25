import { getServerI18n } from "@/lib/i18n/server";
import { DEMO_BUSINESS, DEMO_WA_LINK, DEMO_WA_NUMBER } from "@/lib/demo-data";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SubscriberWhatsAppManager } from "@/components/dashboard/subscriber-whatsapp-manager";

export default async function DemoDashboardWhatsAppPage() {
  const { locale, t } = await getServerI18n();

  return (
    <div>
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
        وضع المعاينة التجريبية — إعدادات واتساب (+201070459789)
      </div>
      <DashboardShell
        business={DEMO_BUSINESS}
        remainingDays={20}
        locale={locale}
        t={t}
        basePath="/demo/dashboard"
        publicBookingHref="/demo/book"
      >
        <SubscriberWhatsAppManager
          ownerWhatsAppNumber={DEMO_WA_NUMBER}
          ownerWhatsAppLink={DEMO_WA_LINK}
          initialSettings={{
            whatsapp_sender_type: "platform",
            whatsapp_connection_status: "connected",
            whatsapp_template_status: "approved",
            whatsapp_connected_phone: DEMO_WA_NUMBER,
            whatsapp_send_confirmations: true,
            whatsapp_send_reminders: true,
            whatsapp_send_thank_you: false,
            whatsapp_review_url: "",
          }}
          initialHistory={[
            {
              id: "demo-notif-1",
              notification_type: "confirmation",
              sender_type: "platform",
              recipient_phone: DEMO_WA_NUMBER,
              status: "sent",
              scheduled_for: new Date().toISOString(),
              sent_at: new Date().toISOString(),
              error_message: null,
            },
          ]}
          locale={locale}
        />
      </DashboardShell>
    </div>
  );
}
