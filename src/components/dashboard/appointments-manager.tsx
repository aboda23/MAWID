"use client";

import * as React from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  List,
  Search,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { AppointmentDetailsModal } from "@/components/dashboard/appointment-details-modal";
import { BOOKING_STATUS_META } from "@/lib/booking/management";
import type { Booking, Employee, Locale, Service } from "@/types/database";

type ViewMode = "list" | "day" | "week" | "month";
type QuickTab =
  | "today"
  | "upcoming"
  | "past"
  | "completed"
  | "cancelled"
  | "no_show"
  | "all";

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function getWeekStart(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - d.getUTCDay()); // Sunday
  return d.toISOString().slice(0, 10);
}

function getMonthGrid(dateStr: string): string[] {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  const firstDay = new Date(Date.UTC(year, month, 1));
  const lastDay = new Date(Date.UTC(year, month + 1, 0));
  const days: string[] = [];
  for (let i = 1; i <= lastDay.getUTCDate(); i++) {
    days.push(new Date(Date.UTC(year, month, i)).toISOString().slice(0, 10));
  }
  const leadingPad = firstDay.getUTCDay();
  const result: string[] = [];
  for (let p = leadingPad; p > 0; p--) {
    result.push("");
  }
  return result.concat(days);
}

const DAY_NAMES = {
  ar: ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

export function AppointmentsManager({
  initialBookings,
  services,
  employees,
  currency,
  todayStr,
  locale,
}: {
  initialBookings: Booking[];
  services: Service[];
  employees: Employee[];
  currency: string;
  todayStr: string;
  locale: Locale;
}) {
  const [bookings, setBookings] = React.useState<Booking[]>(initialBookings);
  const [view, setView] = React.useState<ViewMode>("list");
  const [tab, setTab] = React.useState<QuickTab>("today");
  const [anchorDate, setAnchorDate] = React.useState(todayStr);
  const [employeeFilter, setEmployeeFilter] = React.useState("all");
  const [serviceFilter, setServiceFilter] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [selectedBooking, setSelectedBooking] = React.useState<Booking | null>(null);

  const svcMap = React.useMemo(
    () => new Map(services.map((s) => [s.id, s.name])),
    [services]
  );
  const empMap = React.useMemo(
    () => new Map(employees.map((e) => [e.id, e.name])),
    [employees]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings
      .filter((b) => {
        if (employeeFilter !== "all" && b.employee_id !== employeeFilter) return false;
        if (serviceFilter !== "all" && b.service_id !== serviceFilter) return false;
        if (q) {
          const hit =
            b.customer_name.toLowerCase().includes(q) ||
            b.customer_phone.toLowerCase().includes(q) ||
            (b.booking_reference ?? "").toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (view === "list") {
          if (tab === "today") return b.appointment_date === todayStr;
          if (tab === "upcoming")
            return (
              b.appointment_date >= todayStr &&
              b.status !== "cancelled" &&
              b.status !== "completed" &&
              b.status !== "no_show"
            );
          if (tab === "past") return b.appointment_date < todayStr;
          if (tab === "completed") return b.status === "completed";
          if (tab === "cancelled") return b.status === "cancelled";
          if (tab === "no_show") return b.status === "no_show";
        }
        return true;
      })
      .sort((a, b) => {
        const dc = a.appointment_date.localeCompare(b.appointment_date);
        return dc !== 0 ? dc : a.start_time.localeCompare(b.start_time);
      });
  }, [bookings, employeeFilter, serviceFilter, search, view, tab, todayStr]);

  const handleUpdated = (updated: Booking) => {
    setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    setSelectedBooking(updated);
  };

  const navigateAnchor = (dir: -1 | 1) => {
    if (view === "day") setAnchorDate(addDays(anchorDate, dir));
    else if (view === "week") setAnchorDate(addDays(anchorDate, dir * 7));
    else if (view === "month") {
      const d = new Date(`${anchorDate}T00:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() + dir);
      setAnchorDate(d.toISOString().slice(0, 10));
    }
  };

  const quickTabs: Array<{ id: QuickTab; label: string }> = [
    { id: "today", label: locale === "ar" ? "اليوم" : "Today" },
    { id: "upcoming", label: locale === "ar" ? "القادمة" : "Upcoming" },
    { id: "past", label: locale === "ar" ? "السابقة" : "Past" },
    { id: "completed", label: locale === "ar" ? "مكتملة" : "Completed" },
    { id: "cancelled", label: locale === "ar" ? "ملغاة" : "Cancelled" },
    { id: "no_show", label: locale === "ar" ? "لم يحضر" : "No-show" },
    { id: "all", label: locale === "ar" ? "الكل" : "All" },
  ];

  const weekStart = getWeekStart(anchorDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const monthCells = getMonthGrid(anchorDate);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-foreground">
            {locale === "ar" ? "إدارة المواعيد والتقويم" : "Appointments & Calendar"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "متابعة وتأكيد وإعادة جدولة وإلغاء مواعيد العملاء"
              : "Manage, confirm, reschedule, and cancel customer bookings"}
          </p>
        </div>

        {/* View switcher */}
        <div className="inline-flex rounded-xl bg-muted/70 p-1 self-start">
          {(
            [
              ["list", locale === "ar" ? "قائمة" : "List", List],
              ["day", locale === "ar" ? "يومي" : "Day", CalendarIcon],
              ["week", locale === "ar" ? "أسبوعي" : "Week", CalendarIcon],
              ["month", locale === "ar" ? "شهري" : "Month", CalendarIcon],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                view === id
                  ? "bg-white text-primary shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-3 start-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                locale === "ar"
                  ? "ابحث بالاسم أو الجوال أو رقم المرجع..."
                  : "Search name, phone, or reference..."
              }
              className="ps-9"
            />
          </div>
          <Select
            value={employeeFilter}
            onChange={(e) => setEmployeeFilter(e.target.value)}
            className="lg:w-48"
          >
            <option value="all">
              {locale === "ar" ? "جميع الموظفين" : "All Employees"}
            </option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
          <Select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="lg:w-48"
          >
            <option value="all">
              {locale === "ar" ? "جميع الخدمات" : "All Services"}
            </option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      {/* Quick tabs for list view */}
      {view === "list" && (
        <div className="flex flex-wrap gap-1.5">
          {quickTabs.map((qt) => (
            <button
              key={qt.id}
              type="button"
              onClick={() => setTab(qt.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                tab === qt.id
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-white text-muted-foreground hover:text-foreground"
              }`}
            >
              {qt.label}
            </button>
          ))}
        </div>
      )}

      {/* Date navigation for calendar views */}
      {view !== "list" && (
        <div className="flex items-center justify-between bg-white border border-border rounded-xl px-4 py-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigateAnchor(-1)}
          >
            <ChevronRight className="h-4 w-4 rtl:rotate-0 ltr:rotate-180" />
          </Button>
          <div className="flex items-center gap-3 text-sm font-bold" dir="ltr">
            <span>{anchorDate}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAnchorDate(todayStr)}
            >
              {locale === "ar" ? "اليوم" : "Today"}
            </Button>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigateAnchor(1)}
          >
            <ChevronLeft className="h-4 w-4 rtl:rotate-0 ltr:rotate-180" />
          </Button>
        </div>
      )}

      {/* LIST VIEW */}
      {view === "list" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold">
                    {locale === "ar" ? "التاريخ والوقت" : "Date & Time"}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {locale === "ar" ? "العميل" : "Customer"}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {locale === "ar" ? "الخدمة" : "Service"}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {locale === "ar" ? "المختص" : "Employee"}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {locale === "ar" ? "السعر" : "Price"}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {locale === "ar" ? "الحالة" : "Status"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-12 text-center text-muted-foreground"
                    >
                      {locale === "ar"
                        ? "لا توجد مواعيد مطابقة للبحث"
                        : "No appointments match your filter"}
                    </td>
                  </tr>
                ) : (
                  filtered.map((b) => {
                    const meta = BOOKING_STATUS_META[b.status];
                    return (
                      <tr
                        key={b.id}
                        onClick={() => setSelectedBooking(b)}
                        className="hover:bg-emerald-50/30 transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3 whitespace-nowrap" dir="ltr">
                          <div className="font-bold">{b.appointment_date}</div>
                          <div className="text-xs text-muted-foreground">
                            {b.start_time.slice(0, 5)} - {b.end_time.slice(0, 5)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-foreground">
                            {b.customer_name}
                          </div>
                          <div className="text-xs text-muted-foreground" dir="ltr">
                            {b.customer_phone}
                          </div>
                        </td>
                        <td className="px-4 py-3">{svcMap.get(b.service_id) ?? "-"}</td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {empMap.get(b.employee_id) ?? "-"}
                        </td>
                        <td className="px-4 py-3 font-semibold text-primary">
                          {b.price_snapshot} {currency}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                            {meta[locale]}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* DAY VIEW */}
      {view === "day" && (
        <div className="space-y-3">
          {filtered.filter((b) => b.appointment_date === anchorDate).length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                {locale === "ar"
                  ? "لا توجد مواعيد في هذا اليوم"
                  : "No appointments on this day"}
              </CardContent>
            </Card>
          ) : (
            filtered
              .filter((b) => b.appointment_date === anchorDate)
              .map((b) => {
                const meta = BOOKING_STATUS_META[b.status];
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBooking(b)}
                    className="w-full text-start rounded-xl border border-border bg-white p-4 hover:border-primary transition-all cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className="rounded-lg bg-muted/60 px-3 py-2 text-xs font-bold text-foreground whitespace-nowrap"
                        dir="ltr"
                      >
                        {b.start_time.slice(0, 5)} - {b.end_time.slice(0, 5)}
                      </div>
                      <div>
                        <div className="font-bold">{b.customer_name}</div>
                        <div className="text-xs text-muted-foreground">
                          {svcMap.get(b.service_id)} · {empMap.get(b.employee_id)}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                    >
                      {meta[locale]}
                    </span>
                  </button>
                );
              })
          )}
        </div>
      )}

      {/* WEEK VIEW */}
      {view === "week" && (
        <div className="grid gap-3 md:grid-cols-7">
          {weekDays.map((dayStr) => {
            const dayBookings = filtered.filter((b) => b.appointment_date === dayStr);
            const dow = new Date(`${dayStr}T00:00:00Z`).getUTCDay();
            const isToday = dayStr === todayStr;
            return (
              <Card
                key={dayStr}
                className={isToday ? "border-primary ring-1 ring-primary/30" : ""}
              >
                <div className="border-b border-border px-3 py-2 bg-muted/30 flex items-center justify-between text-xs">
                  <span className="font-bold">{DAY_NAMES[locale][dow]}</span>
                  <span dir="ltr" className="text-muted-foreground">
                    {dayStr.slice(5)}
                  </span>
                </div>
                <CardContent className="p-2 space-y-1.5 min-h-[120px]">
                  {dayBookings.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground/70 text-center py-6">
                      -
                    </p>
                  ) : (
                    dayBookings.map((b) => {
                      const meta = BOOKING_STATUS_META[b.status];
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setSelectedBooking(b)}
                          className={`w-full text-start rounded-lg border px-2 py-1.5 text-[11px] cursor-pointer hover:opacity-90 ${meta.badgeClass}`}
                        >
                          <div className="font-bold" dir="ltr">
                            {b.start_time.slice(0, 5)}
                          </div>
                          <div className="truncate font-semibold">{b.customer_name}</div>
                        </button>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* MONTH VIEW */}
      {view === "month" && (
        <Card className="overflow-hidden">
          <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center text-xs font-bold py-2">
            {DAY_NAMES[locale].map((name) => (
              <div key={name}>{name}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-border bg-white">
            {monthCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`pad-${idx}`} className="min-h-[82px] bg-muted/20" />;
              }
              const dayBookings = filtered.filter((b) => b.appointment_date === cell);
              return (
                <div
                  key={cell}
                  className={`min-h-[82px] p-1.5 space-y-1 ${
                    cell === todayStr ? "bg-emerald-50/40" : ""
                  }`}
                >
                  <div className="text-[11px] font-bold text-muted-foreground" dir="ltr">
                    {Number(cell.slice(8))}
                  </div>
                  {dayBookings.slice(0, 3).map((b) => {
                    const meta = BOOKING_STATUS_META[b.status];
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBooking(b)}
                        className={`block w-full truncate rounded px-1 py-0.5 text-[10px] font-semibold text-start cursor-pointer ${meta.badgeClass}`}
                      >
                        {b.start_time.slice(0, 5)} {b.customer_name}
                      </button>
                    );
                  })}
                  {dayBookings.length > 3 && (
                    <div className="text-[10px] text-primary font-bold">
                      +{dayBookings.length - 3}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <AppointmentDetailsModal
        booking={selectedBooking}
        services={services}
        employees={employees}
        currency={currency}
        locale={locale}
        onClose={() => setSelectedBooking(null)}
        onUpdated={handleUpdated}
      />
    </div>
  );
}
