"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AdminHeader } from "@/components/admin/admin-header";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/types/database";

interface AdminWhatsAppBusinessItem {
  id: string;
  name: string;
  owner_name: string;
  slug: string;
  phone: string;
  owner_whatsapp_number: string;
  owner_whatsapp_link: string;
  whatsapp: {
    whatsapp_sender_type: "platform" | "business";
    whatsapp_connection_status: "not_connected" | "pending" | "connected" | "error";
    whatsapp_template_status: "pending" | "approved" | "rejected";
    whatsapp_connected_phone: string;
  } | null;
}

interface AdminNotificationError {
  id: string;
  business_id: string;
  notification_type: string;
  sender_type: string;
  status: string;
  error_message: string | null;
  created_at: string;
}

export function AdminWhatsAppManager({
  initialBusinesses,
  totals,
  recentErrors,
  locale,
  t,
  basePath = "/admin",
}: {
  initialBusinesses: AdminWhatsAppBusinessItem[];
  totals: { total: number; sent: number; failed: number; blocked: number; pending: number };
  recentErrors: AdminNotificationError[];
  locale: Locale;
  t: Dictionary;
  basePath?: string;
}) {
  const [businesses, setBusinesses] = React.useState(initialBusinesses);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [runningCron, setRunningCron] = React.useState(false);

  const handleSenderChange = async (
    businessId: string,
    senderType: "platform" | "business"
  ) => {
    const res = await fetch("/api/admin/whatsapp", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ businessId, whatsappSenderType: senderType }),
    });
    if (res.ok) {
      setBusinesses((prev) =>
        prev.map((b) =>
          b.id === businessId
            ? {
                ...b,
                whatsapp: {
                  ...(b.whatsapp ?? {
                    whatsapp_connection_status: "not_connected",
                    whatsapp_template_status: "pending",
                    whatsapp_connected_phone: "",
                  }),
                  whatsapp_sender_type: senderType,
                },
              }
            : b
        )
      );
    }
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleRunWorker = async () => {
    setRunningCron(true);
    try {
      await fetch("/api/cron/process-whatsapp", { method: "POST" });
    } finally {
      setRunningCron(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <AdminHeader locale={locale} t={t} basePath={basePath} />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-foreground">
              {locale === "ar"
                ? "إدارة واتساب وإشعارات العملاء"
                : "WhatsApp & Notification Management"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {locale === "ar"
                ? "متابعة أرقام ملاك المنشآت، طريقة الإرسال، وحالة الاتصال مع Meta Cloud API"
                : "Manage business owner WhatsApp contacts, sender methods, and delivery health"}
            </p>
          </div>
          <Button variant="outline" onClick={handleRunWorker} disabled={runningCron}>
            <RefreshCw className={`h-4 w-4 ${runningCron ? "animate-spin" : ""}`} />
            <span>
              {locale === "ar" ? "معالجة الإشعارات المستحقة" : "Process Due Queue"}
            </span>
          </Button>
        </div>

        <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">
                {locale === "ar" ? "الإجمالي" : "Total"}
              </div>
              <div className="text-2xl font-extrabold mt-1">{totals.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">
                {locale === "ar" ? "مرسلة / مقروءة" : "Sent / Delivered"}
              </div>
              <div className="text-2xl font-extrabold text-emerald-700 mt-1">
                {totals.sent}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">
                {locale === "ar" ? "مجدولة" : "Pending"}
              </div>
              <div className="text-2xl font-extrabold text-secondary mt-1">
                {totals.pending}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">
                {locale === "ar" ? "محجوبة" : "Blocked"}
              </div>
              <div className="text-2xl font-extrabold text-amber-600 mt-1">
                {totals.blocked}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">
                {locale === "ar" ? "فاشلة" : "Failed"}
              </div>
              <div className="text-2xl font-extrabold text-red-600 mt-1">
                {totals.failed}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold">
                    {locale === "ar" ? "المنشأة" : "Business"}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {locale === "ar" ? "واتساب المالك (للتواصل)" : "Owner WhatsApp"}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {locale === "ar" ? "طريقة الإرسال" : "Sender Method"}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {locale === "ar" ? "حالة الربط" : "Connection"}
                  </th>
                  <th className="px-4 py-3 text-end font-semibold">
                    {locale === "ar" ? "تواصل مباشر" : "Quick Chat"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {businesses.map((b) => {
                  const senderType = b.whatsapp?.whatsapp_sender_type ?? "platform";
                  const connStatus = b.whatsapp?.whatsapp_connection_status ?? "not_connected";
                  const waPhone = b.owner_whatsapp_number || b.phone;
                  const waLink =
                    b.owner_whatsapp_link ||
                    (waPhone ? `https://wa.me/${waPhone.replace(/\D/g, "")}` : "");

                  return (
                    <tr key={b.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-bold">{b.name}</div>
                        <div className="text-xs text-muted-foreground">{b.owner_name}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2" dir="ltr">
                          <span className="font-mono text-xs">{waPhone || "-"}</span>
                          {waPhone && (
                            <button
                              type="button"
                              onClick={() => handleCopy(b.id, waPhone)}
                              className="text-muted-foreground hover:text-primary cursor-pointer"
                            >
                              {copiedId === b.id ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Select
                          value={senderType}
                          onChange={(e) =>
                            handleSenderChange(
                              b.id,
                              e.target.value as "platform" | "business"
                            )
                          }
                          className="h-8 text-xs w-52"
                        >
                          <option value="platform">
                            {locale === "ar" ? "رقم منصة موعد" : "MAWID Platform"}
                          </option>
                          <option value="business">
                            {locale === "ar" ? "رقم المنشأة الخاص" : "Business Own Number"}
                          </option>
                        </Select>
                      </td>
                      <td className="px-4 py-3">
                        {senderType === "platform" ? (
                          <Badge variant="active">
                            {locale === "ar" ? "عبر المنصة" : "Platform"}
                          </Badge>
                        ) : connStatus === "connected" ? (
                          <Badge variant="active">
                            {locale === "ar" ? "متصل" : "Connected"}
                          </Badge>
                        ) : (
                          <Badge variant="suspended">
                            {locale === "ar" ? "غير متصل" : "Not Connected"}
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-end">
                        {waLink && (
                          <a href={waLink} target="_blank" rel="noreferrer">
                            <Button variant="outline" size="sm">
                              <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                              <span>{locale === "ar" ? "محادثة" : "Chat"}</span>
                              <ExternalLink className="h-3 w-3" />
                            </Button>
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {recentErrors.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2 text-red-700">
                <AlertTriangle className="h-4 w-4" />
                <span>
                  {locale === "ar" ? "أحدث أخطاء الإرسال" : "Recent Delivery Errors"}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {recentErrors.map((err) => (
                <div
                  key={err.id}
                  className="rounded-lg border border-red-200 bg-red-50/50 px-3 py-2 text-xs flex justify-between gap-3"
                >
                  <div>
                    <span className="font-bold uppercase">{err.notification_type}</span> ·{" "}
                    <span className="text-red-700">{err.error_message}</span>
                  </div>
                  <Badge variant="expired">{err.status}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
