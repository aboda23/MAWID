import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { processDueWhatsAppNotifications } from "@/lib/whatsapp/notifications";

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  const isCronAuthorized =
    Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`;

  if (!isCronAuthorized) {
    const ctx = await getAuthenticatedContext();
    if (!ctx || ctx.profile.role !== "super_admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const summary = await processDueWhatsAppNotifications(50);
  return NextResponse.json({ ok: true, ...summary });
}
