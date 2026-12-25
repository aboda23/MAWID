"use client";

import * as React from "react";
import {
  AlertCircle,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { BOOKING_STATUS_META } from "@/lib/booking/management";
import { formatDateLocalized } from "@/lib/utils";
import type { BookingStatus, Locale } from "@/types/database";

export function BookingManagementClient({
  token,
  initialBooking,
  business,
  serviceName,
  employeeName,
  currency,
  cancellationDeadlineHours,
  rescheduleDeadlineHours,
  locale,
  demoMode = false,
}: {
  token: string;
  initialBooking: {
    service_id: string;
    employee_id: string;
    booking_reference: string | null;
    customer_name: string;
    appointment_date: string;
    start_time: string;
    end_time: string;
    duration_minutes: number;
    price_snapshot: number;
    status: BookingStatus;
    customer_confirmed_at: string | null;
    cancellation_reason: string;
  };
  business: {
    name: string;
    slug: string;
    city: string;
    address: string;
    phone: string;
    logo_url: string | null;
    owner_whatsapp_link: string;
  };
  serviceName: string;
  employeeName: string;
  currency: string;
  cancellationDeadlineHours: number;
  rescheduleDeadlineHours: number;
  locale: Locale;
  demoMode?: boolean;
}) {
  const [booking, setBooking] = React.useState(initialBooking);
  const [rescheduleOpen, setRescheduleOpen] = React.useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = React.useState(false);
  const [cancelReason, setCancelReason] = React.useState("");

  const [availableDates, setAvailableDates] = React.useState<string[]>([]);
  const [loadingDates, setLoadingDates] = React.useState(false);
  const [selectedDate, setSelectedDate] = React.useState("");
  const [availableSlots, setAvailableSlots] = React.useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = React.useState(false);
  const [selectedSlot, setSelectedSlot] = React.useState("");

  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  const statusMeta = BOOKING_STATUS_META[booking.status] ?? BOOKING_STATUS_META.confirmed;
  const canModify = booking.status !== "cancelled" && booking.status !== "completed";

  const openReschedule = async () => {
    setRescheduleOpen(true);
    setCancelConfirmOpen(false);
    setError(null);
    setSuccess(null);
    setSelectedDate("");
    setSelectedSlot("");
    setAvailableSlots([]);
    setLoadingDates(true);
    try {
      const res = await fetch(
        `/api/public/businesses/${business.slug}/availability?serviceId=${booking.service_id}&employeeId=${booking.employee_id}`
      );
      const data = await res.json();
      setAvailableDates(data.availableDates ?? []);
    } finally {
      setLoadingDates(false);
    }
  };

  const handleSelectDate = async (dateStr: string) => {
    setSelectedDate(dateStr);
    setSelectedSlot("");
    setLoadingSlots(true);
    try {
      const res = await fetch(
        `/api/public/businesses/${business.slug}/availability?serviceId=${booking.service_id}&employeeId=${booking.employee_id}&date=${dateStr}`
      );
      const data = await res.json();
      setAvailableSlots((data.slots ?? []).map((s: { time: string }) => s.time));
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleConfirmAttendance = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    if (demoMode) {
      const confirmedAt = new Date().toISOString();
      setBooking((prev) => ({ ...prev, customer_confirmed_at: confirmedAt }));
      setSuccess(
        locale === "ar"
          ? "تم تأكيد حضورك للموعد بنجاح (وضع تجريبي)!"
          : "Your attendance has been confirmed (demo)!"
      );
      setBusy(false);
      return;
    }
    try {
      const res = await fetch(`/api/public/bookings/${token}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm_attendance" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Action failed");
        return;
      }
      setBooking((prev) => ({
        ...prev,
        customer_confirmed_at: data.booking.customer_confirmed_at,
      }));
      setSuccess(
        locale === "ar"
          ? "تم تأكيد حضورك للموعد بنجاح!"
          : "Your attendance has been confirmed!"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRescheduleSubmit = async () => {
    if (!selectedDate || !selectedSlot) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/public/bookings/${token}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reschedule",
          appointmentDate: selectedDate,
          startTime: selectedSlot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Reschedule failed");
        if (res.status === 409) {
          handleSelectDate(selectedDate);
        }
        return;
      }
      setBooking((prev) => ({
        ...prev,
        appointment_date: data.booking.appointment_date,
        start_time: data.booking.start_time,
        end_time: data.booking.end_time,
        status: data.booking.status,
      }));
      setRescheduleOpen(false);
      setSuccess(
        locale === "ar"
          ? "تمت إعادة جدولة موعدك وتحديث التذكيرات بنجاح!"
          : "Appointment rescheduled successfully!"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCancelSubmit = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    if (demoMode) {
      setBooking((prev) => ({
        ...prev,
        status: "cancelled",
        cancellation_reason: cancelReason,
      }));
      setCancelConfirmOpen(false);
      setSuccess(
        locale === "ar"
          ? "تم إلغاء الموعد بنجاح (وضع تجريبي)."
          : "Appointment cancelled (demo)."
      );
      setBusy(false);
      return;
    }
    try {
      const res = await fetch(`/api/public/bookings/${token}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel", reason: cancelReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Cancellation failed");
        return;
      }
      setBooking((prev) => ({
        ...prev,
        status: "cancelled",
        cancellation_reason: cancelReason,
      }));
      setCancelConfirmOpen(false);
      setSuccess(
        locale === "ar"
          ? "تم إلغاء الموعد وإيقاف التذكيرات القادمة."
          : "Appointment cancelled and future reminders stopped."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="w-full max-w-lg shadow-xl border-border">
      <CardHeader className="text-center space-y-2 pb-3">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-primary overflow-hidden">
          {business.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={business.logo_url}
              alt={business.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <CalendarCheck2 className="h-7 w-7" />
          )}
        </div>
        <CardTitle className="text-xl font-extrabold">{business.name}</CardTitle>
        <p className="text-xs text-muted-foreground inline-flex items-center justify-center gap-1">
          <MapPin className="h-3.5 w-3.5" />
          <span>
            {business.city}
            {business.address ? ` - ${business.address}` : ""}
          </span>
        </p>
        {booking.booking_reference && (
          <p className="text-xs font-mono font-bold text-primary" dir="ltr">
            {booking.booking_reference}
          </p>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{success}</span>
          </div>
        )}

        {/* Booking Details Summary */}
        <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2.5 text-sm">
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">
              {locale === "ar" ? "حالة الموعد" : "Status"}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
            >
              {statusMeta[locale]}
            </span>
          </div>
          {booking.customer_confirmed_at && (
            <div className="flex justify-between items-center text-xs bg-emerald-50/80 border border-emerald-200 rounded-lg px-2.5 py-1.5 text-emerald-900">
              <span className="inline-flex items-center gap-1 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5" />
                {locale === "ar" ? "تم تأكيد الحضور" : "Attendance Confirmed"}
              </span>
              <span>{formatDateLocalized(booking.customer_confirmed_at, locale)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              {locale === "ar" ? "العميل" : "Customer"}
            </span>
            <span className="font-bold">{booking.customer_name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              {locale === "ar" ? "الخدمة" : "Service"}
            </span>
            <span className="font-bold">{serviceName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              {locale === "ar" ? "المختص" : "Specialist"}
            </span>
            <span className="font-bold">{employeeName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              {locale === "ar" ? "التاريخ والوقت" : "Date & Time"}
            </span>
            <span className="font-bold" dir="ltr">
              {booking.appointment_date} · {booking.start_time.slice(0, 5)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              {locale === "ar" ? "المدة والسعر" : "Duration & Price"}
            </span>
            <span className="font-bold text-primary">
              {booking.duration_minutes} {locale === "ar" ? "د" : "m"} ·{" "}
              {booking.price_snapshot} {currency}
            </span>
          </div>
        </div>

        {/* Policy notice */}
        {canModify && (
          <p className="text-[11px] text-muted-foreground text-center">
            {locale === "ar"
              ? `يمكن الإلغاء قبل ${cancellationDeadlineHours} ساعة وإعادة الجدولة قبل ${rescheduleDeadlineHours} ساعة من الموعد.`
              : `Cancel up to ${cancellationDeadlineHours}h and reschedule up to ${rescheduleDeadlineHours}h before the appointment.`}
          </p>
        )}

        {/* Primary customer actions */}
        {canModify && !rescheduleOpen && !cancelConfirmOpen && (
          <div className="space-y-2.5">
            {business.owner_whatsapp_link && (
              <a
                href={`${business.owner_whatsapp_link}?text=${encodeURIComponent(
                  `مرحباً، أؤكد حضوري للموعد رقم ${booking.booking_reference || ""} يوم ${booking.appointment_date} الساعة ${booking.start_time.slice(0, 5)} (${serviceName}).`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="block"
              >
                <Button
                  type="button"
                  size="lg"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md"
                >
                  <MessageCircle className="h-5 w-5" />
                  <span>
                    {locale === "ar"
                      ? "تأكيد الحضور عبر واتساب"
                      : "Confirm Attendance via WhatsApp"}
                  </span>
                </Button>
              </a>
            )}
            {!booking.customer_confirmed_at && (
              <Button
                type="button"
                variant="outline"
                className="w-full border-emerald-300 text-emerald-900 hover:bg-emerald-50"
                disabled={busy}
                onClick={handleConfirmAttendance}
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                <span>
                  {locale === "ar"
                    ? "تأكيد الحضور داخل الموقع"
                    : "Confirm Attendance on Site"}
                </span>
              </Button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={openReschedule}
              >
                <CalendarClock className="h-4 w-4" />
                <span>{locale === "ar" ? "تغيير الموعد" : "Reschedule"}</span>
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={busy}
                onClick={() => {
                  setCancelConfirmOpen(true);
                  setRescheduleOpen(false);
                  setError(null);
                }}
              >
                <XCircle className="h-4 w-4" />
                <span>{locale === "ar" ? "إلغاء الموعد" : "Cancel"}</span>
              </Button>
            </div>
          </div>
        )}

        {/* Live Slot Reschedule Flow */}
        {rescheduleOpen && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
            <div className="text-sm font-bold text-emerald-950">
              {locale === "ar" ? "اختر موعداً جديداً متاحاً" : "Choose a New Available Slot"}
            </div>
            {loadingDates ? (
              <div className="py-4 text-center text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin inline me-1" />
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {availableDates.slice(0, 14).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleSelectDate(d)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                      selectedDate === d
                        ? "border-primary bg-primary text-white"
                        : "border-border bg-white"
                    }`}
                    dir="ltr"
                  >
                    {d.slice(5)}
                  </button>
                ))}
              </div>
            )}

            {selectedDate && (
              <div className="space-y-2 pt-2">
                <div className="text-xs font-semibold text-muted-foreground">
                  {locale === "ar" ? "الأوقات المتاحة:" : "Available Times:"}
                </div>
                {loadingSlots ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                ) : availableSlots.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {locale === "ar" ? "لا توجد أوقات متاحة" : "No slots available"}
                  </p>
                ) : (
                  <div className="grid grid-cols-4 gap-1.5">
                    {availableSlots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        className={`rounded-lg border py-1.5 text-xs font-bold cursor-pointer ${
                          selectedSlot === slot
                            ? "border-primary bg-primary text-white"
                            : "border-border bg-white"
                        }`}
                        dir="ltr"
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRescheduleOpen(false)}
              >
                {locale === "ar" ? "تراجع" : "Back"}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busy || !selectedDate || !selectedSlot}
                onClick={handleRescheduleSubmit}
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{locale === "ar" ? "تأكيد الموعد الجديد" : "Confirm New Time"}</span>
              </Button>
            </div>
          </div>
        )}

        {/* Cancel confirmation step */}
        {cancelConfirmOpen && (
          <div className="rounded-xl border border-red-200 bg-red-50/50 p-4 space-y-3">
            <p className="text-xs font-bold text-red-800">
              {locale === "ar"
                ? "هل أنت متأكد من رغبتك في إلغاء هذا الموعد؟"
                : "Are you sure you want to cancel this appointment?"}
            </p>
            <div className="space-y-1">
              <Label className="text-xs">
                {locale === "ar" ? "سبب الإلغاء (اختياري)" : "Reason (optional)"}
              </Label>
              <Input
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCancelConfirmOpen(false)}
              >
                {locale === "ar" ? "تراجع" : "Keep Appointment"}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={busy}
                onClick={handleCancelSubmit}
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{locale === "ar" ? "نعم، إلغاء الموعد" : "Yes, Cancel"}</span>
              </Button>
            </div>
          </div>
        )}

        {/* Direct Business Contact */}
        <div className="border-t border-border pt-4 flex flex-wrap gap-2 justify-center">
          {business.owner_whatsapp_link && (
            <a
              href={`${business.owner_whatsapp_link}?text=${encodeURIComponent(
                `مرحباً، أؤكد حضوري للموعد رقم ${booking.booking_reference || ""} يوم ${booking.appointment_date} الساعة ${booking.start_time.slice(0, 5)} (${serviceName}).`
              )}`}
              target="_blank"
              rel="noreferrer"
            >
              <Button type="button" variant="outline" size="sm">
                <MessageCircle className="h-4 w-4 text-emerald-600" />
                <span>
                  {locale === "ar" ? "تأكيد الحضور عبر واتساب" : "Confirm via WhatsApp"}
                </span>
              </Button>
            </a>
          )}
          <a href={`tel:${business.phone}`}>
            <Button type="button" variant="outline" size="sm">
              <Phone className="h-4 w-4 text-primary" />
              <span dir="ltr">{business.phone}</span>
            </Button>
          </a>
        </div>
      </CardContent>
    </Card>
  );
}
