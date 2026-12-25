import { getServerI18n } from "@/lib/i18n/server";
import { DEMO_BUSINESS } from "@/lib/demo-data";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SettingsManager } from "@/components/dashboard/settings-manager";

export default async function DemoSettingsPage() {
  const { locale, t } = await getServerI18n();

  return (
    <div>
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
        وضع المعاينة التجريبية — إعدادات المنشأة
      </div>
      <DashboardShell
        business={DEMO_BUSINESS}
        remainingDays={20}
        locale={locale}
        t={t}
        basePath="/demo/dashboard"
        publicBookingHref="/demo/book"
      >
        <SettingsManager
          initialBusiness={DEMO_BUSINESS}
          initialSettings={{
            id: "demo-set-1",
            business_id: DEMO_BUSINESS.id,
            timezone: "Africa/Cairo",
            currency: "EGP",
            default_language: "ar",
            slot_interval_minutes: 30,
            booking_lead_time_minutes: 30,
            max_advance_days: 30,
            buffer_minutes: 0,
            cancellation_deadline_hours: 12,
            reschedule_deadline_hours: 12,
            allow_auto_employee_assignment: true,
            announcement_text: "",
            announcement_enabled: false,
            whatsapp_enabled: true,
            whatsapp_sender_type: "platform",
            whatsapp_connection_status: "connected",
            whatsapp_template_status: "approved",
            whatsapp_connected_phone: DEMO_BUSINESS.phone,
            whatsapp_phone_number_id: null,
            whatsapp_business_account_id: null,
            whatsapp_access_token_encrypted: null,
            whatsapp_send_confirmations: true,
            whatsapp_send_reminders: true,
            whatsapp_send_thank_you: false,
            whatsapp_review_url: "",
            created_at: "",
            updated_at: "",
          }}
          locale={locale}
        />
      </DashboardShell>
    </div>
  );
}
