import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { evaluateSubscriptionAccess } from "@/lib/subscription/lifecycle";
import type { Business, Subscription, SubscriptionStatus } from "@/types/database";

export async function syncOverdueExpirationIfNeeded(
  businessId: string,
  subscription: Subscription
): Promise<Subscription> {
  const access = evaluateSubscriptionAccess(subscription, true);
  if (!access.needsExpirationSync) {
    return subscription;
  }

  const admin = createAdminClient();
  const { data: updated } = await admin
    .from("subscriptions")
    .update({ status: "expired" })
    .eq("id", subscription.id)
    .eq("status", "active")
    .select("*")
    .single<Subscription>();

  if (updated) {
    await admin.from("subscription_history").insert({
      business_id: businessId,
      subscription_id: subscription.id,
      action: "expired",
      days_added: 0,
      previous_expires_at: subscription.expires_at,
      new_expires_at: subscription.expires_at,
      previous_status: "active",
      new_status: "expired",
      notes: "Automatically expired upon reaching expiration timestamp.",
    });
    return updated;
  }

  return subscription;
}

export async function validatePublicBusinessAccess(slug: string): Promise<{
  allowed: boolean;
  reason?: SubscriptionStatus | "not_found";
  business?: Business;
  subscription?: Subscription;
}> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return { allowed: false, reason: "not_found" };
  }

  const admin = createAdminClient();
  const { data: business } = await admin
    .from("businesses")
    .select("*")
    .eq("slug", slug)
    .single<Business>();

  if (!business) {
    return { allowed: false, reason: "not_found" };
  }

  const { data: subscription } = await admin
    .from("subscriptions")
    .select("*")
    .eq("business_id", business.id)
    .single<Subscription>();

  if (!subscription) {
    return { allowed: false, reason: "expired", business };
  }

  const syncedSub = await syncOverdueExpirationIfNeeded(business.id, subscription);
  const access = evaluateSubscriptionAccess(syncedSub, business.is_active);

  if (!access.allowed) {
    return {
      allowed: false,
      reason: access.effectiveStatus,
      business,
      subscription: syncedSub,
    };
  }

  return {
    allowed: true,
    business,
    subscription: syncedSub,
  };
}
