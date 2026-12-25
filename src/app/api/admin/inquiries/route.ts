import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminApi } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";

const patchInquirySchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "contacted", "approved", "rejected"]),
  adminNotes: z.string().max(500).optional(),
});

export async function GET(request: Request) {
  const auth = await requireSuperAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");

  const admin = createAdminClient();
  let query = admin
    .from("subscription_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (status && status !== "all") {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ inquiries: data ?? [] });
}

export async function PATCH(request: Request) {
  const auth = await requireSuperAdminApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = patchInquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const admin = createAdminClient();
  const patch: Record<string, unknown> = { status: parsed.data.status };
  if (parsed.data.adminNotes !== undefined) {
    patch.admin_notes = parsed.data.adminNotes.trim();
  }

  const { data: updated, error } = await admin
    .from("subscription_requests")
    .update(patch)
    .eq("id", parsed.data.id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: error?.message || "Inquiry not found" },
      { status: 404 }
    );
  }

  // Log admin review action; NOTE: approving an inquiry does NOT auto-activate a subscription.
  await admin.from("admin_logs").insert({
    admin_id: auth.ctx.user.id,
    action: "update_subscription_inquiry",
    entity_type: "subscription_request",
    entity_id: parsed.data.id,
    details: { status: parsed.data.status },
  });

  return NextResponse.json({ inquiry: updated });
}
