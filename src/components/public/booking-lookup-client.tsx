"use client";

import * as React from "react";
import { CheckCircle2, Loader2, Search } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { COUNTRY_CODES } from "@/lib/whatsapp/phone";
import type { Locale } from "@/types/database";

export function BookingLookupClient({ locale }: { locale: Locale }) {
  const [bookingReference, setBookingReference] = React.useState("");
  const [countryCode, setCountryCode] = React.useState("+966");
  const [phone, setPhone] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/public/bookings/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingReference, countryCode, phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Lookup failed");
      } else {
        setMessage(data.message);
      }
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md shadow-xl">
      <CardHeader className="text-center space-y-2">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-primary">
          <Search className="h-6 w-6" />
        </div>
        <CardTitle className="text-xl">
          {locale === "ar" ? "استرجاع رابط إدارة الموعد" : "Recover Booking Link"}
        </CardTitle>
        <CardDescription>
          {locale === "ar"
            ? "أدخل رقم المرجع ورقم الواتساب المستخدم عند الحجز"
            : "Enter your booking reference and WhatsApp phone number"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          {message && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
              <span>{message}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>{locale === "ar" ? "رقم المرجع" : "Booking Reference"}</Label>
            <Input
              required
              dir="ltr"
              value={bookingReference}
              onChange={(e) => setBookingReference(e.target.value)}
              placeholder="MWD-XXXXXX"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1.5">
              <Label>{locale === "ar" ? "الدولة" : "Code"}</Label>
              <Select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label>{locale === "ar" ? "رقم الواتساب" : "WhatsApp Number"}</Label>
              <Input
                required
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="5XXXXXXXX"
              />
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {locale === "ar" ? "إرسال رابط إدارة الموعد" : "Send Recovery Link"}
            </span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
