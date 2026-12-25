import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

const updateServiceSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  description: z.string().max(500).optional(),
  price: z.coerce.number().min(0).max(100000).optional(),
  duration_minutes: z.coerce.number().int().min(5).max(480).optional(),
  image_url: z.string().url().nullable().optional(),
  is_active: z.boolean().optional(),
  employee_ids: z.array(z.string().uuid()).optional(),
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

  const parsed = updateServiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { employee_ids, ...fields } = parsed.data;
  const supabase = await createClient();

  const { data: updated, error } = await supabase
    .from("services")
    .update(fields)
    .eq("id", id)
    .eq("business_id", auth.business.id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: error?.message || "Service not found" },
      { status: 404 }
    );
  }

  if (employee_ids !== undefined) {
    await supabase
      .from("employee_services")
      .delete()
      .eq("service_id", id)
      .eq("business_id", auth.business.id);

    if (employee_ids.length > 0) {
      const { data: validEmployees } = await supabase
        .from("employees")
        .select("id")
        .eq("business_id", auth.business.id)
        .in("id", employee_ids);

      const rows = (validEmployees ?? []).map((e) => ({
        business_id: auth.business.id,
        employee_id: e.id,
        service_id: id,
      }));
      if (rows.length > 0) {
        await supabase.from("employee_services").insert(rows);
      }
    }
  }

  const { data: links } = await supabase
    .from("employee_services")
    .select("employee_id")
    .eq("service_id", id)
    .eq("business_id", auth.business.id);

  return NextResponse.json({
    service: {
      ...updated,
      employee_ids: (links ?? []).map((l) => l.employee_id),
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
    .from("services")
    .delete()
    .eq("id", id)
    .eq("business_id", auth.business.id);

  if (error) {
    return NextResponse.json(
      {
        error:
          "Cannot delete service with existing bookings; you can deactivate it instead.",
      },
      { status: 409 }
    );
  }

  return NextResponse.json({ deleted: true });
}
