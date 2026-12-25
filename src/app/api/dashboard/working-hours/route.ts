import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

const dayScheduleSchema = z.object({
  day_of_week: z.number().int().min(0).max(6),
  is_closed: z.boolean(),
  start_time: z.string().nullable().optional(),
  end_time: z.string().nullable().optional(),
  break_start: z.string().nullable().optional(),
  break_end: z.string().nullable().optional(),
});

const putScheduleSchema = z.object({
  employee_id: z.string().uuid().nullable().optional().default(null),
  days: z.array(dayScheduleSchema).length(7),
});

export async function GET(request: Request) {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get("employee_id");

  const supabase = await createClient();
  let query = supabase
    .from("working_hours")
    .select("*")
    .eq("business_id", auth.business.id)
    .order("day_of_week", { ascending: true });

  if (employeeId) {
    query = query.eq("employee_id", employeeId);
  } else {
    query = query.is("employee_id", null);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ working_hours: data ?? [] });
}

export async function PUT(request: Request) {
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

  const parsed = putScheduleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { employee_id, days } = parsed.data;
  const supabase = await createClient();

  if (employee_id) {
    const { data: emp } = await supabase
      .from("employees")
      .select("id")
      .eq("id", employee_id)
      .eq("business_id", auth.business.id)
      .maybeSingle();

    if (!emp) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }
  }

  // Replace existing schedule for this business/employee scope
  let delQuery = supabase
    .from("working_hours")
    .delete()
    .eq("business_id", auth.business.id);
  delQuery = employee_id
    ? delQuery.eq("employee_id", employee_id)
    : delQuery.is("employee_id", null);
  await delQuery;

  const rows = days.map((d) => ({
    business_id: auth.business.id,
    employee_id: employee_id ?? null,
    day_of_week: d.day_of_week,
    is_closed: d.is_closed,
    start_time: d.is_closed ? null : d.start_time || "09:00",
    end_time: d.is_closed ? null : d.end_time || "17:00",
    break_start: d.is_closed ? null : d.break_start || null,
    break_end: d.is_closed ? null : d.break_end || null,
  }));

  const { data: inserted, error } = await supabase
    .from("working_hours")
    .insert(rows)
    .select("*")
    .order("day_of_week", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ working_hours: inserted ?? [] });
}
