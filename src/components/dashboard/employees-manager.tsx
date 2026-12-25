"use client";

import * as React from "react";
import { Clock, Edit3, Loader2, Plus, Search, Trash2, Upload, User } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import type { Employee, Locale, Service, WorkingHour } from "@/types/database";

type ShiftDay = {
  day_of_week: number;
  is_closed: boolean;
  start_time: string;
  end_time: string;
};

type EmployeeWithServices = Employee & {
  service_ids: string[];
  working_hours?: WorkingHour[];
};

const DAY_ORDER = [6, 0, 1, 2, 3, 4, 5]; // Sat -> Fri
const DAY_LABELS: Record<Locale, Record<number, string>> = {
  ar: {
    0: "الأحد",
    1: "الإثنين",
    2: "الثلاثاء",
    3: "الأربعاء",
    4: "الخميس",
    5: "الجمعة",
    6: "السبت",
  },
  en: {
    0: "Sun",
    1: "Mon",
    2: "Tue",
    3: "Wed",
    4: "Thu",
    5: "Fri",
    6: "Sat",
  },
};

function createDefaultShifts(): ShiftDay[] {
  return DAY_ORDER.map((day) => ({
    day_of_week: day,
    is_closed: day === 5, // Friday off by default
    start_time: "09:00",
    end_time: "17:00",
  }));
}

function hydrateShifts(existing?: WorkingHour[]): ShiftDay[] {
  if (!existing || existing.length === 0) return createDefaultShifts();
  return DAY_ORDER.map((day) => {
    const match = existing.find((w) => w.day_of_week === day);
    return {
      day_of_week: day,
      is_closed: match ? match.is_closed : day === 5,
      start_time: match?.start_time?.slice(0, 5) || "09:00",
      end_time: match?.end_time?.slice(0, 5) || "17:00",
    };
  });
}

export function EmployeesManager({
  initialEmployees,
  services,
  locale,
}: {
  initialEmployees: EmployeeWithServices[];
  services: Service[];
  locale: Locale;
}) {
  const [employees, setEmployees] =
    React.useState<EmployeeWithServices[]>(initialEmployees);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "inactive">(
    "all"
  );
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<EmployeeWithServices | null>(null);

  const [name, setName] = React.useState("");
  const [jobTitle, setJobTitle] = React.useState("");
  const [specialty, setSpecialty] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(null);
  const [isActive, setIsActive] = React.useState(true);
  const [selectedServices, setSelectedServices] = React.useState<string[]>([]);
  const [useCustomSchedule, setUseCustomSchedule] = React.useState(false);
  const [shifts, setShifts] = React.useState<ShiftDay[]>(createDefaultShifts);
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setJobTitle("");
    setSpecialty("");
    setPhone("");
    setAvatarUrl(null);
    setIsActive(true);
    setSelectedServices([]);
    setUseCustomSchedule(false);
    setShifts(createDefaultShifts());
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (emp: EmployeeWithServices) => {
    setEditing(emp);
    setName(emp.name);
    setJobTitle(emp.job_title);
    setSpecialty(emp.specialty);
    setPhone(emp.phone ?? "");
    setAvatarUrl(emp.avatar_url);
    setIsActive(emp.is_active);
    setSelectedServices(emp.service_ids ?? []);
    const hasCustom = Boolean(emp.working_hours && emp.working_hours.length > 0);
    setUseCustomSchedule(hasCustom);
    setShifts(hydrateShifts(emp.working_hours));
    setError(null);
    setModalOpen(true);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "employee-photos");
      const res = await fetch("/api/dashboard/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed");
      } else {
        setAvatarUrl(data.url);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const payload = {
        name,
        job_title: jobTitle,
        specialty,
        phone: phone || null,
        avatar_url: avatarUrl,
        is_active: isActive,
        service_ids: selectedServices,
        working_hours: useCustomSchedule
          ? shifts.map((s) => ({
              day_of_week: s.day_of_week,
              is_closed: s.is_closed,
              start_time: s.is_closed ? null : s.start_time,
              end_time: s.is_closed ? null : s.end_time,
            }))
          : null,
      };
      const url = editing
        ? `/api/dashboard/employees/${editing.id}`
        : "/api/dashboard/employees";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save employee");
        setSaving(false);
        return;
      }

      if (editing) {
        setEmployees((prev) =>
          prev.map((emp) => (emp.id === editing.id ? data.employee : emp))
        );
      } else {
        setEmployees((prev) => [data.employee, ...prev]);
      }
      setModalOpen(false);
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (emp: EmployeeWithServices) => {
    if (
      !confirm(
        locale === "ar"
          ? `هل تريد حذف "${emp.name}"؟`
          : `Delete employee "${emp.name}"?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/dashboard/employees/${emp.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Cannot delete employee");
      return;
    }
    setEmployees((prev) => prev.filter((e) => e.id !== emp.id));
  };

  const toggleService = (svcId: string) => {
    setSelectedServices((prev) =>
      prev.includes(svcId) ? prev.filter((id) => id !== svcId) : [...prev, svcId]
    );
  };

  const filtered = employees.filter((e) => {
    if (statusFilter === "active" && !e.is_active) return false;
    if (statusFilter === "inactive" && e.is_active) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      e.name.toLowerCase().includes(q) ||
      e.job_title.toLowerCase().includes(q) ||
      e.specialty.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-foreground">
            {locale === "ar" ? "الأطباء والموظفون" : "Employees Management"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "إدارة فريق العمل وتعيين الخدمات المتاحة لكل موظف"
              : "Manage doctors, stylists, and their assigned services"}
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          <span>{locale === "ar" ? "إضافة موظف" : "Add Employee"}</span>
        </Button>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-3 start-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={locale === "ar" ? "ابحث بالاسم أو التخصص..." : "Search employees..."}
              className="ps-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | "active" | "inactive")
            }
            className="sm:w-44"
          >
            <option value="all">{locale === "ar" ? "الكل" : "All"}</option>
            <option value="active">{locale === "ar" ? "نشط" : "Active"}</option>
            <option value="inactive">{locale === "ar" ? "غير نشط" : "Inactive"}</option>
          </Select>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            {locale === "ar" ? "لا يوجد موظفون مطابقون" : "No employees found"}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((emp) => (
            <Card key={emp.id}>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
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
                      <h3 className="font-bold text-foreground">{emp.name}</h3>
                      <p className="text-xs text-muted-foreground">
                        {emp.job_title}
                        {emp.specialty ? ` · ${emp.specialty}` : ""}
                      </p>
                    </div>
                  </div>
                  <Badge variant={emp.is_active ? "active" : "neutral"}>
                    {emp.is_active
                      ? locale === "ar"
                        ? "نشط"
                        : "Active"
                      : locale === "ar"
                        ? "متوقف"
                        : "Inactive"}
                  </Badge>
                </div>

                <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
                  {emp.working_hours && emp.working_hours.length > 0 ? (
                    (() => {
                      const activeDays = emp.working_hours.filter((w) => !w.is_closed);
                      if (activeDays.length === 0) {
                        return <span>{locale === "ar" ? "إجازة كل الأيام" : "Off all days"}</span>;
                      }
                      const first = activeDays[0];
                      return (
                        <span>
                          {activeDays.length}{" "}
                          {locale === "ar" ? "أيام عمل" : "work days"} ·{" "}
                          <span dir="ltr">
                            {first.start_time?.slice(0, 5)}–{first.end_time?.slice(0, 5)}
                          </span>
                        </span>
                      );
                    })()
                  ) : (
                    <span>
                      {locale === "ar"
                        ? "حسب مواعيد عمل المنشأة"
                        : "Follows business hours"}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                  <span>
                    {emp.service_ids?.length ?? 0}{" "}
                    {locale === "ar" ? "خدمات معينة" : "assigned services"}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(emp)}>
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(emp)}>
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? locale === "ar"
              ? "تعديل بيانات الموظف"
              : "Edit Employee"
            : locale === "ar"
              ? "إضافة موظف جديد"
              : "Add New Employee"
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{locale === "ar" ? "الاسم الكامل" : "Full Name"}</Label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{locale === "ar" ? "المسمى الوظيفي" : "Job Title"}</Label>
              <Input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder={locale === "ar" ? "طبيب أسنان / مصفف شعر" : "Dentist / Stylist"}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{locale === "ar" ? "التخصص" : "Specialty"}</Label>
              <Input
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{locale === "ar" ? "رقم الجوال" : "Phone Number"}</Label>
              <Input dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>{locale === "ar" ? "الصورة الشخصية" : "Profile Photo"}</Label>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-muted">
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                <span>{locale === "ar" ? "رفع صورة" : "Upload Photo"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleUpload}
                />
              </label>
              {avatarUrl && (
                <span className="text-xs text-emerald-700 font-medium">
                  {locale === "ar" ? "تم رفع الصورة" : "Photo uploaded"}
                </span>
              )}
            </div>
          </div>

          {services.length > 0 && (
            <div className="space-y-2">
              <Label>{locale === "ar" ? "الخدمات المعينة" : "Assigned Services"}</Label>
              <div className="flex flex-wrap gap-2">
                {services.map((svc) => {
                  const selected = selectedServices.includes(svc.id);
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => toggleService(svc.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                        selected
                          ? "border-primary bg-primary text-white"
                          : "border-border bg-white text-foreground hover:bg-muted"
                      }`}
                    >
                      {svc.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-sm font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={useCustomSchedule}
                  onChange={(e) => setUseCustomSchedule(e.target.checked)}
                  className="h-4 w-4 accent-emerald-700"
                />
                <span>
                  {locale === "ar"
                    ? "تخصيص أيام العمل والشيفتات لهذا الموظف"
                    : "Custom working days & shifts"}
                </span>
              </label>
              {useCustomSchedule && (
                <button
                  type="button"
                  onClick={() => {
                    const firstOpen = shifts.find((s) => !s.is_closed);
                    if (!firstOpen) return;
                    setShifts((prev) =>
                      prev.map((d) =>
                        d.is_closed
                          ? d
                          : {
                              ...d,
                              start_time: firstOpen.start_time,
                              end_time: firstOpen.end_time,
                            }
                      )
                    );
                  }}
                  className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                >
                  {locale === "ar"
                    ? "تطبيق أول شيفت على كل الأيام النشطة"
                    : "Copy first shift to active days"}
                </button>
              )}
            </div>

            {useCustomSchedule && (
              <div className="space-y-2 pt-1 max-h-60 overflow-y-auto pe-1">
                {shifts.map((day, idx) => (
                  <div
                    key={day.day_of_week}
                    className={`flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                      day.is_closed
                        ? "border-border/60 bg-muted/40 text-muted-foreground"
                        : "border-border bg-white"
                    }`}
                  >
                    <label className="flex items-center gap-2 w-24 shrink-0 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!day.is_closed}
                        onChange={(e) => {
                          const open = e.target.checked;
                          setShifts((prev) =>
                            prev.map((d, i) =>
                              i === idx ? { ...d, is_closed: !open } : d
                            )
                          );
                        }}
                        className="h-3.5 w-3.5 accent-emerald-700"
                      />
                      <span>{DAY_LABELS[locale][day.day_of_week]}</span>
                    </label>

                    {day.is_closed ? (
                      <span className="text-[11px]">
                        {locale === "ar" ? "إجازة" : "Off"}
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5" dir="ltr">
                        <input
                          type="time"
                          value={day.start_time}
                          onChange={(e) => {
                            const val = e.target.value;
                            setShifts((prev) =>
                              prev.map((d, i) =>
                                i === idx ? { ...d, start_time: val } : d
                              )
                            );
                          }}
                          className="rounded-md border border-border px-2 py-1 text-xs"
                        />
                        <span className="text-muted-foreground">-</span>
                        <input
                          type="time"
                          value={day.end_time}
                          onChange={(e) => {
                            const val = e.target.value;
                            setShifts((prev) =>
                              prev.map((d, i) =>
                                i === idx ? { ...d, end_time: val } : d
                              )
                            );
                          }}
                          className="rounded-md border border-border px-2 py-1 text-xs"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-emerald-700"
            />
            <span>
              {locale === "ar" ? "الموظف متاح لاستقبال الحجوزات" : "Employee active"}
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              {locale === "ar" ? "إلغاء" : "Cancel"}
            </Button>
            <Button type="submit" disabled={saving || uploading}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{locale === "ar" ? "حفظ" : "Save"}</span>
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
