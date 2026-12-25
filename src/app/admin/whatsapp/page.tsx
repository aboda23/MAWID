import { requireSuperAdminPage } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerI18n } from "@/lib/i18n/server";
import { AdminWhatsAppManager } from "@/components/admin/admin-whatsapp-manager";

export default async function AdminWhatsAppPage() {
  await requireSuperAdminPage();
  const { locale, t } = await getServerI18n();
  const admin = createAdminClient();

  const [{ data: businesses }, { data: settings }, { data: notifications }] =
    await Promise.all([
      admin
        .from("businesses")
        .select("id, name, owner_name, slug, phone, owner_whatsapp_number, owner_whatsapp_link")
        .order("created_at", { ascending: false }),
      admin
        .from("business_settings")
        .select(
          "business_id, whatsapp_sender_type, whatsapp_connection_status, whatsapp_template_status, whatsapp_connected_phone"
        ),
      admin
        .from("booking_notifications")
        .select("id, business_id, notification_type, sender_type, status, error_message, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

  const settingsMap = new Map((settings ?? []).map((s) => [s.business_id, s]));
  const items = (businesses ?? []).map((b) => ({
    ...b,
    whatsapp: settingsMap.get(b.id) ?? null,
  }));

  const totals = {
    total: (notifications ?? []).length,
    sent: (notifications ?? []).filter((n) =>
      ["sent", "delivered", "read"].includes(n.status)
    ).length,
    failed: (notifications ?? []).filter((n) => n.status === "failed").length,
    blocked: (notifications ?? []).filter((n) => n.status === "blocked").length,
    pending: (notifications ?? []).filter((n) => n.status === "pending").length,
  };

  const recentErrors = (notifications ?? [])
    .filter((n) => n.status === "failed" || n.status === "blocked")
    .slice(0, 15);

  return (
    <AdminWhatsAppManager
      initialBusinesses={items}
      totals={totals}
      recentErrors={recentErrors}
      locale={locale}
      t={t}
    />
  );
}
