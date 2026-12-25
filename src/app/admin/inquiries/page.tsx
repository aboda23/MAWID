import { requireSuperAdminPage } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerI18n } from "@/lib/i18n/server";
import { AdminInquiriesManager } from "@/components/admin/admin-inquiries-manager";

export default async function AdminInquiriesPage() {
  await requireSuperAdminPage();
  const { locale, t } = await getServerI18n();
  const admin = createAdminClient();

  const { data: inquiries } = await admin
    .from("subscription_requests")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <AdminInquiriesManager
      initialInquiries={inquiries ?? []}
      locale={locale}
      t={t}
    />
  );
}
