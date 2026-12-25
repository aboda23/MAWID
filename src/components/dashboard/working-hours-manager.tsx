"use client";

import * as React from "react";
import { CalendarOff, CheckCircle2, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { BlockedSlot, Employee, Locale, WorkingHour } from "@/types/database";

const DAY_NAMES = {
  ar: ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};

interface DayDraft {
  day_of_week: number;
  is_closed: boolean;
  start_time: string;
  end_time: string;
  break_start: string;
  break_end: string;
}

function buildDefaultWeek(existing: WorkingHour[]): DayDraft[] {
  const byDay = new Map(existing.map((w) => [w.day_of_week, w]));
  return Array.from({ length: 7 }, (_, day) => {
    const row = byDay.get(day);
    return {
      day_of_week: day,
      is_closed: row ? row.is_closed : day === 5, // Friday closed by default
      start_time: row?.start_time?.slice(0, 5) || "09:00",
      end_time: row?.end_time?.slice(0, 5) || "17:00",
      break_start: row?.break_start?.slice(0, 5) || "",
      break_end: row?.break_end?.slice(0, 5) || "",
    };
  });
}

export function WorkingHoursManager({
  initialBusinessHours,
  initialBlockedSlots,
  employees,
  locale,
}: {
  initialBusinessHours: WorkingHour[];
  initialBlockedSlots: BlockedSlot[];
  employees: Employee[];
  locale: Locale;
}) {
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState<string>("");
  const [days, setDays] = React.useState<DayDraft[]>(() =>
    buildDefaultWeek(initialBusinessHours)
  );
  const [loadingSchedule, setLoadingSchedule] = React.useState(false);
  const [savingSchedule, setSavingSchedule] = React.useState(false);
  const [savedNotice, setSavedNotice] = React.useState(false);

  const [blockedSlots, setBlockedSlots] =
    React.useState<BlockedSlot[]>(initialBlockedSlots);
  const [blockDate, setBlockDate] = React.useState(
    new Date().toISOString().slice(0, 10)
  );
  const [blockEmployeeId, setBlockEmployeeId] = React.useState("");
  const [blockFullDay, setBlockFullDay] = React.useState(true);
  const [blockStart, setBlockStart] = React.useState("12:00");
  const [blockEnd, setBlockEnd] = React.useState("14:00");
  const [blockReason, setBlockReason] = React.useState("");
  const [addingBlock, setAddingBlock] = React.useState(false);

  const handleScopeChange = async (empId: string) => {
    setSelectedEmployeeId(empId);
    setLoadingSchedule(true);
    setSavedNotice(false);
    try {
      const qs = empId ? `?employee_id=${empId}` : "";
      const res = await fetch(`/api/dashboard/working-hours${qs}`);
      const data = await res.json();
      setDays(buildDefaultWeek(data.working_hours ?? []));
    } finally {
      setLoadingSchedule(false);
    }
  };

  const updateDay = (index: number, patch: Partial<DayDraft>) => {
    setDays((prev) =>
      prev.map((d, i) => (i === index ? { ...d, ...patch } : d))
    );
  };

  const handleSaveSchedule = async () => {
    setSavingSchedule(true);
    setSavedNotice(false);
    try {
      const res = await fetch("/api/dashboard/working-hours", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_id: selectedEmployeeId || null,
          days: days.map((d) => ({
            ...d,
            break_start: d.break_start || null,
            break_end: d.break_end || null,
          })),
        }),
      });
      if (res.ok) {
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 3000);
      }
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingBlock(true);
    try {
      const res = await fetch("/api/dashboard/blocked-slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_id: blockEmployeeId || null,
          blocked_date: blockDate,
          is_full_day: blockFullDay,
          start_time: blockFullDay ? null : blockStart,
          end_time: blockFullDay ? null : blockEnd,
          reason: blockReason,
        }),
      });
      const data = await res.json();
      if (res.ok && data.blocked_slot) {
        setBlockedSlots((prev) => [...prev, data.blocked_slot]);
        setBlockReason("");
      } else if (data.error) {
        alert(data.error);
      }
    } finally {
      setAddingBlock(false);
    }
  };

  const handleDeleteBlock = async (id: string) => {
    const res = await fetch(`/api/dashboard/blocked-slots/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setBlockedSlots((prev) => prev.filter((b) => b.id !== id));
    }
  };

  const empNameMap = new Map(employees.map((e) => [e.id, e.name]));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-foreground">
          {locale === "ar"
            ? "ساعات العمل والأوقات المحجوبة"
            : "Working Hours & Blocked Slots"}
        </h2>
        <p className="text-sm text-muted-foreground">
          {locale === "ar"
            ? "حدد أوقات الدوام الأسبوعية لكل موظف أو للمنشأة وأغلق التواريخ أو الفترات الخاصة"
            : "Configure weekly working hours per employee and block specific dates or times"}
        </p>
      </div>

      {/* Weekly Schedule Editor */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">
            {locale === "ar" ? "جدول الدوام الأسبوعي" : "Weekly Schedule"}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={selectedEmployeeId}
              onChange={(e) => handleScopeChange(e.target.value)}
              className="sm:w-60"
            >
              <option value="">
                {locale === "ar" ? "الدوام العام للمنشأة" : "Business Default Schedule"}
              </option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </Select>
            <Button onClick={handleSaveSchedule} disabled={savingSchedule || loadingSchedule}>
              {savingSchedule ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{locale === "ar" ? "حفظ الجدول" : "Save Schedule"}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {savedNotice && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {locale === "ar" ? "تم حفظ ساعات العمل بنجاح" : "Schedule saved successfully"}
              </span>
            </div>
          )}

          {loadingSchedule ? (
            <div className="py-10 flex items-center justify-center text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin me-2" />
            </div>
          ) : (
            <div className="space-y-2.5">
              {days.map((day, idx) => (
                <div
                  key={day.day_of_week}
                  className="grid gap-3 items-center rounded-xl border border-border p-3 sm:grid-cols-6"
                >
                  <div className="font-bold text-sm">
                    {DAY_NAMES[locale][day.day_of_week]}
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!day.is_closed}
                      onChange={(e) =>
                        updateDay(idx, { is_closed: !e.target.checked })
                      }
                      className="h-4 w-4 accent-emerald-700"
                    />
                    <span>
                      {day.is_closed
                        ? locale === "ar"
                          ? "إجازة"
                          : "Closed"
                        : locale === "ar"
                          ? "مفتوح"
                          : "Open"}
                    </span>
                  </label>

                  <div className="space-y-1">
                    <Label className="text-[11px]">
                      {locale === "ar" ? "من" : "Start"}
                    </Label>
                    <Input
                      type="time"
                      dir="ltr"
                      disabled={day.is_closed}
                      value={day.start_time}
                      onChange={(e) => updateDay(idx, { start_time: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px]">
                      {locale === "ar" ? "إلى" : "End"}
                    </Label>
                    <Input
                      type="time"
                      dir="ltr"
                      disabled={day.is_closed}
                      value={day.end_time}
                      onChange={(e) => updateDay(idx, { end_time: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px]">
                      {locale === "ar" ? "بداية الاستراحة" : "Break Start"}
                    </Label>
                    <Input
                      type="time"
                      dir="ltr"
                      disabled={day.is_closed}
                      value={day.break_start}
                      onChange={(e) => updateDay(idx, { break_start: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px]">
                      {locale === "ar" ? "نهاية الاستراحة" : "Break End"}
                    </Label>
                    <Input
                      type="time"
                      dir="ltr"
                      disabled={day.is_closed}
                      value={day.break_end}
                      onChange={(e) => updateDay(idx, { break_end: e.target.value })}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Blocked Dates & Slots */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <CalendarOff className="h-4 w-4 text-primary" />
              <span>
                {locale === "ar" ? "إغلاق تاريخ أو وقت محدد" : "Block Date or Time Slot"}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddBlock} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{locale === "ar" ? "التاريخ" : "Date"}</Label>
                  <Input
                    type="date"
                    dir="ltr"
                    required
                    value={blockDate}
                    onChange={(e) => setBlockDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{locale === "ar" ? "النطاق" : "Scope"}</Label>
                  <Select
                    value={blockEmployeeId}
                    onChange={(e) => setBlockEmployeeId(e.target.value)}
                  >
                    <option value="">
                      {locale === "ar" ? "المنشأة بالكامل" : "Entire Business"}
                    </option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={blockFullDay}
                  onChange={(e) => setBlockFullDay(e.target.checked)}
                  className="h-4 w-4 accent-emerald-700"
                />
                <span>{locale === "ar" ? "إغلاق اليوم بالكامل" : "Full Day Closure"}</span>
              </label>

              {!blockFullDay && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>{locale === "ar" ? "من الساعة" : "Start Time"}</Label>
                    <Input
                      type="time"
                      dir="ltr"
                      required
                      value={blockStart}
                      onChange={(e) => setBlockStart(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{locale === "ar" ? "إلى الساعة" : "End Time"}</Label>
                    <Input
                      type="time"
                      dir="ltr"
                      required
                      value={blockEnd}
                      onChange={(e) => setBlockEnd(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label>{locale === "ar" ? "السبب (اختياري)" : "Reason (Optional)"}</Label>
                <Input
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder={locale === "ar" ? "إجازة رسمية / صيانة" : "Holiday / Break"}
                />
              </div>

              <Button type="submit" disabled={addingBlock}>
                {addingBlock ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>{locale === "ar" ? "إضافة الإغلاق" : "Block Slot"}</span>
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {locale === "ar" ? "الأوقات والتواريخ المغلقة" : "Blocked Dates & Slots"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {blockedSlots.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                {locale === "ar" ? "لا توجد أوقات مغلقة" : "No blocked slots"}
              </p>
            ) : (
              <div className="space-y-2.5">
                {blockedSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex items-center justify-between rounded-xl border border-border p-3 text-sm"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold" dir="ltr">
                          {slot.blocked_date}
                        </span>
                        <Badge variant="suspended">
                          {slot.is_full_day
                            ? locale === "ar"
                              ? "يوم كامل"
                              : "Full Day"
                            : `${slot.start_time?.slice(0, 5)} - ${slot.end_time?.slice(0, 5)}`}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {slot.employee_id
                          ? empNameMap.get(slot.employee_id) ?? ""
                          : locale === "ar"
                            ? "المنشأة بالكامل"
                            : "Entire Business"}
                        {slot.reason ? ` · ${slot.reason}` : ""}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteBlock(slot.id)}
                      title={locale === "ar" ? "إعادة فتح" : "Reopen"}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
