import { requireActiveSubscriberPage } from "@/lib/auth/guards";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SubscriberWhatsAppManager } from "@/components/dashboard/subscriber-whatsapp-manager";

export default async function DashboardWhatsAppPage() {
  const { business, remainingDays } = await requireActiveSubscriberPage();
  const { locale, t } = await getServerI18n();
  const supabase = await createClient();

  const [{ data: settings }, { data: history }] = await Promise.all([
    supabase
      .from("business_settings")
      .select(
        "whatsapp_sender_type, whatsapp_connection_status, whatsapp_template_status, whatsapp_connected_phone, whatsapp_send_confirmations, whatsapp_send_reminders, whatsapp_send_thank_you, whatsapp_review_url"
      )
      .eq("business_id", business.id)
      .single(),
    supabase
      .from("booking_notifications")
      .select(
        "id, notification_type, sender_type, recipient_phone, status, scheduled_for, sent_at, error_message"
      )
      .eq("business_id", business.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <DashboardShell
      business={business}
      remainingDays={remainingDays}
      locale={locale}
      t={t}
    >
      <SubscriberWhatsAppManager
        ownerWhatsAppNumber={business.owner_whatsapp_number || ""}
        ownerWhatsAppLink={business.owner_whatsapp_link || ""}
        initialSettings={settings ?? null}
        initialHistory={history ?? []}
        locale={locale}
      />
    </DashboardShell>
  );
}
