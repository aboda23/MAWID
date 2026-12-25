// Supabase Edge Function: process-whatsapp-notifications
// Scheduled hourly via Supabase Cron (pg_cron + pg_net) to dispatch due notifications.
// Calls the secured Next.js cron endpoint or directly invokes Meta Cloud API using server secrets.

// @ts-expect-error Deno remote import is resolved by Supabase Edge Runtime
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

declare const Deno: {
  env: { get(key: string): string | undefined };
};

serve(async (req: Request) => {
  const cronSecret = Deno.env.get("CRON_SECRET");
  const authHeader = req.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const appUrl = Deno.env.get("MAWID_APP_URL");
  if (!appUrl) {
    return new Response(
      JSON.stringify({ error: "Missing MAWID_APP_URL secret" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const response = await fetch(`${appUrl}/api/cron/process-whatsapp`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cronSecret}`,
      "Content-Type": "application/json",
    },
  });

  const body = await response.text();
  return new Response(body, {
    status: response.status,
    headers: { "Content-Type": "application/json" },
  });
});
