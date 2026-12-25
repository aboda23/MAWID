"use client";

import * as React from "react";
import { Loader2, RefreshCw, Copy, Check, AlertCircle, CheckCircle2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { generateSecurePassword, slugifyBusiness } from "@/lib/utils";
import {
  buildWhatsAppLink,
  COUNTRY_CODES,
  normalizePhoneE164,
} from "@/lib/whatsapp/phone";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { BusinessCategory, SubscriberWithSubscription } from "@/types/database";

interface CreatedCredentials {
  email: string;
  password: string;
  loginUrl: string;
  publicBookingUrl: string;
}

export function CreateSubscriberModal({
  open,
  onClose,
  onCreated,
  t,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (subscriber: SubscriberWithSubscription) => void;
  t: Dictionary;
}) {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [businessName, setBusinessName] = React.useState("");
  const [ownerName, setOwnerName] = React.useState("");
  const [category, setCategory] = React.useState<BusinessCategory>("clinic");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [ownerWaCountryCode, setOwnerWaCountryCode] = React.useState("+966");
  const [ownerWaNumber, setOwnerWaNumber] = React.useState("");
  const [waSenderType, setWaSenderType] = React.useState<"platform" | "business">("platform");
  const [city, setCity] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [slugEdited, setSlugEdited] = React.useState(false);
  const [startDate, setStartDate] = React.useState(todayStr);
  const [durationDays, setDurationDays] = React.useState(30);
  const [initialStatus, setInitialStatus] = React.useState<"active" | "suspended">("active");
  const [password, setPassword] = React.useState(() => generateSecurePassword(14));
  const DURATION_PRESETS = [7, 15, 30, 60, 90, 180, 365];

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [createdCreds, setCreatedCreds] = React.useState<CreatedCredentials | null>(null);
  const [copied, setCopied] = React.useState(false);

  const waPreviewE164 = React.useMemo(
    () => (ownerWaNumber.trim() ? normalizePhoneE164(ownerWaNumber, ownerWaCountryCode) : ""),
    [ownerWaNumber, ownerWaCountryCode]
  );
  const waPreviewLink = React.useMemo(
    () => (waPreviewE164 ? buildWhatsAppLink(waPreviewE164) : ""),
    [waPreviewE164]
  );

  const calculatedExpiry = React.useMemo(() => {
    if (!startDate || !durationDays) return "";
    const d = new Date(startDate);
    d.setDate(d.getDate() + Number(durationDays));
    return d.toISOString().slice(0, 10);
  }, [startDate, durationDays]);

  const handleBusinessNameChange = (val: string) => {
    setBusinessName(val);
    if (!slugEdited) {
      setSlug(slugifyBusiness(val));
    }
  };

  const resetAndClose = () => {
    setBusinessName("");
    setOwnerName("");
    setCategory("clinic");
    setEmail("");
    setPhone("");
    setOwnerWaCountryCode("+966");
    setOwnerWaNumber("");
    setWaSenderType("platform");
    setCity("");
    setAddress("");
    setSlug("");
    setSlugEdited(false);
    setStartDate(todayStr);
    setDurationDays(30);
    setInitialStatus("active");
    setPassword(generateSecurePassword(14));
    setError(null);
    setCreatedCreds(null);
    setCopied(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/admin/subscribers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          ownerName,
          category,
          email,
          phone,
          ownerWhatsappNumber: ownerWaNumber || phone,
          ownerWhatsappCountryCode: ownerWaCountryCode,
          whatsappSenderType: waSenderType,
          city,
          address,
          slug,
          startDate,
          durationDays,
          initialStatus,
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create subscriber");
        setLoading(false);
        return;
      }

      onCreated(data.subscriber);
      setCreatedCreds(data.credentials);
    } catch {
      setError("Network error while creating subscriber");
    } finally {
      setLoading(false);
    }
  };

  const copyCredentials = async () => {
    if (!createdCreds) return;
    const text = `Email: ${createdCreds.email}\nPassword: ${createdCreds.password}\nBooking URL: mawid.com${createdCreds.publicBookingUrl}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title={createdCreds ? t.admin.createModal.createdTitle : t.admin.createModal.title}
      description={createdCreds ? undefined : t.admin.createModal.subtitle}
      maxWidthClass="max-w-2xl"
    >
      {createdCreds ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700 mt-0.5" />
            <p className="text-sm font-medium">{t.admin.createModal.createdWarning}</p>
          </div>

          <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2 text-sm" dir="ltr">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Email:</span>
              <span className="font-mono font-semibold">{createdCreds.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Password:</span>
              <span className="font-mono font-semibold">{createdCreds.password}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Booking URL:</span>
              <span className="font-mono font-semibold text-primary">
                mawid.com{createdCreds.publicBookingUrl}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={copyCredentials}>
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? t.common.copied : t.common.copy}</span>
            </Button>
            <Button type="button" onClick={resetAndClose}>
              {t.common.close}
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t.admin.createModal.businessName}</Label>
              <Input
                required
                value={businessName}
                onChange={(e) => handleBusinessNameChange(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>{t.admin.createModal.ownerName}</Label>
              <Input
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>{t.admin.createModal.category}</Label>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value as BusinessCategory)}
              >
                <option value="clinic">{t.admin.category.clinic}</option>
                <option value="salon">{t.admin.category.salon}</option>
                <option value="other">{t.admin.category.other}</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>{t.admin.createModal.email}</Label>
              <Input
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>{t.admin.createModal.phone}</Label>
              <Input
                required
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+9665XXXXXXXX"
              />
            </div>

            <div className="space-y-1.5">
              <Label>{t.admin.createModal.city}</Label>
              <Input required value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
          </div>

          {/* Owner WhatsApp Contact & Sender Method */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">رمز الدولة</Label>
                <Select
                  value={ownerWaCountryCode}
                  onChange={(e) => setOwnerWaCountryCode(e.target.value)}
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.labelAr}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">رقم واتساب مالك المنشأة (مطلوب)</Label>
                <Input
                  required
                  dir="ltr"
                  value={ownerWaNumber}
                  onChange={(e) => setOwnerWaNumber(e.target.value)}
                  placeholder="5XXXXXXXX"
                />
              </div>
            </div>

            {waPreviewLink && (
              <div className="flex items-center justify-between text-xs bg-white rounded-lg border border-border px-3 py-2" dir="ltr">
                <a
                  href={waPreviewLink}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-700 font-mono underline truncate"
                >
                  {waPreviewLink}
                </a>
                <span className="text-muted-foreground ms-2">{waPreviewE164}</span>
              </div>
            )}

            <div className="space-y-1">
              <Label className="text-xs">طريقة إرسال إشعارات العملاء</Label>
              <Select
                value={waSenderType}
                onChange={(e) =>
                  setWaSenderType(e.target.value as "platform" | "business")
                }
              >
                <option value="platform">رقم منصة موعد المركزي (افتراضي)</option>
                <option value="business">رقم واتساب الخاص بالمنشأة (يتطلب ربط Meta)</option>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                ملاحظة: رقم واتساب المالك للتواصل المباشر فقط ولا يُستخدم تلقائياً كمرسل لإشعارات العملاء.
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>{t.admin.createModal.address}</Label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>{t.admin.createModal.slug}</Label>
            <Input
              required
              dir="ltr"
              value={slug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(slugifyBusiness(e.target.value));
              }}
              placeholder="noor-dental-clinic"
            />
            <p className="text-xs text-muted-foreground" dir="ltr">
              {t.admin.createModal.slugHint}
              <span className="font-semibold text-primary">{slug || "..."}</span>
            </p>
          </div>

          <div className="space-y-2">
            <Label>{t.admin.createModal.durationDays}</Label>
            <div className="flex flex-wrap gap-1.5">
              {DURATION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDurationDays(preset)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    durationDays === preset
                      ? "border-primary bg-primary text-white"
                      : "border-border bg-white text-foreground hover:bg-muted"
                  }`}
                >
                  {preset} {t.common.days}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label>{t.admin.createModal.startDate}</Label>
              <Input
                type="date"
                required
                dir="ltr"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>{t.admin.createModal.durationDays}</Label>
              <Input
                type="number"
                min={1}
                max={3650}
                required
                dir="ltr"
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>{t.admin.table.expiresAt}</Label>
              <Input readOnly dir="ltr" value={calculatedExpiry} className="bg-muted/50" />
            </div>

            <div className="space-y-1.5">
              <Label>{t.admin.table.status}</Label>
              <Select
                value={initialStatus}
                onChange={(e) => setInitialStatus(e.target.value as "active" | "suspended")}
              >
                <option value="active">{t.admin.status.active}</option>
                <option value="suspended">{t.admin.status.suspended}</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>{t.admin.createModal.password}</Label>
            <div className="flex gap-2">
              <Input
                required
                minLength={8}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="font-mono"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => setPassword(generateSecurePassword(14))}
              >
                <RefreshCw className="h-4 w-4" />
                <span>{t.admin.createModal.generatePassword}</span>
              </Button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" onClick={resetAndClose}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{loading ? t.admin.createModal.creating : t.admin.createModal.submit}</span>
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
