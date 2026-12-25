import { requireSuperAdminPage } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerI18n } from "@/lib/i18n/server";
import { SuperAdminDashboard } from "@/components/admin/super-admin-dashboard";
import type { SubscriberWithSubscription } from "@/types/database";

export default async function AdminPage() {
  await requireSuperAdminPage();
  const { locale, t } = await getServerI18n();

  const admin = createAdminClient();
  const { data: businesses } = await admin
    .from("businesses")
    .select("*, subscriptions(*)")
    .order("created_at", { ascending: false });

  const initialSubscribers: SubscriberWithSubscription[] = (businesses ?? []).map(
    (b) => {
      const sub = Array.isArray(b.subscriptions)
        ? b.subscriptions[0] ?? null
        : b.subscriptions ?? null;
      const { subscriptions: _ignored, ...rest } = b;
      void _ignored;
      return { ...rest, subscription: sub };
    }
  );

  return (
    <SuperAdminDashboard
      initialSubscribers={initialSubscribers}
      locale={locale}
      t={t}
    />
  );
}
