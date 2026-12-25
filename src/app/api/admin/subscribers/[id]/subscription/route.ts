import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminApi } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { calculateRenewalResult } from "@/lib/subscription/lifecycle";

const subscriptionActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("renew"),
    daysToAdd: z.coerce.number().int().min(1).max(3650),
    notes: z.string().max(300).optional().default(""),
    idempotencyKey: z.string().max(120).optional(),
  }),
  z.object({
    action: z.literal("suspend"),
    notes: z.string().max(300).optional().default("Suspended by administrator"),
  }),
  z.object({
    action: z.literal("reactivate"),
    notes: z.string().max(300).optional().default("Reactivated by administrator"),
  }),
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const admin = createAdminClient();

  const { data: history, error } = await admin
    .from("subscription_history")
    .select("*")
    .eq("business_id", id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const adminIds = Array.from(
    new Set((history ?? []).map((h) => h.performed_by).filter(Boolean) as string[])
  );

  let adminMap: Record<string, { full_name: string; email: string }> = {};
  if (adminIds.length > 0) {
    const { data: admins } = await admin
      .from("profiles")
      .select("id, full_name, email")
      .in("id", adminIds);
    adminMap = Object.fromEntries(
      (admins ?? []).map((a) => [a.id, { full_name: a.full_name, email: a.email }])
    );
  }

  const enriched = (history ?? []).map((h) => ({
    ...h,
    performed_by_profile: h.performed_by ? adminMap[h.performed_by] ?? null : null,
  }));

  return NextResponse.json({ history: enriched });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id: businessId } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = subscriptionActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: sub, error: subFetchErr } = await admin
    .from("subscriptions")
    .select("*")
    .eq("business_id", businessId)
    .single();

  if (subFetchErr || !sub) {
    return NextResponse.json({ error: "Subscription not found" }, { status: 404 });
  }

  const payload = parsed.data;
  const now = new Date();

  if (payload.action === "renew") {
    // Prevent duplicate renewal operations if idempotencyKey was provided
    if (payload.idempotencyKey) {
      const { data: existing } = await admin
        .from("subscription_history")
        .select("id")
        .eq("idempotency_key", payload.idempotencyKey)
        .maybeSingle();

      if (existing) {
        return NextResponse.json({ subscription: sub, deduplicated: true });
      }
    }

    const renewal = calculateRenewalResult(sub, payload.daysToAdd, now);

    const { data: updatedSub, error: updateErr } = await admin
      .from("subscriptions")
      .update({
        status: renewal.newStatus,
        duration_days: renewal.newDurationDays,
        expires_at: renewal.newExpiresAt.toISOString(),
        last_renewed_at: now.toISOString(),
      })
      .eq("id", sub.id)
      .select("*")
      .single();

    if (updateErr || !updatedSub) {
      return NextResponse.json(
        { error: updateErr?.message || "Update failed" },
        { status: 500 }
      );
    }

    if (renewal.newStatus === "active") {
      await admin.from("businesses").update({ is_active: true }).eq("id", businessId);
    }

    await Promise.all([
      admin.from("subscription_history").insert({
        business_id: businessId,
        subscription_id: sub.id,
        action: "renewed",
        days_added: payload.daysToAdd,
        previous_expires_at: sub.expires_at,
        new_expires_at: renewal.newExpiresAt.toISOString(),
        previous_status: renewal.previousStatus,
        new_status: renewal.newStatus,
        notes: payload.notes || `Renewed for ${payload.daysToAdd} days`,
        performed_by: auth.ctx.user.id,
        idempotency_key: payload.idempotencyKey ?? null,
      }),
      admin.from("admin_logs").insert({
        admin_id: auth.ctx.user.id,
        business_id: businessId,
        action: "renew_subscription",
        entity_type: "subscription",
        entity_id: sub.id,
        details: {
          days_added: payload.daysToAdd,
          new_expires_at: renewal.newExpiresAt.toISOString(),
          resulting_status: renewal.newStatus,
        },
      }),
    ]);

    return NextResponse.json({ subscription: updatedSub });
  }

  if (payload.action === "suspend") {
    const { data: updatedSub, error: updateErr } = await admin
      .from("subscriptions")
      .update({
        status: "suspended",
        suspended_at: now.toISOString(),
        suspended_reason: payload.notes,
      })
      .eq("id", sub.id)
      .select("*")
      .single();

    if (updateErr || !updatedSub) {
      return NextResponse.json(
        { error: updateErr?.message || "Update failed" },
        { status: 500 }
      );
    }

    await Promise.all([
      admin.from("subscription_history").insert({
        business_id: businessId,
        subscription_id: sub.id,
        action: "suspended",
        days_added: 0,
        previous_expires_at: sub.expires_at,
        new_expires_at: sub.expires_at,
        previous_status: sub.status,
        new_status: "suspended",
        notes: payload.notes,
        performed_by: auth.ctx.user.id,
      }),
      admin.from("admin_logs").insert({
        admin_id: auth.ctx.user.id,
        business_id: businessId,
        action: "suspend_subscriber",
        entity_type: "subscription",
        entity_id: sub.id,
        details: { reason: payload.notes },
      }),
    ]);

    return NextResponse.json({ subscription: updatedSub });
  }

  // reactivate
  const isStillValid = new Date(sub.expires_at).getTime() > now.getTime();
  if (!isStillValid) {
    return NextResponse.json(
      {
        error:
          "Subscription is expired. Please renew with additional days to reactivate.",
      },
      { status: 400 }
    );
  }

  const { data: updatedSub, error: updateErr } = await admin
    .from("subscriptions")
    .update({
      status: "active",
      suspended_at: null,
      suspended_reason: null,
    })
    .eq("id", sub.id)
    .select("*")
    .single();

  if (updateErr || !updatedSub) {
    return NextResponse.json(
      { error: updateErr?.message || "Update failed" },
      { status: 500 }
    );
  }

  await admin.from("businesses").update({ is_active: true }).eq("id", businessId);

  await Promise.all([
    admin.from("subscription_history").insert({
      business_id: businessId,
      subscription_id: sub.id,
      action: "reactivated",
      days_added: 0,
      previous_expires_at: sub.expires_at,
      new_expires_at: sub.expires_at,
      previous_status: sub.status,
      new_status: "active",
      notes: payload.notes,
      performed_by: auth.ctx.user.id,
    }),
    admin.from("admin_logs").insert({
      admin_id: auth.ctx.user.id,
      business_id: businessId,
      action: "reactivate_subscriber",
      entity_type: "subscription",
      entity_id: sub.id,
      details: { notes: payload.notes },
    }),
  ]);

  return NextResponse.json({ subscription: updatedSub });
}
