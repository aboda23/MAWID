"use client";

import * as React from "react";
import {
  Edit3,
  ImageIcon,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import type { Employee, Locale, Service } from "@/types/database";

type ServiceWithEmployees = Service & { employee_ids: string[] };

export function ServicesManager({
  initialServices,
  employees,
  currency,
  locale,
}: {
  initialServices: ServiceWithEmployees[];
  employees: Employee[];
  currency: string;
  locale: Locale;
}) {
  const [services, setServices] =
    React.useState<ServiceWithEmployees[]>(initialServices);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "inactive">(
    "all"
  );
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ServiceWithEmployees | null>(null);

  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [price, setPrice] = React.useState(100);
  const [durationMinutes, setDurationMinutes] = React.useState(30);
  const [imageUrl, setImageUrl] = React.useState<string | null>(null);
  const [isActive, setIsActive] = React.useState(true);
  const [selectedEmployees, setSelectedEmployees] = React.useState<string[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setPrice(100);
    setDurationMinutes(30);
    setImageUrl(null);
    setIsActive(true);
    setSelectedEmployees([]);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (svc: ServiceWithEmployees) => {
    setEditing(svc);
    setName(svc.name);
    setDescription(svc.description);
    setPrice(svc.price);
    setDurationMinutes(svc.duration_minutes);
    setImageUrl(svc.image_url);
    setIsActive(svc.is_active);
    setSelectedEmployees(svc.employee_ids ?? []);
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
      fd.append("bucket", "service-images");
      const res = await fetch("/api/dashboard/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed");
      } else {
        setImageUrl(data.url);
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
        description,
        price,
        duration_minutes: durationMinutes,
        image_url: imageUrl,
        is_active: isActive,
        employee_ids: selectedEmployees,
      };
      const url = editing
        ? `/api/dashboard/services/${editing.id}`
        : "/api/dashboard/services";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save service");
        setSaving(false);
        return;
      }

      if (editing) {
        setServices((prev) =>
          prev.map((s) => (s.id === editing.id ? data.service : s))
        );
      } else {
        setServices((prev) => [data.service, ...prev]);
      }
      setModalOpen(false);
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (svc: ServiceWithEmployees) => {
    if (
      !confirm(
        locale === "ar"
          ? `هل تريد حذف خدمة "${svc.name}"؟`
          : `Delete service "${svc.name}"?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/dashboard/services/${svc.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Cannot delete service");
      return;
    }
    setServices((prev) => prev.filter((s) => s.id !== svc.id));
  };

  const toggleEmployee = (empId: string) => {
    setSelectedEmployees((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  const filtered = services.filter((s) => {
    if (statusFilter === "active" && !s.is_active) return false;
    if (statusFilter === "inactive" && s.is_active) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-foreground">
            {locale === "ar" ? "إدارة الخدمات" : "Services Management"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "أضف الخدمات والأسعار والمدة الزمنية واربطها بالأطباء والموظفين"
              : "Manage services, pricing, durations, and assigned staff"}
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          <span>{locale === "ar" ? "إضافة خدمة" : "Add Service"}</span>
        </Button>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-3 start-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={locale === "ar" ? "ابحث عن خدمة..." : "Search services..."}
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
            <option value="active">{locale === "ar" ? "نشطة" : "Active"}</option>
            <option value="inactive">{locale === "ar" ? "غير نشطة" : "Inactive"}</option>
          </Select>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            {locale === "ar" ? "لا توجد خدمات مطابقة" : "No services found"}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((svc) => (
            <Card key={svc.id} className="overflow-hidden flex flex-col">
              <div className="h-36 bg-muted/60 flex items-center justify-center overflow-hidden">
                {svc.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={svc.image_url}
                    alt={svc.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImageIcon className="h-10 w-10 text-muted-foreground/50" />
                )}
              </div>
              <CardContent className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-foreground">{svc.name}</h3>
                    <Badge variant={svc.is_active ? "active" : "neutral"}>
                      {svc.is_active
                        ? locale === "ar"
                          ? "نشطة"
                          : "Active"
                        : locale === "ar"
                          ? "متوقفة"
                          : "Inactive"}
                    </Badge>
                  </div>
                  {svc.description && (
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                      {svc.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                  <div className="font-bold text-primary">
                    {svc.price} {currency} · {svc.duration_minutes}{" "}
                    {locale === "ar" ? "دقيقة" : "min"}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(svc)}
                      title={locale === "ar" ? "تعديل" : "Edit"}
                    >
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(svc)}
                      title={locale === "ar" ? "حذف" : "Delete"}
                    >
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
              ? "تعديل الخدمة"
              : "Edit Service"
            : locale === "ar"
              ? "إضافة خدمة جديدة"
              : "Add New Service"
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label>{locale === "ar" ? "اسم الخدمة" : "Service Name"}</Label>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>{locale === "ar" ? "الوصف" : "Description"}</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>
                {locale === "ar" ? `السعر (${currency})` : `Price (${currency})`}
              </Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                dir="ltr"
                required
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>
                {locale === "ar" ? "المدة (بالدقائق)" : "Duration (Minutes)"}
              </Label>
              <Input
                type="number"
                min={5}
                max={480}
                dir="ltr"
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>{locale === "ar" ? "صورة الخدمة" : "Service Image"}</Label>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-muted">
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                <span>{locale === "ar" ? "رفع صورة" : "Upload Image"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleUpload}
                />
              </label>
              {imageUrl && (
                <span className="text-xs text-emerald-700 font-medium">
                  {locale === "ar" ? "تم رفع الصورة" : "Image uploaded"}
                </span>
              )}
            </div>
          </div>

          {employees.length > 0 && (
            <div className="space-y-2">
              <Label>
                {locale === "ar" ? "تعيين الموظفين" : "Assign Employees"}
              </Label>
              <div className="flex flex-wrap gap-2">
                {employees.map((emp) => {
                  const selected = selectedEmployees.includes(emp.id);
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => toggleEmployee(emp.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                        selected
                          ? "border-primary bg-primary text-white"
                          : "border-border bg-white text-foreground hover:bg-muted"
                      }`}
                    >
                      {emp.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-emerald-700"
            />
            <span>
              {locale === "ar" ? "الخدمة متاحة للحجز" : "Service active for booking"}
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
