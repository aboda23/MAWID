import { NextResponse } from "next/server";
import { requireActiveSubscriberApi } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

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
    .from("blocked_slots")
    .delete()
    .eq("id", id)
    .eq("business_id", auth.business.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
