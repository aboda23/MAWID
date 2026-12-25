import { NextResponse } from "next/server";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import {
  buildBookingsCsv,
  resolveDateRange,
  type DateRangePreset,
} from "@/lib/analytics/calculations";
import type { Booking, Employee, Service } from "@/types/database";

export async function GET(request: Request) {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const preset = (searchParams.get("range") || "last30") as DateRangePreset;
  const customFrom = searchParams.get("from");
  const customTo = searchParams.get("to");
  const serviceId = searchParams.get("serviceId");
  const employeeId = searchParams.get("employeeId");
  const status = searchParams.get("status");

  const { from, to } = resolveDateRange(preset, customFrom, customTo);
  const supabase = await createClient();

  let query = supabase
    .from("bookings")
    .select("*")
    .eq("business_id", auth.business.id)
    .gte("appointment_date", from)
    .lte("appointment_date", to)
    .order("appointment_date", { ascending: true })
    .order("start_time", { ascending: true });

  if (serviceId && serviceId !== "all") query = query.eq("service_id", serviceId);
  if (employeeId && employeeId !== "all") query = query.eq("employee_id", employeeId);
  if (status && status !== "all") query = query.eq("status", status);

  const [{ data: bookings, error }, { data: services }, { data: employees }] =
    await Promise.all([
      query,
      supabase.from("services").select("id, name").eq("business_id", auth.business.id),
      supabase.from("employees").select("id, name").eq("business_id", auth.business.id),
    ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const csv = buildBookingsCsv(
    (bookings ?? []) as Booking[],
    (services ?? []) as Service[],
    (employees ?? []) as Employee[]
  );

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mawid-report-${from}-to-${to}.csv"`,
    },
  });
}
