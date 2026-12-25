import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

const updateEmployeeSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  job_title: z.string().max(120).optional(),
  specialty: z.string().max(120).optional(),
  phone: z.string().max(30).nullable().optional(),
  email: z.string().email().or(z.literal("")).nullable().optional(),
  avatar_url: z.string().url().nullable().optional(),
  is_active: z.boolean().optional(),
  service_ids: z.array(z.string().uuid()).optional(),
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

  const { service_ids, ...fields } = parsed.data;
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

  const { data: links } = await supabase
    .from("employee_services")
    .select("service_id")
    .eq("employee_id", id)
    .eq("business_id", auth.business.id);

  return NextResponse.json({
    employee: {
      ...updated,
      service_ids: (links ?? []).map((l) => l.service_id),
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
