import { NextResponse } from "next/server";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { aggregateCustomersFromBookings } from "@/lib/booking/management";
import type { Booking } from "@/types/database";

export async function GET(request: Request) {
  const auth = await requireActiveSubscriberApi();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();

  const supabase = await createClient();
  const { data: bookings, error } = await supabase
    .from("bookings")
    .select("*")
    .eq("business_id", auth.business.id)
    .order("appointment_date", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let customers = aggregateCustomersFromBookings((bookings ?? []) as Booking[]);

  if (q) {
    customers = customers.filter(
      (c) =>
        c.customer_name.toLowerCase().includes(q) ||
        c.customer_phone.toLowerCase().includes(q)
    );
  }

  return NextResponse.json({ customers });
}
