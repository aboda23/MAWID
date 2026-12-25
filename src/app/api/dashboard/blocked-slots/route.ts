import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

const blockedSlotSchema = z.object({
  employee_id: z.string().uuid().nullable().optional().default(null),
  blocked_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  is_full_day: z.boolean().default(false),
  start_time: z.string().nullable().optional(),
  end_time: z.string().nullable().optional(),
  reason: z.string().max(250).optional().default(""),
});

export async function GET() {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("blocked_slots")
    .select("*")
    .eq("business_id", auth.business.id)
    .order("blocked_date", { ascending: true })
    .order("start_time", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ blocked_slots: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = blockedSlotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  if (!input.is_full_day && (!input.start_time || !input.end_time)) {
    return NextResponse.json(
      { error: "Start time and end time are required for partial blocks" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  if (input.employee_id) {
    const { data: emp } = await supabase
      .from("employees")
      .select("id")
      .eq("id", input.employee_id)
      .eq("business_id", auth.business.id)
      .maybeSingle();

    if (!emp) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }
  }

  const { data: created, error } = await supabase
    .from("blocked_slots")
    .insert({
      business_id: auth.business.id,
      employee_id: input.employee_id,
      blocked_date: input.blocked_date,
      is_full_day: input.is_full_day,
      start_time: input.is_full_day ? null : input.start_time,
      end_time: input.is_full_day ? null : input.end_time,
      reason: input.reason.trim(),
    })
    .select("*")
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message || "Failed to block slot" },
      { status: 500 }
    );
  }

  return NextResponse.json({ blocked_slot: created }, { status: 201 });
}
