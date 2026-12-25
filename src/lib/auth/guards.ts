import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { evaluateSubscriptionAccess } from "@/lib/subscription/lifecycle";
import { syncOverdueExpirationIfNeeded } from "@/lib/subscription/server";
import type { Business, Profile, Subscription } from "@/types/database";

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export async function getAuthenticatedContext() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<Profile>();

  if (!profile) {
    return null;
  }

  return { user, profile };
}

export async function requireSuperAdminPage() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    redirect("/login");
  }
  if (ctx.profile.role !== "super_admin") {
    redirect("/dashboard");
  }
  return ctx;
}

export async function requireSuperAdminApi() {
  if (!isSupabaseConfigured()) {
    return {
      error: "Supabase is not configured (.env.local missing)",
      status: 503 as const,
    };
  }
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return { error: "Unauthorized", status: 401 as const };
  }
  if (ctx.profile.role !== "super_admin") {
    return { error: "Forbidden: Super Admin access required", status: 403 as const };
  }
  return { ctx };
}

export async function requireActiveSubscriberPage(): Promise<{
  profile: Profile;
  business: Business;
  subscription: Subscription;
  remainingDays: number;
}> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    redirect("/login");
  }
  if (ctx.profile.role === "super_admin") {
    redirect("/admin");
  }
  if (!ctx.profile.business_id) {
    redirect("/login?error=no_business");
  }

  const admin = createAdminClient();
  const [{ data: business }, { data: subscription }] = await Promise.all([
    admin
      .from("businesses")
      .select("*")
      .eq("id", ctx.profile.business_id)
      .single<Business>(),
    admin
      .from("subscriptions")
      .select("*")
      .eq("business_id", ctx.profile.business_id)
      .single<Subscription>(),
  ]);

  if (!business || !business.is_active) {
    redirect("/subscription-expired?reason=suspended");
  }

  if (!subscription) {
    redirect("/subscription-expired?reason=expired");
  }

  const syncedSub = await syncOverdueExpirationIfNeeded(business.id, subscription);
  const access = evaluateSubscriptionAccess(syncedSub, business.is_active);

  if (!access.allowed) {
    redirect(`/subscription-expired?reason=${access.effectiveStatus}`);
  }

  return {
    profile: ctx.profile,
    business,
    subscription: syncedSub,
    remainingDays: access.remainingDays,
  };
}

export async function requireActiveSubscriberApi() {
  if (!isSupabaseConfigured()) {
    return {
      error: "Supabase is not configured (.env.local missing)",
      status: 503 as const,
    };
  }
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return { error: "Unauthorized", status: 401 as const };
  }
  if (ctx.profile.role === "super_admin") {
    return { error: "Super Admin cannot use subscriber endpoint", status: 403 as const };
  }
  if (!ctx.profile.business_id) {
    return { error: "No business associated with account", status: 403 as const };
  }

  const admin = createAdminClient();
  const [{ data: business }, { data: subscription }] = await Promise.all([
    admin
      .from("businesses")
      .select("*")
      .eq("id", ctx.profile.business_id)
      .single<Business>(),
    admin
      .from("subscriptions")
      .select("*")
      .eq("business_id", ctx.profile.business_id)
      .single<Subscription>(),
  ]);

  if (!business || !subscription) {
    return { error: "Subscription not found or inactive", status: 403 as const };
  }

  const syncedSub = await syncOverdueExpirationIfNeeded(business.id, subscription);
  const access = evaluateSubscriptionAccess(syncedSub, business.is_active);

  if (!access.allowed) {
    return {
      error: `Subscription is ${access.effectiveStatus}`,
      status: 403 as const,
      reason: access.effectiveStatus,
    };
  }

  return {
    ctx,
    business,
    subscription: syncedSub,
    remainingDays: access.remainingDays,
  };
}
