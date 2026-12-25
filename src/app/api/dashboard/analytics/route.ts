import { NextResponse } from "next/server";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import {
  computeBusinessAnalytics,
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
  const year = Number(searchParams.get("year")) || new Date().getUTCFullYear();
  const serviceId = searchParams.get("serviceId");
  const employeeId = searchParams.get("employeeId");
  const status = searchParams.get("status");

  const { from, to } = resolveDateRange(preset, customFrom, customTo);
  const supabase = await createClient();

  let rangeQuery = supabase
    .from("bookings")
    .select("*")
    .eq("business_id", auth.business.id)
    .gte("appointment_date", from)
    .lte("appointment_date", to);

  if (serviceId && serviceId !== "all") rangeQuery = rangeQuery.eq("service_id", serviceId);
  if (employeeId && employeeId !== "all") rangeQuery = rangeQuery.eq("employee_id", employeeId);
  if (status && status !== "all") rangeQuery = rangeQuery.eq("status", status);

  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  let yearQuery = supabase
    .from("bookings")
    .select("*")
    .eq("business_id", auth.business.id)
    .gte("appointment_date", yearStart)
    .lte("appointment_date", yearEnd);

  if (serviceId && serviceId !== "all") yearQuery = yearQuery.eq("service_id", serviceId);
  if (employeeId && employeeId !== "all") yearQuery = yearQuery.eq("employee_id", employeeId);
  if (status && status !== "all") yearQuery = yearQuery.eq("status", status);

  const [
    { data: bookings, error },
    { data: yearBookings },
    { data: services },
    { data: employees },
    { data: settings },
  ] = await Promise.all([
    rangeQuery,
    yearQuery,
    supabase
      .from("services")
      .select("id, name")
      .eq("business_id", auth.business.id),
    supabase
      .from("employees")
      .select("id, name")
      .eq("business_id", auth.business.id),
    supabase
      .from("business_settings")
      .select("currency, timezone")
      .eq("business_id", auth.business.id)
      .single(),
  ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const analytics = computeBusinessAnalytics({
    bookings: (bookings ?? []) as Booking[],
    yearBookings: (yearBookings ?? []) as Booking[],
    services: (services ?? []) as Service[],
    employees: (employees ?? []) as Employee[],
    year,
  });

  return NextResponse.json({
    range: { preset, from, to },
    year,
    currency: settings?.currency ?? "SAR",
    timezone: settings?.timezone ?? "Asia/Riyadh",
    ...analytics,
  });
}
