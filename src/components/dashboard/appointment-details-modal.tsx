"use client";

import * as React from "react";
import {
  AlertCircle,
  CalendarClock,
  History,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import {
  BOOKING_STATUS_META,
  getAllowedNextStatuses,
} from "@/lib/booking/management";
import { formatDateLocalized } from "@/lib/utils";
import type {
  Booking,
  BookingChangeHistory,
  BookingStatus,
  BookingStatusHistory,
  Employee,
  Locale,
  Service,
} from "@/types/database";

export function AppointmentDetailsModal({
  booking,
  services,
  employees,
  currency,
  locale,
  onClose,
  onUpdated,
}: {
  booking: Booking | null;
  services: Service[];
  employees: Employee[];
  currency: string;
  locale: Locale;
  onClose: () => void;
  onUpdated: (updated: Booking) => void;
}) {
  const [statusHistory, setStatusHistory] = React.useState<BookingStatusHistory[]>([]);
  const [changeHistory, setChangeHistory] = React.useState<BookingChangeHistory[]>([]);
  const [loadedId, setLoadedId] = React.useState<string | null>(null);
  const [reason, setReason] = React.useState("");
  const [rescheduleMode, setRescheduleMode] = React.useState(false);
  const [newDate, setNewDate] = React.useState("");
  const [newTime, setNewTime] = React.useState("");
  const [newEmployeeId, setNewEmployeeId] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadingHistory = Boolean(booking) && loadedId !== booking?.id;

  React.useEffect(() => {
    if (!booking) return;
    let active = true;
    fetch(`/api/dashboard/bookings/${booking.id}`)
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setStatusHistory(d.status_history ?? []);
        setChangeHistory(d.change_history ?? []);
        setLoadedId(booking.id);
      })
      .catch(() => {
        if (!active) return;
        setLoadedId(booking.id);
      });
    return () => {
      active = false;
    };
  }, [booking]);

  if (!booking) return null;

  const serviceName =
    services.find((s) => s.id === booking.service_id)?.name ?? "-";
  const empName =
    employees.find((e) => e.id === booking.employee_id)?.name ?? "-";
  const empMap = new Map(employees.map((e) => [e.id, e.name]));
  const statusMeta = BOOKING_STATUS_META[booking.status];
  const nextStatuses = getAllowedNextStatuses(booking.status);
  const waPhone = booking.customer_phone.replace(/[^\d]/g, "");

  const handleStatusChange = async (nextStatus: BookingStatus) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/dashboard/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "status",
          status: nextStatus,
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update status");
        setBusy(false);
        return;
      }
      setReason("");
      onUpdated(data.booking);
      setLoadedId(null);
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  };

  const openReschedule = () => {
    setNewDate(booking.appointment_date);
    setNewTime(booking.start_time.slice(0, 5));
    setNewEmployeeId(booking.employee_id);
    setError(null);
    setRescheduleMode(true);
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/dashboard/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reschedule",
          appointment_date: newDate,
          start_time: newTime,
          employee_id: newEmployeeId,
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to reschedule");
        setBusy(false);
        return;
      }
      setRescheduleMode(false);
      setReason("");
      onUpdated(data.booking);
      setLoadedId(null);
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={Boolean(booking)}
      onClose={() => {
        setRescheduleMode(false);
        setError(null);
        onClose();
      }}
      title={
        locale === "ar"
          ? `تفاصيل الموعد — ${booking.booking_reference || ""}`
          : `Appointment Details — ${booking.booking_reference || ""}`
      }
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Summary grid */}
        <div className="grid gap-3 sm:grid-cols-2 rounded-xl border border-border bg-muted/40 p-4 text-sm">
          <div>
            <span className="text-xs text-muted-foreground block">
              {locale === "ar" ? "العميل" : "Customer"}
            </span>
            <span className="font-bold text-foreground">{booking.customer_name}</span>
          </div>
          <div className="flex items-start justify-between">
            <div>
              <span className="text-xs text-muted-foreground block">
                {locale === "ar" ? "الحالة" : "Status"}
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
              >
                {statusMeta[locale]}
              </span>
            </div>
          </div>
          <div>
            <span className="text-xs text-muted-foreground block">
              {locale === "ar" ? "الخدمة" : "Service"}
            </span>
            <span className="font-semibold">{serviceName}</span>
          </div>
          <div>
            <span className="text-xs text-muted-foreground block">
              {locale === "ar" ? "المختص" : "Specialist"}
            </span>
            <span className="font-semibold">{empName}</span>
          </div>
          <div>
            <span className="text-xs text-muted-foreground block">
              {locale === "ar" ? "التاريخ والوقت" : "Date & Time"}
            </span>
            <span className="font-bold" dir="ltr">
              {booking.appointment_date} · {booking.start_time.slice(0, 5)} -{" "}
              {booking.end_time.slice(0, 5)}
            </span>
          </div>
          <div>
            <span className="text-xs text-muted-foreground block">
              {locale === "ar" ? "المدة والسعر" : "Duration & Price"}
            </span>
            <span className="font-bold text-primary">
              {booking.duration_minutes} {locale === "ar" ? "د" : "m"} ·{" "}
              {booking.price_snapshot} {currency}
            </span>
          </div>
          <div>
            <span className="text-xs text-muted-foreground block">
              {locale === "ar" ? "الجوال" : "Phone"}
            </span>
            <span className="font-medium" dir="ltr">
              {booking.customer_phone}
            </span>
          </div>
          {booking.customer_email && (
            <div>
              <span className="text-xs text-muted-foreground block">
                {locale === "ar" ? "البريد الإلكتروني" : "Email"}
              </span>
              <span className="font-medium inline-flex items-center gap-1" dir="ltr">
                <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                {booking.customer_email}
              </span>
            </div>
          )}
          {booking.notes && (
            <div className="sm:col-span-2">
              <span className="text-xs text-muted-foreground block">
                {locale === "ar" ? "ملاحظات العميل" : "Customer Notes"}
              </span>
              <p className="text-xs text-foreground mt-0.5">{booking.notes}</p>
            </div>
          )}
          <div className="sm:col-span-2 text-[11px] text-muted-foreground border-t border-border pt-2">
            {locale === "ar" ? "تاريخ الإنشاء:" : "Created:"}{" "}
            {formatDateLocalized(booking.created_at, locale)}
          </div>
        </div>

        {/* Contact shortcuts */}
        <div className="flex flex-wrap gap-2">
          <a href={`tel:${booking.customer_phone}`}>
            <Button type="button" variant="outline" size="sm">
              <Phone className="h-4 w-4 text-primary" />
              <span>{locale === "ar" ? "اتصال بالعميل" : "Call Customer"}</span>
            </Button>
          </a>
          {waPhone && (
            <a
              href={`https://wa.me/${waPhone}`}
              target="_blank"
              rel="noreferrer"
            >
              <Button type="button" variant="outline" size="sm">
                <MessageCircle className="h-4 w-4 text-emerald-600" />
                <span>{locale === "ar" ? "واتساب" : "WhatsApp"}</span>
              </Button>
            </a>
          )}
          {booking.status !== "completed" && booking.status !== "cancelled" && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={openReschedule}
            >
              <CalendarClock className="h-4 w-4" />
              <span>{locale === "ar" ? "إعادة جدولة" : "Reschedule"}</span>
            </Button>
          )}
        </div>

        {/* Reschedule form */}
        {rescheduleMode && (
          <form
            onSubmit={handleReschedule}
            className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3"
          >
            <div className="font-bold text-sm text-emerald-950">
              {locale === "ar" ? "إعادة جدولة الموعد" : "Reschedule Appointment"}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">
                  {locale === "ar" ? "التاريخ الجديد" : "New Date"}
                </Label>
                <Input
                  type="date"
                  required
                  dir="ltr"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">
                  {locale === "ar" ? "الوقت الجديد" : "New Time"}
                </Label>
                <Input
                  type="time"
                  required
                  dir="ltr"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">
                  {locale === "ar" ? "الموظف" : "Employee"}
                </Label>
                <Select
                  value={newEmployeeId}
                  onChange={(e) => setNewEmployeeId(e.target.value)}
                >
                  {employees
                    .filter((e) => e.is_active)
                    .map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">
                {locale === "ar" ? "سبب التعديل (اختياري)" : "Reason (optional)"}
              </Label>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRescheduleMode(false)}
              >
                {locale === "ar" ? "إلغاء" : "Cancel"}
              </Button>
              <Button type="submit" size="sm" disabled={busy}>
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{locale === "ar" ? "حفظ الموعد الجديد" : "Save"}</span>
              </Button>
            </div>
          </form>
        )}

        {/* Status transitions */}
        {nextStatuses.length > 0 && !rescheduleMode && (
          <div className="space-y-3 border-t border-border pt-4">
            <div className="space-y-1">
              <Label className="text-xs">
                {locale === "ar"
                  ? "سبب التغيير أو الإلغاء (اختياري)"
                  : "Reason / Note (optional)"}
              </Label>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  locale === "ar"
                    ? "مثال: بناءً على طلب العميل"
                    : "e.g., Requested by customer"
                }
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {nextStatuses.map((st) => (
                <Button
                  key={st}
                  type="button"
                  size="sm"
                  variant={st === "cancelled" ? "destructive" : "outline"}
                  disabled={busy}
                  onClick={() => handleStatusChange(st)}
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {locale === "ar" ? "تحويل إلى:" : "Mark as:"}{" "}
                    {BOOKING_STATUS_META[st][locale]}
                  </span>
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* History */}
        <div className="border-t border-border pt-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-foreground">
            <History className="h-4 w-4 text-primary" />
            <span>{locale === "ar" ? "سجل التغييرات والحالة" : "History"}</span>
          </div>

          {loadingHistory ? (
            <div className="flex items-center justify-center py-4 text-xs text-muted-foreground">
              <RefreshCw className="h-4 w-4 animate-spin me-2" />
            </div>
          ) : statusHistory.length === 0 && changeHistory.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {locale === "ar" ? "لا توجد تغييرات مسجلة بعد" : "No history recorded yet"}
            </p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {statusHistory.map((h) => (
                <div
                  key={h.id}
                  className="rounded-lg border border-border bg-muted/20 px-3 py-2 text-xs flex justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold">
                      {h.previous_status
                        ? BOOKING_STATUS_META[h.previous_status][locale]
                        : "-"}{" "}
                      → {BOOKING_STATUS_META[h.new_status][locale]}
                    </span>
                    {h.reason && (
                      <p className="text-muted-foreground mt-0.5">{h.reason}</p>
                    )}
                  </div>
                  <span className="text-muted-foreground whitespace-nowrap">
                    {formatDateLocalized(h.created_at, locale)}
                  </span>
                </div>
              ))}
              {changeHistory.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-teal-200 bg-teal-50/40 px-3 py-2 text-xs flex justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold text-teal-900">
                      {locale === "ar" ? "إعادة جدولة:" : "Rescheduled:"}{" "}
                      <span dir="ltr">
                        {c.previous_date} {c.previous_start_time.slice(0, 5)} →{" "}
                        {c.new_date} {c.new_start_time.slice(0, 5)}
                      </span>
                    </span>
                    <div className="text-muted-foreground mt-0.5">
                      {empMap.get(c.previous_employee_id) ?? ""} →{" "}
                      {empMap.get(c.new_employee_id) ?? ""}
                      {c.reason ? ` · ${c.reason}` : ""}
                    </div>
                  </div>
                  <span className="text-muted-foreground whitespace-nowrap">
                    {formatDateLocalized(c.created_at, locale)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
