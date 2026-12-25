"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  ExternalLink,
  ImageIcon,
  Loader2,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  Sparkles,
  User,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { LanguageSwitcher } from "@/components/language-switcher";
import { getAvailableDates, getAvailableTimeSlots } from "@/lib/booking/availability";
import type {
  Business,
  Employee,
  EmployeeService,
  Locale,
  Service,
  WorkingHour,
} from "@/types/database";

interface BookingConfirmation {
  id: string;
  booking_reference: string;
  management_token: string;
  appointment_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  price_snapshot: number;
  service_name: string;
  employee_name: string;
  business_name: string;
}

const DAY_NAMES = {
  ar: ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

export function PublicBookingFlow({
  business,
  services,
  employees,
  employeeServices,
  workingHours,
  currency,
  allowAutoAssign,
  announcementText = "",
  announcementEnabled = false,
  locale,
  switchLangLabel,
  demoMode = false,
}: {
  business: Business;
  services: Service[];
  employees: Employee[];
  employeeServices: EmployeeService[];
  workingHours: WorkingHour[];
  currency: string;
  allowAutoAssign: boolean;
  announcementText?: string;
  announcementEnabled?: boolean;
  locale: Locale;
  switchLangLabel: string;
  demoMode?: boolean;
}) {
  const [step, setStep] = React.useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [selectedService, setSelectedService] = React.useState<Service | null>(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState<string>("");
  const [selectedDate, setSelectedDate] = React.useState<string>("");
  const [selectedTime, setSelectedTime] = React.useState<string>("");

  const [customerName, setCustomerName] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [customerEmail, setCustomerEmail] = React.useState("");
  const [notes, setNotes] = React.useState("");

  const [availableDates, setAvailableDates] = React.useState<string[]>([]);
  const [loadingDates, setLoadingDates] = React.useState(false);
  const [availableSlots, setAvailableSlots] = React.useState<
    Array<{ time: string; employeeId: string }>
  >([]);
  const [loadingSlots, setLoadingSlots] = React.useState(false);

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmation, setConfirmation] = React.useState<BookingConfirmation | null>(
    null
  );
  const [demoBookings, setDemoBookings] = React.useState<
    Array<{
      employee_id: string;
      appointment_date: string;
      start_time: string;
      end_time: string;
      status: "confirmed";
    }>
  >([]);

  const eligibleEmployees = React.useMemo(() => {
    if (!selectedService) return [];
    const assignedIds = new Set(
      employeeServices
        .filter((es) => es.service_id === selectedService.id)
        .map((es) => es.employee_id)
    );
    return employees.filter((e) => assignedIds.has(e.id));
  }, [selectedService, employees, employeeServices]);

  const selectedEmployeeObj = React.useMemo(() => {
    if (!selectedEmployeeId || selectedEmployeeId === "auto") return null;
    return employees.find((e) => e.id === selectedEmployeeId) ?? null;
  }, [selectedEmployeeId, employees]);

  const fetchDates = React.useCallback(
    async (serviceId: string, employeeId: string) => {
      setLoadingDates(true);
      setError(null);
      if (demoMode) {
        const empIds =
          employeeId === "auto" ? employees.map((e) => e.id) : [employeeId];
        const svc = services.find((s) => s.id === serviceId);
        const dates = getAvailableDates({
          employeeIds: empIds,
          serviceDurationMinutes: svc?.duration_minutes ?? 30,
          slotIntervalMinutes: 30,
          bufferMinutes: 0,
          leadTimeMinutes: 0,
          maxAdvanceDays: 14,
          workingHours,
          blockedSlots: [],
          existingBookings: demoBookings,
        });
        setAvailableDates(dates);
        setLoadingDates(false);
        return;
      }
      try {
        const res = await fetch(
          `/api/public/businesses/${business.slug}/availability?serviceId=${serviceId}&employeeId=${employeeId}`
        );
        const data = await res.json();
        setAvailableDates(data.availableDates ?? []);
      } catch {
        setAvailableDates([]);
      } finally {
        setLoadingDates(false);
      }
    },
    [business.slug, demoBookings, demoMode, employees, services, workingHours]
  );

  const fetchSlots = React.useCallback(
    async (serviceId: string, employeeId: string, dateStr: string) => {
      setLoadingSlots(true);
      setError(null);
      if (demoMode) {
        const empId =
          employeeId === "auto" ? employees[0]?.id || "" : employeeId;
        const svc = services.find((s) => s.id === serviceId);
        const times = getAvailableTimeSlots({
          dateStr,
          employeeId: empId,
          serviceDurationMinutes: svc?.duration_minutes ?? 30,
          slotIntervalMinutes: 30,
          bufferMinutes: 0,
          leadTimeMinutes: 0,
          maxAdvanceDays: 14,
          workingHours,
          blockedSlots: [],
          existingBookings: demoBookings,
        });
        setAvailableSlots(times.map((time) => ({ time, employeeId: empId })));
        setLoadingSlots(false);
        return;
      }
      try {
        const res = await fetch(
          `/api/public/businesses/${business.slug}/availability?serviceId=${serviceId}&employeeId=${employeeId}&date=${dateStr}`
        );
        const data = await res.json();
        setAvailableSlots(data.slots ?? []);
      } catch {
        setAvailableSlots([]);
      } finally {
        setLoadingSlots(false);
      }
    },
    [business.slug, demoBookings, demoMode, employees, services, workingHours]
  );

  const handleSelectService = (svc: Service) => {
    setSelectedService(svc);
    setSelectedEmployeeId("");
    setSelectedDate("");
    setSelectedTime("");
    setStep(2);
  };

  const handleSelectEmployee = (empId: string) => {
    if (!selectedService) return;
    setSelectedEmployeeId(empId);
    setSelectedDate("");
    setSelectedTime("");
    setStep(3);
    fetchDates(selectedService.id, empId);
  };

  const handleSelectDate = (dateStr: string) => {
    if (!selectedService || !selectedEmployeeId) return;
    setSelectedDate(dateStr);
    setSelectedTime("");
    setStep(4);
    fetchSlots(selectedService.id, selectedEmployeeId, dateStr);
  };

  const handleSelectTime = (timeStr: string) => {
    setSelectedTime(timeStr);
    setStep(5);
  };

  const handleConfirmBooking = async () => {
    if (!selectedService || !selectedEmployeeId || !selectedDate || !selectedTime) return;
    setSubmitting(true);
    setError(null);

    if (demoMode) {
      const empId =
        selectedEmployeeId === "auto"
          ? employees[0]?.id || ""
          : selectedEmployeeId;
      const [h, m] = selectedTime.split(":").map(Number);
      const endMins = h * 60 + m + selectedService.duration_minutes;
      const endTime = `${String(Math.floor(endMins / 60)).padStart(2, "0")}:${String(
        endMins % 60
      ).padStart(2, "0")}`;

      const hasConflict = demoBookings.some(
        (b) =>
          b.employee_id === empId &&
          b.appointment_date === selectedDate &&
          b.start_time === selectedTime
      );
      if (hasConflict) {
        setError(
          locale === "ar"
            ? "عذراً، تم حجز هذا الموعد بالفعل. يرجى اختيار وقت آخر."
            : "Sorry, this slot is already booked. Please choose another time."
        );
        setSubmitting(false);
        return;
      }

      setDemoBookings((prev) => [
        ...prev,
        {
          employee_id: empId,
          appointment_date: selectedDate,
          start_time: selectedTime,
          end_time: endTime,
          status: "confirmed",
        },
      ]);

      setConfirmation({
        id: `demo-confirm-${Date.now()}`,
        booking_reference: "MWD-DEMO99",
        management_token: "demo-token",
        appointment_date: selectedDate,
        start_time: selectedTime,
        end_time: endTime,
        duration_minutes: selectedService.duration_minutes,
        price_snapshot: selectedService.price,
        service_name: selectedService.name,
        employee_name: selectedEmployeeObj?.name ?? employees[0]?.name ?? "",
        business_name: business.name,
      });
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch(`/api/public/businesses/${business.slug}/book`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: selectedService.id,
          employeeId: selectedEmployeeId,
          appointmentDate: selectedDate,
          startTime: selectedTime,
          customerName,
          customerPhone,
          customerEmail,
          notes,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "تعذر إتمام الحجز");
        if (res.status === 409) {
          // Refresh slots immediately on concurrent booking conflict
          fetchSlots(selectedService.id, selectedEmployeeId, selectedDate);
        }
        setSubmitting(false);
        return;
      }

      setConfirmation(data.booking);
    } catch {
      setError(
        locale === "ar" ? "حدث خطأ في الاتصال، يرجى المحاولة مرة أخرى" : "Network error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const BackIcon = locale === "ar" ? ArrowRight : ArrowLeft;
  const stepLabels =
    locale === "ar"
      ? ["الخدمة", "الموظف", "التاريخ", "الوقت", "البيانات", "التأكيد"]
      : ["Service", "Staff", "Date", "Time", "Details", "Confirm"];

  if (confirmation) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b border-border bg-white px-4 py-3.5 flex items-center justify-between">
          <span className="font-extrabold text-primary">{business.name}</span>
          <LanguageSwitcher locale={locale} label={switchLangLabel} />
        </header>

        <main className="mx-auto max-w-lg p-4 py-10">
          <Card className="shadow-lg border-emerald-200">
            <CardHeader className="text-center space-y-3">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 animate-bounce">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <CardTitle className="text-2xl text-emerald-900">
                {locale === "ar" ? "تم تأكيد حجزك بنجاح!" : "Booking Confirmed!"}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {locale === "ar" ? "رقم المرجع:" : "Booking Reference:"}{" "}
                <span className="font-mono font-extrabold text-primary" dir="ltr">
                  {confirmation.booking_reference}
                </span>
              </p>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {locale === "ar" ? "المنشأة" : "Business"}
                  </span>
                  <span className="font-bold">{confirmation.business_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {locale === "ar" ? "الخدمة" : "Service"}
                  </span>
                  <span className="font-bold">{confirmation.service_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {locale === "ar" ? "المختص" : "Specialist"}
                  </span>
                  <span className="font-bold">{confirmation.employee_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {locale === "ar" ? "التاريخ" : "Date"}
                  </span>
                  <span className="font-bold" dir="ltr">
                    {confirmation.appointment_date}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {locale === "ar" ? "الوقت" : "Time"}
                  </span>
                  <span className="font-bold" dir="ltr">
                    {confirmation.start_time.slice(0, 5)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {locale === "ar" ? "السعر" : "Price"}
                  </span>
                  <span className="font-bold text-primary">
                    {confirmation.price_snapshot} {currency}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                {(() => {
                  const waBase =
                    business.owner_whatsapp_link ||
                    (business.whatsapp_number
                      ? `https://wa.me/${business.whatsapp_number.replace(/\D/g, "")}`
                      : "");
                  if (!waBase) return null;
                  const waMsg = encodeURIComponent(
                    `مرحباً، أؤكد حجزي رقم ${confirmation.booking_reference} لدى ${confirmation.business_name}\nالخدمة: ${confirmation.service_name}\nالمختص: ${confirmation.employee_name}\nالتاريخ: ${confirmation.appointment_date}\nالوقت: ${confirmation.start_time.slice(0, 5)}`
                  );
                  return (
                    <a
                      href={`${waBase}?text=${waMsg}`}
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
                            ? "تأكيد الحجز والحضور عبر واتساب"
                            : "Confirm Appointment via WhatsApp"}
                        </span>
                      </Button>
                    </a>
                  );
                })()}
                <Link
                  href={`/booking/${confirmation.management_token}`}
                  className="block"
                >
                  <Button className="w-full" variant="secondary">
                    <ExternalLink className="h-4 w-4" />
                    <span>
                      {locale === "ar"
                        ? "إدارة الموعد (تعديل أو إلغاء)"
                        : "Manage Booking (Reschedule / Cancel)"}
                    </span>
                  </Button>
                </Link>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setConfirmation(null);
                    setStep(1);
                    setSelectedService(null);
                    setSelectedEmployeeId("");
                    setSelectedDate("");
                    setSelectedTime("");
                  }}
                >
                  {locale === "ar" ? "حجز موعد آخر" : "Book Another Appointment"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-14">
      {announcementEnabled && announcementText.trim() && (
        <div
          role="alert"
          className="border-b border-amber-300 bg-amber-50 px-4 py-3 text-amber-950"
        >
          <div className="mx-auto max-w-4xl flex items-start justify-center gap-2.5 text-sm font-semibold">
            <Megaphone className="h-4 w-4 mt-0.5 shrink-0 text-amber-700" />
            <p className="leading-relaxed text-center">{announcementText.trim()}</p>
          </div>
        </div>
      )}

      {/* Cover & Business Header */}
      <div className="bg-gradient-to-br from-emerald-950 via-teal-950 to-emerald-900 text-white">
        <div className="mx-auto max-w-4xl px-4 py-3 flex items-center justify-between">
          <span className="text-xs font-bold tracking-wider text-emerald-300">
            MAWID · موعد
          </span>
          <LanguageSwitcher locale={locale} label={switchLangLabel} />
        </div>

        {business.cover_url && (
          <div className="mx-auto max-w-4xl px-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={business.cover_url}
              alt={business.name}
              className="h-36 sm:h-48 w-full rounded-2xl object-cover border border-white/10"
            />
          </div>
        )}

        <div className="mx-auto max-w-4xl px-4 py-6 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="h-16 w-16 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center overflow-hidden shrink-0">
            {business.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={business.logo_url}
                alt={business.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <CalendarCheck2 className="h-8 w-8 text-emerald-300" />
            )}
          </div>
          <div className="space-y-1 flex-1">
            <h1 className="text-2xl font-extrabold">{business.name}</h1>
            {business.description && (
              <p className="text-sm text-emerald-100/85 line-clamp-2">
                {business.description}
              </p>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-emerald-200 pt-1">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {business.city}
                {business.address ? ` - ${business.address}` : ""}
              </span>
              <span className="inline-flex items-center gap-1" dir="ltr">
                <Phone className="h-3.5 w-3.5" />
                {business.phone}
              </span>
              {business.google_maps_url && (
                <a
                  href={business.google_maps_url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-white"
                >
                  {locale === "ar" ? "الموقع على الخريطة" : "View Map"}
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Progress Stepper */}
      <div className="mx-auto max-w-4xl px-4 -mt-3">
        <Card className="shadow-sm">
          <CardContent className="p-3 overflow-x-auto">
            <div className="flex items-center justify-between gap-2 min-w-[460px]">
              {stepLabels.map((lbl, idx) => {
                const sNum = (idx + 1) as 1 | 2 | 3 | 4 | 5 | 6;
                const active = step === sNum;
                const done = step > sNum;
                return (
                  <div
                    key={lbl}
                    className={`flex items-center gap-1.5 text-xs font-semibold ${
                      active
                        ? "text-primary"
                        : done
                          ? "text-emerald-700"
                          : "text-muted-foreground"
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                        active
                          ? "bg-primary text-white"
                          : done
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {sNum}
                    </span>
                    <span>{lbl}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      <main className="mx-auto max-w-4xl px-4 mt-6 space-y-6">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step > 1 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setStep((step - 1) as 1 | 2 | 3 | 4 | 5)}
          >
            <BackIcon className="h-4 w-4" />
            <span>{locale === "ar" ? "رجوع للخطوة السابقة" : "Back"}</span>
          </Button>
        )}

        {/* STEP 1: Select Service */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold">
              {locale === "ar" ? "1. اختر الخدمة" : "1. Select a Service"}
            </h2>
            {services.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-sm text-muted-foreground">
                  {locale === "ar"
                    ? "لا توجد خدمات متاحة للحجز حالياً"
                    : "No services currently available"}
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {services.map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => handleSelectService(svc)}
                    className="text-start rounded-xl border border-border bg-white p-4 hover:border-primary hover:shadow-sm transition-all cursor-pointer flex gap-3.5"
                  >
                    <div className="h-16 w-16 rounded-xl bg-muted/60 flex items-center justify-center overflow-hidden shrink-0">
                      {svc.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={svc.image_url}
                          alt={svc.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="h-6 w-6 text-muted-foreground/50" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="font-bold text-foreground">{svc.name}</div>
                      {svc.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {svc.description}
                        </p>
                      )}
                      <div className="flex items-center gap-3 text-xs font-bold text-primary pt-1">
                        <span>
                          {svc.price} {currency}
                        </span>
                        <span className="text-muted-foreground font-medium">
                          {svc.duration_minutes} {locale === "ar" ? "دقيقة" : "min"}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Select Employee */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold">
              {locale === "ar" ? "2. اختر المختص" : "2. Select Specialist"}
            </h2>
            {eligibleEmployees.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  {locale === "ar"
                    ? "لا يوجد موظفون متاحون لهذه الخدمة حالياً"
                    : "No specialists available for this service"}
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {allowAutoAssign && (
                  <button
                    type="button"
                    onClick={() => handleSelectEmployee("auto")}
                    className="text-start rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 hover:border-primary transition-all cursor-pointer flex items-center gap-3"
                  >
                    <div className="h-12 w-12 rounded-full bg-primary text-white flex items-center justify-center shrink-0">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-bold text-primary">
                        {locale === "ar" ? "أي مختص متاح (تلقائي)" : "Any Available (Auto)"}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {locale === "ar"
                          ? "تعيين أقرب موعد متاح تلقائياً"
                          : "Automatically assign the first available specialist"}
                      </p>
                    </div>
                  </button>
                )}

                {eligibleEmployees.map((emp) => (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => handleSelectEmployee(emp.id)}
                    className="text-start rounded-xl border border-border bg-white p-4 hover:border-primary transition-all cursor-pointer flex items-center gap-3"
                  >
                    <div className="h-12 w-12 rounded-full bg-emerald-100 flex items-center justify-center overflow-hidden shrink-0">
                      {emp.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={emp.avatar_url}
                          alt={emp.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User className="h-6 w-6 text-primary" />
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-foreground">{emp.name}</div>
                      <p className="text-xs text-muted-foreground">
                        {emp.job_title}
                        {emp.specialty ? ` · ${emp.specialty}` : ""}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Select Date */}
        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold">
              {locale === "ar" ? "3. اختر التاريخ" : "3. Select Date"}
            </h2>
            {loadingDates ? (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="h-16 rounded-xl bg-muted animate-pulse" />
                ))}
              </div>
            ) : availableDates.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  {locale === "ar"
                    ? "لا توجد تواريخ متاحة خلال الفترة القادمة"
                    : "No available dates"}
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {availableDates.map((dStr) => {
                  const d = new Date(`${dStr}T00:00:00Z`);
                  const dayLabel = DAY_NAMES[locale][d.getUTCDay()];
                  return (
                    <button
                      key={dStr}
                      type="button"
                      onClick={() => handleSelectDate(dStr)}
                      className="rounded-xl border border-border bg-white p-3 text-center hover:border-primary hover:bg-emerald-50/40 transition-all cursor-pointer"
                    >
                      <div className="text-xs text-muted-foreground">{dayLabel}</div>
                      <div className="font-bold text-sm mt-0.5" dir="ltr">
                        {dStr.slice(5)}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 4: Select Time */}
        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold">
              {locale === "ar" ? "4. اختر الوقت المتاح" : "4. Select Time"}
            </h2>
            {loadingSlots ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-11 rounded-xl bg-muted animate-pulse" />
                ))}
              </div>
            ) : availableSlots.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  {locale === "ar"
                    ? "لا توجد أوقات متاحة في هذا التاريخ"
                    : "No time slots available on this date"}
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {availableSlots.map((slot) => (
                  <button
                    key={slot.time}
                    type="button"
                    onClick={() => handleSelectTime(slot.time)}
                    className="rounded-xl border border-border bg-white py-2.5 px-3 text-sm font-bold hover:border-primary hover:bg-primary hover:text-white transition-all cursor-pointer"
                    dir="ltr"
                  >
                    {slot.time}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 5: Customer Information */}
        {step === 5 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {locale === "ar" ? "5. بيانات العميل" : "5. Your Details"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setStep(6);
                }}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <Label>{locale === "ar" ? "الاسم الكامل" : "Full Name"}</Label>
                  <Input
                    required
                    minLength={2}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{locale === "ar" ? "رقم الجوال" : "Mobile Number"}</Label>
                  <Input
                    required
                    minLength={6}
                    dir="ltr"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="05XXXXXXXX"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    {locale === "ar"
                      ? "البريد الإلكتروني (اختياري)"
                      : "Email (Optional)"}
                  </Label>
                  <Input
                    type="email"
                    dir="ltr"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    {locale === "ar" ? "ملاحظات (اختياري)" : "Notes (Optional)"}
                  </Label>
                  <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
                </div>
                <Button type="submit" className="w-full" size="lg">
                  {locale === "ar" ? "مراجعة وتأكيد الحجز" : "Review Booking"}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* STEP 6: Summary & Confirmation */}
        {step === 6 && selectedService && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {locale === "ar" ? "6. ملخص وتأكيد الحجز" : "6. Confirm Booking"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {locale === "ar" ? "الخدمة" : "Service"}
                  </span>
                  <span className="font-bold">{selectedService.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {locale === "ar" ? "المختص" : "Specialist"}
                  </span>
                  <span className="font-bold">
                    {selectedEmployeeObj
                      ? selectedEmployeeObj.name
                      : locale === "ar"
                        ? "تعيين تلقائي"
                        : "Auto-assigned"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {locale === "ar" ? "التاريخ والوقت" : "Date & Time"}
                  </span>
                  <span className="font-bold" dir="ltr">
                    {selectedDate} · {selectedTime}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {locale === "ar" ? "المدة" : "Duration"}
                  </span>
                  <span className="font-bold">
                    {selectedService.duration_minutes}{" "}
                    {locale === "ar" ? "دقيقة" : "min"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {locale === "ar" ? "السعر" : "Price"}
                  </span>
                  <span className="font-bold text-primary">
                    {selectedService.price} {currency}
                  </span>
                </div>
                <div className="border-t border-border pt-2 flex justify-between">
                  <span className="text-muted-foreground">
                    {locale === "ar" ? "العميل" : "Customer"}
                  </span>
                  <span className="font-bold">
                    {customerName} ({customerPhone})
                  </span>
                </div>
              </div>

              <Button
                type="button"
                className="w-full"
                size="lg"
                disabled={submitting}
                onClick={handleConfirmBooking}
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{locale === "ar" ? "تأكيد الحجز الآن" : "Confirm Booking"}</span>
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Business Working Hours Footer Info */}
        {workingHours.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2 text-muted-foreground">
                <Clock className="h-4 w-4 text-primary" />
                <span>{locale === "ar" ? "ساعات العمل" : "Working Hours"}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {workingHours.map((wh) => (
                <div
                  key={wh.id}
                  className="rounded-lg border border-border px-2.5 py-2 flex items-center justify-between"
                >
                  <span className="font-semibold">
                    {DAY_NAMES[locale][wh.day_of_week]}
                  </span>
                  {wh.is_closed ? (
                    <Badge variant="neutral">
                      {locale === "ar" ? "مغلق" : "Closed"}
                    </Badge>
                  ) : (
                    <span dir="ltr" className="text-muted-foreground">
                      {wh.start_time?.slice(0, 5)}-{wh.end_time?.slice(0, 5)}
                    </span>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
