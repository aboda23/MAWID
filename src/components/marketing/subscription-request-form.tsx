"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { COUNTRY_CODES } from "@/lib/whatsapp/phone";

export function SubscriptionRequestForm({
  selectedPlan = "growth",
}: {
  selectedPlan?: "free" | "growth" | "unlimited";
}) {
  const [businessName, setBusinessName] = React.useState("");
  const [ownerName, setOwnerName] = React.useState("");
  const [businessType, setBusinessType] = React.useState<"clinic" | "salon" | "other">("clinic");
  const [countryCode, setCountryCode] = React.useState("+966");
  const [whatsappNumber, setWhatsappNumber] = React.useState("");
  const [city, setCity] = React.useState("");
  const [requestedPlan, setRequestedPlan] = React.useState<"free" | "growth" | "unlimited">(
    selectedPlan
  );
  const [message, setMessage] = React.useState("");
  const [website, setWebsite] = React.useState(""); // Honeypot

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/public/subscription-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          ownerName,
          businessType,
          countryCode,
          whatsappNumber,
          city,
          requestedPlan,
          message,
          website,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر إرسال الطلب");
        setSubmitting(false);
        return;
      }
      setSubmitted(true);
    } catch {
      setError("حدث خطأ في الاتصال، يرجى المحاولة مرة أخرى.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center space-y-3">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h3 className="text-xl font-extrabold text-emerald-950">
          تم استلام طلب الاشتراك بنجاح!
        </h3>
        <p className="text-sm text-emerald-900/80 max-w-md mx-auto">
          سيتواصل معك فريق منصة موعد عبر الواتساب قريباً لتجهيز حساب منشأتك وتفعيل الاشتراك.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Honeypot anti-spam field */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        className="hidden"
        aria-hidden="true"
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="req-biz">اسم العيادة أو الصالون</Label>
          <Input
            id="req-biz"
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="مثال: عيادة النور لطب الأسنان"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="req-owner">اسم المالك / المسؤول</Label>
          <Input
            id="req-owner"
            required
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="req-type">نوع النشاط</Label>
          <Select
            id="req-type"
            value={businessType}
            onChange={(e) =>
              setBusinessType(e.target.value as "clinic" | "salon" | "other")
            }
          >
            <option value="clinic">عيادة طبية</option>
            <option value="salon">صالون / مركز تجميل</option>
            <option value="other">نشاط آخر</option>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="req-city">المدينة</Label>
          <Input
            id="req-city"
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="الرياض"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="req-cc">رمز الدولة</Label>
          <Select
            id="req-cc"
            value={countryCode}
            onChange={(e) => setCountryCode(e.target.value)}
          >
            {COUNTRY_CODES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.labelAr}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="req-wa">رقم الواتساب</Label>
          <Input
            id="req-wa"
            required
            dir="ltr"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            placeholder="5XXXXXXXX"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="req-plan">الباقة المطلوبة</Label>
        <Select
          id="req-plan"
          value={requestedPlan}
          onChange={(e) =>
            setRequestedPlan(e.target.value as "free" | "growth" | "unlimited")
          }
        >
          <option value="free">الباقة المجانية (حتى 30 حجزاً)</option>
          <option value="growth">باقة النمو — 99 ر.س / شهرياً</option>
          <option value="unlimited">الباقة المفتوحة — 149 ر.س / شهرياً</option>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="req-msg">ملاحظات إضافية (اختياري)</Label>
        <Input
          id="req-msg"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="عدد الأطباء/الموظفين أو أي استفسار"
        />
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Send className="h-4 w-4" />
        )}
        <span>{submitting ? "جاري إرسال الطلب..." : "إرسال طلب الاشتراك"}</span>
      </Button>
    </form>
  );
}
