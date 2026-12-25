"use client";

import * as React from "react";
import Link from "next/link";
import { ExternalLink, MessageCircle, UserPlus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AdminHeader } from "@/components/admin/admin-header";
import { formatDateLocalized } from "@/lib/utils";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/types/database";

interface InquiryRow {
  id: string;
  business_name: string;
  owner_name: string;
  business_type: string;
  whatsapp_number: string;
  whatsapp_link: string;
  city: string;
  requested_plan: string;
  message: string;
  status: "pending" | "contacted" | "approved" | "rejected";
  created_at: string;
}

const PLAN_LABELS: Record<string, string> = {
  free: "المجانية",
  growth: "النمو (99 ر.س)",
  unlimited: "المفتوحة (149 ر.س)",
};

export function AdminInquiriesManager({
  initialInquiries,
  locale,
  t,
  basePath = "/admin",
}: {
  initialInquiries: InquiryRow[];
  locale: Locale;
  t: Dictionary;
  basePath?: string;
}) {
  const [inquiries, setInquiries] = React.useState(initialInquiries);
  const [statusFilter, setStatusFilter] = React.useState("all");

  const filtered = inquiries.filter((i) =>
    statusFilter === "all" ? true : i.status === statusFilter
  );

  const handleStatusChange = async (
    id: string,
    status: "pending" | "contacted" | "approved" | "rejected"
  ) => {
    const res = await fetch("/api/admin/inquiries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setInquiries((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status } : item))
      );
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <AdminHeader locale={locale} t={t} basePath={basePath} />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold">
              {locale === "ar" ? "طلبات الاشتراك الجديدة" : "Subscription Inquiries"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {locale === "ar"
                ? "مراجعة الطلبات الواردة من الموقع الرسمي. اعتماد الطلب لا ينشئ حساباً تلقائياً."
                : "Review incoming inquiries. Approving an inquiry does not auto-activate a subscription."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-44"
            >
              <option value="all">{locale === "ar" ? "الكل" : "All"}</option>
              <option value="pending">{locale === "ar" ? "قيد المراجعة" : "Pending"}</option>
              <option value="contacted">{locale === "ar" ? "تم التواصل" : "Contacted"}</option>
              <option value="approved">{locale === "ar" ? "معتمد" : "Approved"}</option>
              <option value="rejected">{locale === "ar" ? "مرفوض" : "Rejected"}</option>
            </Select>
            <Link href="/admin">
              <Button size="sm">
                <UserPlus className="h-4 w-4" />
                <span>{locale === "ar" ? "إنشاء مشترك" : "Create Subscriber"}</span>
              </Button>
            </Link>
          </div>
        </div>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold">المنشأة</th>
                  <th className="px-4 py-3 text-start font-semibold">المالك</th>
                  <th className="px-4 py-3 text-start font-semibold">المدينة</th>
                  <th className="px-4 py-3 text-start font-semibold">الباقة</th>
                  <th className="px-4 py-3 text-start font-semibold">التاريخ</th>
                  <th className="px-4 py-3 text-start font-semibold">الحالة</th>
                  <th className="px-4 py-3 text-end font-semibold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-muted-foreground"
                    >
                      {locale === "ar" ? "لا توجد طلبات مطابقة" : "No inquiries found"}
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-bold">{item.business_name}</div>
                        {item.message && (
                          <div className="text-xs text-muted-foreground line-clamp-1">
                            {item.message}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div>{item.owner_name}</div>
                        <div className="text-xs font-mono text-muted-foreground" dir="ltr">
                          {item.whatsapp_number}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{item.city}</td>
                      <td className="px-4 py-3">
                        <Badge variant="neutral">
                          {PLAN_LABELS[item.requested_plan] ?? item.requested_plan}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {formatDateLocalized(item.created_at, locale)}
                      </td>
                      <td className="px-4 py-3">
                        <Select
                          value={item.status}
                          onChange={(e) =>
                            handleStatusChange(
                              item.id,
                              e.target.value as InquiryRow["status"]
                            )
                          }
                          className="h-8 text-xs w-32"
                        >
                          <option value="pending">قيد المراجعة</option>
                          <option value="contacted">تم التواصل</option>
                          <option value="approved">معتمد</option>
                          <option value="rejected">مرفوض</option>
                        </Select>
                      </td>
                      <td className="px-4 py-3 text-end">
                        {item.whatsapp_link && (
                          <a href={item.whatsapp_link} target="_blank" rel="noreferrer">
                            <Button variant="outline" size="sm">
                              <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                              <span>واتساب</span>
                              <ExternalLink className="h-3 w-3" />
                            </Button>
                          </a>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </main>
    </div>
  );
}
