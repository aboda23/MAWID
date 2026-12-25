import { NextResponse } from "next/server";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const employeeId = searchParams.get("employee_id");
  const serviceId = searchParams.get("service_id");
  const dateFrom = searchParams.get("date_from");
  const dateTo = searchParams.get("date_to");

  const supabase = await createClient();
  let query = supabase
    .from("bookings")
    .select("*")
    .eq("business_id", auth.business.id)
    .order("appointment_date", { ascending: true })
    .order("start_time", { ascending: true });

  if (status && status !== "all") {
    query = query.eq("status", status);
  }
  if (employeeId && employeeId !== "all") {
    query = query.eq("employee_id", employeeId);
  }
  if (serviceId && serviceId !== "all") {
    query = query.eq("service_id", serviceId);
  }
  if (dateFrom) {
    query = query.gte("appointment_date", dateFrom);
  }
  if (dateTo) {
    query = query.lte("appointment_date", dateTo);
  }

  const { data: bookings, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ bookings: bookings ?? [] });
}
