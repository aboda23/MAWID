"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Save,
  Send,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDateLocalized } from "@/lib/utils";
import type { Locale } from "@/types/database";

interface NotificationRow {
  id: string;
  notification_type: string;
  sender_type: string;
  recipient_phone: string;
  status: string;
  scheduled_for: string;
  sent_at: string | null;
  error_message: string | null;
}

export function SubscriberWhatsAppManager({
  ownerWhatsAppNumber,
  ownerWhatsAppLink,
  initialSettings,
  initialHistory,
  locale,
}: {
  ownerWhatsAppNumber: string;
  ownerWhatsAppLink: string;
  initialSettings: {
    whatsapp_sender_type: "platform" | "business";
    whatsapp_connection_status: string;
    whatsapp_template_status: string;
    whatsapp_connected_phone: string;
    whatsapp_send_confirmations: boolean;
    whatsapp_send_reminders: boolean;
    whatsapp_send_thank_you: boolean;
    whatsapp_review_url: string;
  } | null;
  initialHistory: NotificationRow[];
  locale: Locale;
}) {
  const [sendConfirmations, setSendConfirmations] = React.useState(
    initialSettings?.whatsapp_send_confirmations ?? true
  );
  const [sendReminders, setSendReminders] = React.useState(
    initialSettings?.whatsapp_send_reminders ?? true
  );
  const [sendThankYou, setSendThankYou] = React.useState(
    initialSettings?.whatsapp_send_thank_you ?? false
  );
  const [reviewUrl, setReviewUrl] = React.useState(
    initialSettings?.whatsapp_review_url ?? ""
  );
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [testPhone, setTestPhone] = React.useState(ownerWhatsAppNumber || "");
  const [testing, setTesting] = React.useState(false);
  const [testResult, setTestResult] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const senderType = initialSettings?.whatsapp_sender_type ?? "platform";
  const connectionStatus = initialSettings?.whatsapp_connection_status ?? "not_connected";
  const templateStatus = initialSettings?.whatsapp_template_status ?? "pending";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/dashboard/whatsapp", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          whatsapp_send_confirmations: sendConfirmations,
          whatsapp_send_reminders: sendReminders,
          whatsapp_send_thank_you: sendThankYou,
          whatsapp_review_url: reviewUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save settings");
      } else {
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/dashboard/whatsapp/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toPhone: testPhone }),
      });
      const data = await res.json();
      if (res.ok) {
        setTestResult({
          ok: true,
          message:
            locale === "ar"
              ? `تم إرسال رسالة الاختبار بنجاح (${data.senderType})`
              : `Test message sent via ${data.senderType}`,
        });
      } else {
        setTestResult({ ok: false, message: data.error || "Failed to send test" });
      }
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-foreground">
          {locale === "ar"
            ? "إعدادات إشعارات واتساب"
            : "WhatsApp Notifications & Settings"}
        </h2>
        <p className="text-sm text-muted-foreground">
          {locale === "ar"
            ? "إدارة رسائل التأكيد والتذكير التلقائية عبر Meta WhatsApp Cloud API"
            : "Manage automated confirmations, reminders, and delivery history"}
        </p>
      </div>

      {/* Sender Info Banner */}
      <Card className="border-emerald-200 bg-emerald-50/40">
        <CardContent className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-bold text-emerald-950">
              <MessageCircle className="h-5 w-5 text-primary" />
              <span>
                {senderType === "platform"
                  ? locale === "ar"
                    ? "يتم الإرسال عبر رقم منصة موعد المركزي"
                    : "Sending via MAWID Platform Number"
                  : locale === "ar"
                    ? "يتم الإرسال عبر رقم واتساب الخاص بمنشأتك"
                    : "Sending via Your Connected Business Number"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {locale === "ar"
                ? `رقم واتساب المالك للتواصل: ${ownerWhatsAppNumber || "-"}`
                : `Owner WhatsApp contact: ${ownerWhatsAppNumber || "-"}`}
            </p>
            {ownerWhatsAppLink && (
              <a
                href={ownerWhatsAppLink}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-mono text-primary underline inline-block"
                dir="ltr"
              >
                {ownerWhatsAppLink}
              </a>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge
              variant={
                senderType === "platform" || connectionStatus === "connected"
                  ? "active"
                  : "suspended"
              }
            >
              {senderType === "platform"
                ? locale === "ar"
                  ? "مرسل المنصة"
                  : "Platform Sender"
                : connectionStatus}
            </Badge>
            <Badge variant={templateStatus === "approved" ? "active" : "neutral"}>
              {locale === "ar" ? "القوالب:" : "Templates:"} {templateStatus}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Automation toggles */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {locale === "ar" ? "الرسائل التلقائية" : "Automated Messages"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              {error && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              {saved && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{locale === "ar" ? "تم الحفظ بنجاح" : "Settings saved"}</span>
                </div>
              )}

              <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendConfirmations}
                  onChange={(e) => setSendConfirmations(e.target.checked)}
                  className="h-4 w-4 accent-emerald-700"
                />
                <span>
                  {locale === "ar"
                    ? "رسالة تأكيد فورية بعد الحجز"
                    : "Immediate booking confirmation"}
                </span>
              </label>

              <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendReminders}
                  onChange={(e) => setSendReminders(e.target.checked)}
                  className="h-4 w-4 accent-emerald-700"
                />
                <span>
                  {locale === "ar"
                    ? "تذكير تلقائي قبل الموعد بـ 24 ساعة"
                    : "Automatic 24-hour reminder"}
                </span>
              </label>

              <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendThankYou}
                  onChange={(e) => setSendThankYou(e.target.checked)}
                  className="h-4 w-4 accent-emerald-700"
                />
                <span>
                  {locale === "ar"
                    ? "رسالة شكر بعد إتمام الزيارة بساعة (اختياري)"
                    : "Optional post-visit thank-you message (1h after completion)"}
                </span>
              </label>

              <div className="space-y-1.5 pt-2">
                <Label>
                  {locale === "ar"
                    ? "رابط تقييم جوجل (اختياري)"
                    : "Google Review URL (Optional)"}
                </Label>
                <Input
                  dir="ltr"
                  value={reviewUrl}
                  onChange={(e) => setReviewUrl(e.target.value)}
                  placeholder="https://g.page/r/..."
                />
              </div>

              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>{locale === "ar" ? "حفظ الإعدادات" : "Save Settings"}</span>
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Test message card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {locale === "ar" ? "إرسال رسالة اختبار" : "Send Test Message"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground leading-relaxed">
              {locale === "ar"
                ? "تحقق من جاهزية المرسل المعتمد وقوالب Meta عبر إرسال رسالة اختبار إلى رقمك."
                : "Verify your active WhatsApp sender and approved templates by sending a test message."}
            </p>
            <div className="space-y-1.5">
              <Label>{locale === "ar" ? "رقم الجوال (E.164)" : "Recipient Phone"}</Label>
              <Input
                dir="ltr"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="+9665XXXXXXXX"
              />
            </div>
            {testResult && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  testResult.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {testResult.message}
              </div>
            )}
            <Button
              type="button"
              variant="secondary"
              disabled={testing || !testPhone.trim()}
              onClick={handleTest}
            >
              {testing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>{locale === "ar" ? "إرسال اختبار" : "Send Test"}</span>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Notification History */}
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle className="text-base">
            {locale === "ar" ? "سجل الإشعارات" : "Notification History"}
          </CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-y border-border bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 text-start font-semibold">
                  {locale === "ar" ? "النوع" : "Type"}
                </th>
                <th className="px-4 py-2.5 text-start font-semibold">
                  {locale === "ar" ? "المرسل" : "Sender"}
                </th>
                <th className="px-4 py-2.5 text-start font-semibold">
                  {locale === "ar" ? "المستلم" : "Recipient"}
                </th>
                <th className="px-4 py-2.5 text-start font-semibold">
                  {locale === "ar" ? "الحالة" : "Status"}
                </th>
                <th className="px-4 py-2.5 text-start font-semibold">
                  {locale === "ar" ? "الموعد المجدول" : "Scheduled"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-white">
              {initialHistory.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-muted-foreground"
                  >
                    {locale === "ar" ? "لا توجد إشعارات مسجلة بعد" : "No notifications yet"}
                  </td>
                </tr>
              ) : (
                initialHistory.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-2.5 font-semibold text-xs">
                      {row.notification_type}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">
                      {row.sender_type}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs" dir="ltr">
                      {row.recipient_phone}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge
                        variant={
                          ["sent", "delivered", "read"].includes(row.status)
                            ? "active"
                            : row.status === "failed"
                              ? "expired"
                              : row.status === "blocked"
                                ? "suspended"
                                : "neutral"
                        }
                      >
                        {row.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">
                      {formatDateLocalized(row.scheduled_for, locale)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
