"use client";

import * as React from "react";
import { Loader2, AlertCircle } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDateLocalized, slugifyBusiness } from "@/lib/utils";
import { parseWhatsAppInput } from "@/lib/whatsapp/phone";
import {
  calculateRenewalResult,
  getRemainingDays,
} from "@/lib/subscription/lifecycle";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type {
  BusinessCategory,
  Locale,
  SubscriberWithSubscription,
  Subscription,
  SubscriptionHistory,
} from "@/types/database";

const RENEWAL_PRESETS = [7, 15, 30, 60, 90, 180, 365];

type EnrichedHistory = SubscriptionHistory & {
  performed_by_profile?: { full_name: string; email: string } | null;
};

export function EditSubscriberModal({
  subscriber,
  onClose,
  onUpdated,
  t,
}: {
  subscriber: SubscriberWithSubscription | null;
  onClose: () => void;
  onUpdated: (updated: SubscriberWithSubscription) => void;
  t: Dictionary;
}) {
  return (
    <Modal open={Boolean(subscriber)} onClose={onClose} title={t.admin.editModal.title}>
      {subscriber && (
        <EditSubscriberForm
          key={subscriber.id}
          subscriber={subscriber}
          onClose={onClose}
          onUpdated={onUpdated}
          t={t}
        />
      )}
    </Modal>
  );
}

function EditSubscriberForm({
  subscriber,
  onClose,
  onUpdated,
  t,
}: {
  subscriber: SubscriberWithSubscription;
  onClose: () => void;
  onUpdated: (updated: SubscriberWithSubscription) => void;
  t: Dictionary;
}) {
  const [businessName, setBusinessName] = React.useState(subscriber.name);
  const [ownerName, setOwnerName] = React.useState(subscriber.owner_name);
  const [category, setCategory] = React.useState<BusinessCategory>(subscriber.category);
  const [email, setEmail] = React.useState(subscriber.email);
  const [phone, setPhone] = React.useState(subscriber.phone);
  const [whatsappInput, setWhatsappInput] = React.useState(
    subscriber.owner_whatsapp_link || subscriber.owner_whatsapp_number || subscriber.phone
  );
  const [city, setCity] = React.useState(subscriber.city);
  const [address, setAddress] = React.useState(subscriber.address);
  const [slug, setSlug] = React.useState(subscriber.slug);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const waPreview = React.useMemo(
    () => parseWhatsAppInput(whatsappInput),
    [whatsappInput]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/admin/subscribers/${subscriber.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          ownerName,
          category,
          email,
          phone,
          ownerWhatsappNumber: waPreview.e164 || whatsappInput,
          city,
          address,
          slug,
        }),
      });
      const data = await res.json();
      if (res.status === 503) {
        // Demo mode without Supabase: apply update locally in preview
        onUpdated({
          ...subscriber,
          name: businessName,
          owner_name: ownerName,
          category,
          email,
          phone,
          owner_whatsapp_number: waPreview.e164,
          owner_whatsapp_link: waPreview.link,
          whatsapp_number: waPreview.e164,
          city,
          address,
          slug,
        });
        onClose();
        return;
      }
      if (!res.ok) {
        setError(data.error || "Update failed");
        setLoading(false);
        return;
      }
      onUpdated(data.subscriber);
      onClose();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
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
            onChange={(e) => setBusinessName(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>{t.admin.createModal.ownerName}</Label>
          <Input required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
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
            dir="ltr"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>{t.admin.createModal.phone}</Label>
          <Input dir="ltr" required value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>{t.admin.createModal.city}</Label>
          <Input required value={city} onChange={(e) => setCity(e.target.value)} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>رابط واتساب المنشأة (https://wa.me/...)</Label>
        <Input
          dir="ltr"
          value={whatsappInput}
          onChange={(e) => setWhatsappInput(e.target.value)}
          placeholder="https://wa.me/201116939631"
        />
        {waPreview.link && (
          <a
            href={waPreview.link}
            target="_blank"
            rel="noreferrer"
            className="inline-block text-xs font-mono text-emerald-700 underline"
            dir="ltr"
          >
            {waPreview.link}
          </a>
        )}
      </div>
      <div className="space-y-1.5">
        <Label>{t.admin.createModal.address}</Label>
        <Input value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label>{t.admin.createModal.slug}</Label>
        <Input
          dir="ltr"
          required
          value={slug}
          onChange={(e) => setSlug(slugifyBusiness(e.target.value))}
        />
      </div>
      <div className="flex justify-end gap-2 pt-2 border-t border-border">
        <Button type="button" variant="outline" onClick={onClose}>
          {t.common.cancel}
        </Button>
        <Button type="submit" disabled={loading}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{t.admin.editModal.submit}</span>
        </Button>
      </div>
    </form>
  );
}

export function RenewSubscriptionModal({
  subscriber,
  onClose,
  onRenewed,
  locale,
  t,
}: {
  subscriber: SubscriberWithSubscription | null;
  onClose: () => void;
  onRenewed: (businessId: string, sub: Subscription) => void;
  locale: Locale;
  t: Dictionary;
}) {
  const [daysToAdd, setDaysToAdd] = React.useState(30);
  const [notes, setNotes] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const idempotencyKeyRef = React.useRef<string>("");

  React.useEffect(() => {
    if (subscriber) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }
  }, [subscriber]);

  const currentRemaining = subscriber?.subscription
    ? getRemainingDays(subscriber.subscription.expires_at)
    : 0;

  const previewNewExpiry = React.useMemo(() => {
    if (!subscriber?.subscription || !daysToAdd || daysToAdd < 1) return null;
    try {
      const res = calculateRenewalResult(subscriber.subscription, daysToAdd);
      return res.newExpiresAt.toISOString();
    } catch {
      return null;
    }
  }, [subscriber, daysToAdd]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subscriber) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/admin/subscribers/${subscriber.id}/subscription`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "renew",
          daysToAdd,
          notes,
          idempotencyKey: idempotencyKeyRef.current,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Renewal failed");
        setLoading(false);
        return;
      }
      onRenewed(subscriber.id, data.subscription);
      setNotes("");
      onClose();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={Boolean(subscriber)}
      onClose={onClose}
      title={`${t.admin.renewModal.title} — ${subscriber?.name ?? ""}`}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {subscriber?.subscription && (
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-muted/40 p-3.5 text-xs">
            <div>
              <span className="text-muted-foreground block">
                {t.admin.table.expiresAt}
              </span>
              <span className="font-bold text-foreground">
                {formatDateLocalized(subscriber.subscription.expires_at, locale)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">
                {t.admin.table.daysLeft}
              </span>
              <span className="font-bold text-primary">
                {currentRemaining} {t.common.days}
              </span>
            </div>
          </div>
        )}

        {subscriber?.subscription?.status === "suspended" && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {locale === "ar"
              ? "ملاحظة: هذا الحساب معلق يدوياً. سيؤدي التجديد إلى تمديد تاريخ الانتهاء مع بقاء الحساب معلقاً حتى إعادة التفعيل."
              : "Note: This account is manually suspended. Renewing will extend the expiration date while keeping the account suspended until reactivated."}
          </div>
        )}

        <div className="space-y-2">
          <Label>{t.admin.renewModal.daysToAdd}</Label>
          <div className="flex flex-wrap gap-1.5">
            {RENEWAL_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDaysToAdd(preset)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  daysToAdd === preset
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-white text-foreground hover:bg-muted"
                }`}
              >
                +{preset} {t.common.days}
              </button>
            ))}
          </div>
          <Input
            type="number"
            min={1}
            max={3650}
            dir="ltr"
            required
            value={daysToAdd}
            onChange={(e) => setDaysToAdd(Number(e.target.value))}
          />
        </div>

        {previewNewExpiry && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs flex items-center justify-between">
            <span className="text-emerald-900 font-medium">
              {locale === "ar" ? "تاريخ الانتهاء الجديد:" : "New Expiration Date:"}
            </span>
            <span className="font-bold text-emerald-800">
              {formatDateLocalized(previewNewExpiry, locale)}
            </span>
          </div>
        )}

        <div className="space-y-1.5">
          <Label>{t.admin.renewModal.notes}</Label>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-border">
          <Button type="button" variant="outline" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button type="submit" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{t.admin.renewModal.submit}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function SuspendSubscriptionModal({
  subscriber,
  onClose,
  onSuspended,
  locale,
  t,
}: {
  subscriber: SubscriberWithSubscription | null;
  onClose: () => void;
  onSuspended: (businessId: string, sub: Subscription) => void;
  locale: Locale;
  t: Dictionary;
}) {
  const [reason, setReason] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subscriber) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/admin/subscribers/${subscriber.id}/subscription`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "suspend",
          notes: reason.trim() || "Suspended by administrator",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Suspension failed");
        setLoading(false);
        return;
      }
      onSuspended(subscriber.id, data.subscription);
      setReason("");
      onClose();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={Boolean(subscriber)}
      onClose={onClose}
      title={`${t.admin.actions.suspend} — ${subscriber?.name ?? ""}`}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div className="space-y-1.5">
          <Label>
            {locale === "ar" ? "سبب التعليق (داخلي)" : "Suspension Reason (Internal)"}
          </Label>
          <Input
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={
              locale === "ar"
                ? "مثال: تأخر في السداد أو مخالفة الشروط"
                : "e.g., Non-payment or policy review"
            }
          />
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-border">
          <Button type="button" variant="outline" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button type="submit" variant="destructive" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{t.admin.actions.suspend}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function SubscriptionHistoryModal({
  subscriber,
  onClose,
  locale,
  t,
}: {
  subscriber: SubscriberWithSubscription | null;
  onClose: () => void;
  locale: Locale;
  t: Dictionary;
}) {
  const [history, setHistory] = React.useState<EnrichedHistory[]>([]);
  const [loadedId, setLoadedId] = React.useState<string | null>(null);
  const loading = Boolean(subscriber) && loadedId !== subscriber?.id;

  React.useEffect(() => {
    if (!subscriber) return;
    let active = true;
    fetch(`/api/admin/subscribers/${subscriber.id}/subscription`)
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setHistory(d.history ?? []);
        setLoadedId(subscriber.id);
      })
      .catch(() => {
        if (!active) return;
        setHistory([]);
        setLoadedId(subscriber.id);
      });
    return () => {
      active = false;
    };
  }, [subscriber]);

  return (
    <Modal
      open={Boolean(subscriber)}
      onClose={onClose}
      title={`${t.admin.historyModal.title} — ${subscriber?.name ?? ""}`}
    >
      {loading ? (
        <div className="flex items-center justify-center py-10 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin me-2" />
          <span>{t.common.loading}</span>
        </div>
      ) : history.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {t.admin.historyModal.empty}
        </p>
      ) : (
        <div className="space-y-3">
          {history.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-border bg-muted/30 p-3.5 text-sm space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant={item.new_status}>{item.action.toUpperCase()}</Badge>
                  {item.days_added > 0 && (
                    <span className="font-semibold text-primary">
                      +{item.days_added} {t.common.days}
                    </span>
                  )}
                </div>
                <span className="text-xs text-muted-foreground">
                  {formatDateLocalized(item.created_at, locale)}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {item.previous_expires_at && (
                  <span>
                    {locale === "ar" ? "الانتهاء السابق:" : "Prev Expiry:"}{" "}
                    <strong className="text-foreground">
                      {formatDateLocalized(item.previous_expires_at, locale)}
                    </strong>
                  </span>
                )}
                {item.new_expires_at && (
                  <span>
                    {locale === "ar" ? "الانتهاء الجديد:" : "New Expiry:"}{" "}
                    <strong className="text-foreground">
                      {formatDateLocalized(item.new_expires_at, locale)}
                    </strong>
                  </span>
                )}
              </div>
              {item.performed_by_profile && (
                <div className="text-xs text-muted-foreground">
                  {locale === "ar" ? "بواسطة:" : "Admin:"}{" "}
                  <span className="font-medium text-foreground">
                    {item.performed_by_profile.full_name} ({item.performed_by_profile.email})
                  </span>
                </div>
              )}
              {item.notes && <p className="text-xs text-muted-foreground">{item.notes}</p>}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
