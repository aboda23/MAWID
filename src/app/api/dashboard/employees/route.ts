import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

const employeeSchema = z.object({
  name: z.string().min(2).max(120),
  job_title: z.string().max(120).optional().default(""),
  specialty: z.string().max(120).optional().default(""),
  phone: z.string().max(30).nullable().optional(),
  email: z.string().email().or(z.literal("")).nullable().optional(),
  avatar_url: z.string().url().nullable().optional(),
  is_active: z.boolean().optional().default(true),
  service_ids: z.array(z.string().uuid()).optional().default([]),
});

export async function GET() {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = await createClient();
  const [{ data: employees, error }, { data: links }] = await Promise.all([
    supabase
      .from("employees")
      .select("*")
      .eq("business_id", auth.business.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("employee_services")
      .select("employee_id, service_id")
      .eq("business_id", auth.business.id),
  ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const svcMap = new Map<string, string[]>();
  for (const l of links ?? []) {
    const arr = svcMap.get(l.employee_id) ?? [];
    arr.push(l.service_id);
    svcMap.set(l.employee_id, arr);
  }

  const result = (employees ?? []).map((e) => ({
    ...e,
    service_ids: svcMap.get(e.id) ?? [],
  }));

  return NextResponse.json({ employees: result });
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

  const parsed = employeeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const supabase = await createClient();

  const { data: created, error } = await supabase
    .from("employees")
    .insert({
      business_id: auth.business.id,
      name: input.name.trim(),
      job_title: input.job_title.trim(),
      specialty: input.specialty.trim(),
      phone: input.phone?.trim() || null,
      email: input.email?.trim() || null,
      avatar_url: input.avatar_url ?? null,
      is_active: input.is_active,
    })
    .select("*")
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message || "Failed to create employee" },
      { status: 500 }
    );
  }

  if (input.service_ids.length > 0) {
    const { data: validServices } = await supabase
      .from("services")
      .select("id")
      .eq("business_id", auth.business.id)
      .in("id", input.service_ids);

    const rows = (validServices ?? []).map((s) => ({
      business_id: auth.business.id,
      employee_id: created.id,
      service_id: s.id,
    }));
    if (rows.length > 0) {
      await supabase.from("employee_services").insert(rows);
    }
  }

  return NextResponse.json(
    { employee: { ...created, service_ids: input.service_ids } },
    { status: 201 }
  );
}
