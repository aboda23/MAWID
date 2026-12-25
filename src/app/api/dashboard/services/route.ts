import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

const serviceSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(500).optional().default(""),
  price: z.coerce.number().min(0).max(100000),
  duration_minutes: z.coerce.number().int().min(5).max(480),
  image_url: z.string().url().nullable().optional(),
  is_active: z.boolean().optional().default(true),
  employee_ids: z.array(z.string().uuid()).optional().default([]),
});

export async function GET() {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = await createClient();
  const [{ data: services, error }, { data: links }] = await Promise.all([
    supabase
      .from("services")
      .select("*")
      .eq("business_id", auth.business.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase
      .from("employee_services")
      .select("service_id, employee_id")
      .eq("business_id", auth.business.id),
  ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const empMap = new Map<string, string[]>();
  for (const l of links ?? []) {
    const arr = empMap.get(l.service_id) ?? [];
    arr.push(l.employee_id);
    empMap.set(l.service_id, arr);
  }

  const result = (services ?? []).map((s) => ({
    ...s,
    employee_ids: empMap.get(s.id) ?? [],
  }));

  return NextResponse.json({ services: result });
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

  const parsed = serviceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const supabase = await createClient();

  const { data: created, error } = await supabase
    .from("services")
    .insert({
      business_id: auth.business.id,
      name: input.name.trim(),
      description: input.description.trim(),
      price: input.price,
      duration_minutes: input.duration_minutes,
      image_url: input.image_url ?? null,
      is_active: input.is_active,
    })
    .select("*")
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message || "Failed to create service" },
      { status: 500 }
    );
  }

  if (input.employee_ids.length > 0) {
    // Verify all employees belong to this business
    const { data: validEmployees } = await supabase
      .from("employees")
      .select("id")
      .eq("business_id", auth.business.id)
      .in("id", input.employee_ids);

    const rows = (validEmployees ?? []).map((e) => ({
      business_id: auth.business.id,
      employee_id: e.id,
      service_id: created.id,
    }));

    if (rows.length > 0) {
      await supabase.from("employee_services").insert(rows);
    }
  }

  return NextResponse.json(
    { service: { ...created, employee_ids: input.employee_ids } },
    { status: 201 }
  );
}
