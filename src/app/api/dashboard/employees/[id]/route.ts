import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

const dayShiftSchema = z.object({
  day_of_week: z.number().int().min(0).max(6),
  is_closed: z.boolean(),
  start_time: z.string().nullable().optional(),
  end_time: z.string().nullable().optional(),
  break_start: z.string().nullable().optional(),
  break_end: z.string().nullable().optional(),
});

const updateEmployeeSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  job_title: z.string().max(120).optional(),
  specialty: z.string().max(120).optional(),
  phone: z.string().max(30).nullable().optional(),
  email: z.string().email().or(z.literal("")).nullable().optional(),
  avatar_url: z.string().url().nullable().optional(),
  is_active: z.boolean().optional(),
  service_ids: z.array(z.string().uuid()).optional(),
  working_hours: z.array(dayShiftSchema).length(7).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = updateEmployeeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { service_ids, working_hours, ...fields } = parsed.data;
  const supabase = await createClient();

  const { data: updated, error } = await supabase
    .from("employees")
    .update({
      ...fields,
      email: fields.email === "" ? null : fields.email,
    })
    .eq("id", id)
    .eq("business_id", auth.business.id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: error?.message || "Employee not found" },
      { status: 404 }
    );
  }

  if (service_ids !== undefined) {
    await supabase
      .from("employee_services")
      .delete()
      .eq("employee_id", id)
      .eq("business_id", auth.business.id);

    if (service_ids.length > 0) {
      const { data: validServices } = await supabase
        .from("services")
        .select("id")
        .eq("business_id", auth.business.id)
        .in("id", service_ids);

      const rows = (validServices ?? []).map((s) => ({
        business_id: auth.business.id,
        employee_id: id,
        service_id: s.id,
      }));
      if (rows.length > 0) {
        await supabase.from("employee_services").insert(rows);
      }
    }
  }

  if (working_hours !== undefined) {
    await supabase
      .from("working_hours")
      .delete()
      .eq("business_id", auth.business.id)
      .eq("employee_id", id);

    if (working_hours && working_hours.length === 7) {
      const whRows = working_hours.map((d) => ({
        business_id: auth.business.id,
        employee_id: id,
        day_of_week: d.day_of_week,
        is_closed: d.is_closed,
        start_time: d.is_closed ? null : d.start_time || "09:00",
        end_time: d.is_closed ? null : d.end_time || "17:00",
        break_start: d.is_closed ? null : d.break_start || null,
        break_end: d.is_closed ? null : d.break_end || null,
      }));
      await supabase.from("working_hours").insert(whRows);
    }
  }

  const [{ data: links }, { data: empHours }] = await Promise.all([
    supabase
      .from("employee_services")
      .select("service_id")
      .eq("employee_id", id)
      .eq("business_id", auth.business.id),
    supabase
      .from("working_hours")
      .select("*")
      .eq("employee_id", id)
      .eq("business_id", auth.business.id)
      .order("day_of_week", { ascending: true }),
  ]);

  return NextResponse.json({
    employee: {
      ...updated,
      service_ids: (links ?? []).map((l) => l.service_id),
      working_hours: empHours ?? [],
    },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const supabase = await createClient();

  const { error } = await supabase
    .from("employees")
    .delete()
    .eq("id", id)
    .eq("business_id", auth.business.id);

  if (error) {
    return NextResponse.json(
      {
        error:
          "Cannot delete employee with existing bookings; you can deactivate them instead.",
      },
      { status: 409 }
    );
  }

  return NextResponse.json({ deleted: true });
}
