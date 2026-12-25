"use client";

import * as React from "react";
import { CheckCircle2, Loader2, Megaphone, Save, Trash2, Upload } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { slugifyBusiness } from "@/lib/utils";
import { parseWhatsAppInput } from "@/lib/whatsapp/phone";
import type {
  Business,
  BusinessCategory,
  BusinessSettings,
  Locale,
} from "@/types/database";

export function SettingsManager({
  initialBusiness,
  initialSettings,
  locale,
}: {
  initialBusiness: Business;
  initialSettings: BusinessSettings | null;
  locale: Locale;
}) {
  const [name, setName] = React.useState(initialBusiness.name);
  const [category, setCategory] = React.useState<BusinessCategory>(
    initialBusiness.category
  );
  const [description, setDescription] = React.useState(initialBusiness.description || "");
  const [city, setCity] = React.useState(initialBusiness.city);
  const [address, setAddress] = React.useState(initialBusiness.address || "");
  const [googleMapsUrl, setGoogleMapsUrl] = React.useState(
    initialBusiness.google_maps_url || ""
  );
  const [phone, setPhone] = React.useState(initialBusiness.phone);
  const [whatsappNumber, setWhatsappNumber] = React.useState(
    initialBusiness.owner_whatsapp_link ||
      initialBusiness.whatsapp_number ||
      ""
  );
  const waParsed = React.useMemo(
    () => parseWhatsAppInput(whatsappNumber),
    [whatsappNumber]
  );
  const [slug, setSlug] = React.useState(initialBusiness.slug);
  const [logoUrl, setLogoUrl] = React.useState<string | null>(initialBusiness.logo_url);
  const [coverUrl, setCoverUrl] = React.useState<string | null>(
    initialBusiness.cover_url
  );

  const [currency, setCurrency] = React.useState(initialSettings?.currency || "SAR");
  const [timezone, setTimezone] = React.useState(
    initialSettings?.timezone || "Asia/Riyadh"
  );
  const [defaultLanguage, setDefaultLanguage] = React.useState<Locale>(
    initialSettings?.default_language || "ar"
  );
  const [slotInterval, setSlotInterval] = React.useState(
    initialSettings?.slot_interval_minutes || 30
  );
  const [leadTime, setLeadTime] = React.useState(
    initialSettings?.booking_lead_time_minutes || 60
  );
  const [maxAdvanceDays, setMaxAdvanceDays] = React.useState(
    initialSettings?.max_advance_days || 30
  );
  const [bufferMinutes, setBufferMinutes] = React.useState(
    initialSettings?.buffer_minutes ?? 0
  );
  const [cancelDeadlineHours, setCancelDeadlineHours] = React.useState(
    initialSettings?.cancellation_deadline_hours ?? 12
  );
  const [rescheduleDeadlineHours, setRescheduleDeadlineHours] = React.useState(
    initialSettings?.reschedule_deadline_hours ?? 12
  );
  const [allowAutoAssign, setAllowAutoAssign] = React.useState(
    initialSettings?.allow_auto_employee_assignment ?? true
  );
  const [announcementText, setAnnouncementText] = React.useState(
    initialSettings?.announcement_text ?? ""
  );
  const [announcementEnabled, setAnnouncementEnabled] = React.useState(
    initialSettings?.announcement_enabled ?? false
  );

  const [uploadingField, setUploadingField] = React.useState<"logo" | "cover" | null>(
    null
  );
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);

  const handleUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "logo" | "cover"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField(target);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", target === "logo" ? "business-logos" : "business-covers");
      const res = await fetch("/api/dashboard/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed");
      } else if (target === "logo") {
        setLogoUrl(data.url);
      } else {
        setCoverUrl(data.url);
      }
    } finally {
      setUploadingField(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const res = await fetch("/api/dashboard/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          category,
          description,
          city,
          address,
          google_maps_url: googleMapsUrl,
          phone,
          whatsapp_number: whatsappNumber,
          slug,
          logo_url: logoUrl,
          cover_url: coverUrl,
          currency,
          timezone,
          default_language: defaultLanguage,
          slot_interval_minutes: slotInterval,
          booking_lead_time_minutes: leadTime,
          max_advance_days: maxAdvanceDays,
          buffer_minutes: bufferMinutes,
          cancellation_deadline_hours: cancelDeadlineHours,
          reschedule_deadline_hours: rescheduleDeadlineHours,
          allow_auto_employee_assignment: allowAutoAssign,
          announcement_text: announcementText,
          announcement_enabled:
            announcementEnabled && announcementText.trim().length > 0,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update settings");
        setSaving(false);
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-foreground">
            {locale === "ar"
              ? "إعدادات المنشأة والحجز"
              : "Business Profile & Booking Settings"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "تخصيص ملف المنشأة، الهوية البصرية، وقواعد الحجز الإلكتروني"
              : "Customize business profile, branding, and online booking rules"}
          </p>
        </div>
        <Button type="submit" disabled={saving || uploadingField !== null}>
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>{locale === "ar" ? "حفظ الإعدادات" : "Save Settings"}</span>
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>
            {locale === "ar" ? "تم حفظ الإعدادات بنجاح" : "Settings saved successfully"}
          </span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {locale === "ar" ? "معلومات المنشأة" : "Business Information"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{locale === "ar" ? "اسم المنشأة" : "Business Name"}</Label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label>{locale === "ar" ? "الفئة" : "Category"}</Label>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value as BusinessCategory)}
              >
                <option value="clinic">{locale === "ar" ? "عيادة" : "Clinic"}</option>
                <option value="salon">{locale === "ar" ? "مركز تجميل" : "Salon"}</option>
                <option value="other">{locale === "ar" ? "أخرى" : "Other"}</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>{locale === "ar" ? "المدينة" : "City"}</Label>
              <Input required value={city} onChange={(e) => setCity(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label>{locale === "ar" ? "العنوان" : "Address"}</Label>
              <Input value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label>{locale === "ar" ? "رقم التواصل" : "Contact Phone"}</Label>
              <Input
                required
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>
                {locale === "ar"
                  ? "رابط واتساب المنشأة (wa.me)"
                  : "Business WhatsApp Link (wa.me)"}
              </Label>
              <Input
                dir="ltr"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="https://wa.me/201116939631"
              />
              {waParsed.link && (
                <a
                  href={waParsed.link}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-xs font-mono text-emerald-700 underline"
                  dir="ltr"
                >
                  {waParsed.link}
                </a>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>{locale === "ar" ? "وصف المنشأة" : "Description"}</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label>
              {locale === "ar" ? "رابط خرائط جوجل" : "Google Maps Location URL"}
            </Label>
            <Input
              dir="ltr"
              value={googleMapsUrl}
              onChange={(e) => setGoogleMapsUrl(e.target.value)}
              placeholder="https://maps.google.com/..."
            />
          </div>

          <div className="space-y-1.5">
            <Label>{locale === "ar" ? "رابط الحجز العام (Slug)" : "Public Booking Slug"}</Label>
            <Input
              required
              dir="ltr"
              value={slug}
              onChange={(e) => setSlug(slugifyBusiness(e.target.value))}
            />
            <p className="text-xs text-muted-foreground" dir="ltr">
              mawid.com/<span className="font-bold text-primary">{slug}</span>
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 pt-2">
            <div className="space-y-2">
              <Label>{locale === "ar" ? "شعار المنشأة" : "Business Logo"}</Label>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-muted">
                  {uploadingField === "logo" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  <span>{locale === "ar" ? "رفع الشعار" : "Upload Logo"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUpload(e, "logo")}
                  />
                </label>
                {logoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl}
                    alt="Logo"
                    className="h-10 w-10 rounded-lg object-cover border border-border"
                  />
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label>{locale === "ar" ? "صورة الغلاف" : "Cover Image"}</Label>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-muted">
                  {uploadingField === "cover" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  <span>{locale === "ar" ? "رفع الغلاف" : "Upload Cover"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUpload(e, "cover")}
                  />
                </label>
                {coverUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={coverUrl}
                    alt="Cover"
                    className="h-10 w-16 rounded-lg object-cover border border-border"
                  />
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {locale === "ar" ? "قواعد الحجز والمنطقة الزمنية" : "Booking Rules & Locale"}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>{locale === "ar" ? "العملة" : "Currency"}</Label>
            <Input
              dir="ltr"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label>{locale === "ar" ? "المنطقة الزمنية" : "Timezone"}</Label>
            <Input
              dir="ltr"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label>{locale === "ar" ? "اللغة الافتراضية" : "Default Language"}</Label>
            <Select
              value={defaultLanguage}
              onChange={(e) => setDefaultLanguage(e.target.value as Locale)}
            >
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>
              {locale === "ar"
                ? "مدة الجلسة / تقسيم المواعيد (دقيقة)"
                : "Session / Slot Interval (min)"}
            </Label>
            <Select
              value={slotInterval}
              onChange={(e) => setSlotInterval(Number(e.target.value))}
            >
              {[10, 15, 20, 30, 45, 60, 90, 120].map((v) => (
                <option key={v} value={v}>
                  {v} {locale === "ar" ? "دقيقة" : "min"}
                </option>
              ))}
            </Select>
            <p className="text-[11px] text-muted-foreground">
              {locale === "ar"
                ? `يتم تقسيم المواعيد المتاحة للعملاء كل ${slotInterval} دقيقة`
                : `Available slots are generated every ${slotInterval} min`}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>
              {locale === "ar"
                ? "الحد الأدنى قبل الحجز (دقيقة)"
                : "Lead Time (minutes)"}
            </Label>
            <Input
              type="number"
              min={0}
              dir="ltr"
              value={leadTime}
              onChange={(e) => setLeadTime(Number(e.target.value))}
            />
          </div>

          <div className="space-y-1.5">
            <Label>
              {locale === "ar" ? "أقصى مدة للحجز المسبق (أيام)" : "Max Advance Days"}
            </Label>
            <Input
              type="number"
              min={1}
              max={365}
              dir="ltr"
              value={maxAdvanceDays}
              onChange={(e) => setMaxAdvanceDays(Number(e.target.value))}
            />
          </div>

          <div className="space-y-1.5">
            <Label>
              {locale === "ar" ? "وقت فاصل بين المواعيد (دقيقة)" : "Buffer Time (min)"}
            </Label>
            <Input
              type="number"
              min={0}
              max={120}
              dir="ltr"
              value={bufferMinutes}
              onChange={(e) => setBufferMinutes(Number(e.target.value))}
            />
          </div>

          <div className="space-y-1.5">
            <Label>
              {locale === "ar"
                ? "مهلة الإلغاء (ساعات قبل الموعد)"
                : "Cancellation Deadline (hrs)"}
            </Label>
            <Input
              type="number"
              min={0}
              max={168}
              dir="ltr"
              value={cancelDeadlineHours}
              onChange={(e) => setCancelDeadlineHours(Number(e.target.value))}
            />
          </div>

          <div className="space-y-1.5">
            <Label>
              {locale === "ar"
                ? "مهلة التعديل (ساعات قبل الموعد)"
                : "Reschedule Deadline (hrs)"}
            </Label>
            <Input
              type="number"
              min={0}
              max={168}
              dir="ltr"
              value={rescheduleDeadlineHours}
              onChange={(e) => setRescheduleDeadlineHours(Number(e.target.value))}
            />
          </div>

          <div className="sm:col-span-3 pt-1">
            <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={allowAutoAssign}
                onChange={(e) => setAllowAutoAssign(e.target.checked)}
                className="h-4 w-4 accent-emerald-700"
              />
              <span>
                {locale === "ar"
                  ? "السماح للعميل باختيار التعيين التلقائي لأقرب موظف متاح"
                  : "Allow automatic employee assignment"}
              </span>
            </label>
          </div>
        </CardContent>
      </Card>

      <Card className="border-amber-200/80">
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-amber-600" />
            <span>
              {locale === "ar"
                ? "إعلان / تنبيه للعملاء (إجازة أو عطل)"
                : "Customer Announcement (Holiday / Outage)"}
            </span>
          </CardTitle>
          {(announcementText.trim() || announcementEnabled) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={() => {
                setAnnouncementText("");
                setAnnouncementEnabled(false);
              }}
            >
              <Trash2 className="h-4 w-4" />
              <span>{locale === "ar" ? "إزالة الإعلان" : "Clear Announcement"}</span>
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={announcementEnabled}
              onChange={(e) => setAnnouncementEnabled(e.target.checked)}
              className="h-4 w-4 accent-amber-600"
            />
            <span>
              {locale === "ar"
                ? "إظهار التنبيه أعلى صفحة حجز العملاء"
                : "Show announcement banner on customer booking page"}
            </span>
          </label>

          <div className="space-y-1.5">
            <Label>
              {locale === "ar" ? "نص التنبيه أو الإعلان" : "Announcement Message"}
            </Label>
            <textarea
              value={announcementText}
              onChange={(e) => {
                setAnnouncementText(e.target.value);
                if (e.target.value.trim() && !announcementEnabled) {
                  setAnnouncementEnabled(true);
                }
              }}
              rows={3}
              maxLength={500}
              placeholder={
                locale === "ar"
                  ? "مثال: نعتذر، العيادة في إجازة رسمية يوم الجمعة أو يوجد عطل مؤقت في الخط الأرضي..."
                  : "e.g., Notice: We are closed this Friday for a holiday..."
              }
              className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {announcementEnabled && announcementText.trim() && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 flex items-start gap-2.5">
              <Megaphone className="h-4 w-4 mt-0.5 shrink-0 text-amber-700" />
              <div className="space-y-0.5">
                <div className="text-[11px] font-bold text-amber-800">
                  {locale === "ar" ? "معاينة كما يراه العميل:" : "Customer preview:"}
                </div>
                <p className="leading-relaxed">{announcementText.trim()}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </form>
  );
}
