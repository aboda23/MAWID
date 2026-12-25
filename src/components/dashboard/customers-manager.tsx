"use client";

import * as React from "react";
import { MessageCircle, Phone, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { CustomerSummary } from "@/lib/booking/management";
import type { Locale } from "@/types/database";

export function CustomersManager({
  initialCustomers,
  currency,
  locale,
}: {
  initialCustomers: CustomerSummary[];
  currency: string;
  locale: Locale;
}) {
  const [search, setSearch] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return initialCustomers;
    return initialCustomers.filter(
      (c) =>
        c.customer_name.toLowerCase().includes(q) ||
        c.customer_phone.toLowerCase().includes(q)
    );
  }, [initialCustomers, search]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-foreground">
          {locale === "ar" ? "إدارة العملاء" : "Customers"}
        </h2>
        <p className="text-sm text-muted-foreground">
          {locale === "ar"
            ? "قائمة العملاء المستخرجة تلقائياً من سجلات الحجوزات"
            : "Customer directory aggregated from real booking records"}
        </p>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-3 start-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                locale === "ar"
                  ? "ابحث باسم العميل أو رقم الجوال..."
                  : "Search by customer name or phone..."
              }
              className="ps-9"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">
                  {locale === "ar" ? "العميل" : "Customer"}
                </th>
                <th className="px-4 py-3 text-start font-semibold">
                  {locale === "ar" ? "الجوال" : "Phone"}
                </th>
                <th className="px-4 py-3 text-start font-semibold">
                  {locale === "ar" ? "إجمالي الحجوزات" : "Total"}
                </th>
                <th className="px-4 py-3 text-start font-semibold">
                  {locale === "ar" ? "المكتملة" : "Completed"}
                </th>
                <th className="px-4 py-3 text-start font-semibold">
                  {locale === "ar" ? "الملغاة" : "Cancelled"}
                </th>
                <th className="px-4 py-3 text-start font-semibold">
                  {locale === "ar" ? "آخر زيارة" : "Last Visit"}
                </th>
                <th className="px-4 py-3 text-start font-semibold">
                  {locale === "ar" ? "إجمالي الإنفاق" : "Total Spent"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-white">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-muted-foreground"
                  >
                    {locale === "ar" ? "لا يوجد عملاء مطابقون" : "No customers found"}
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const waPhone = c.customer_phone.replace(/[^\d]/g, "");
                  return (
                    <tr key={c.phoneKey} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-bold text-foreground">
                          {c.customer_name}
                        </div>
                        {c.customer_email && (
                          <div className="text-xs text-muted-foreground" dir="ltr">
                            {c.customer_email}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2" dir="ltr">
                          <span className="font-medium">{c.customer_phone}</span>
                          <a
                            href={`tel:${c.customer_phone}`}
                            className="text-primary hover:opacity-70"
                            title="Call"
                          >
                            <Phone className="h-3.5 w-3.5" />
                          </a>
                          {waPhone && (
                            <a
                              href={`https://wa.me/${waPhone}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-emerald-600 hover:opacity-70"
                              title="WhatsApp"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold">{c.total_bookings}</td>
                      <td className="px-4 py-3 text-emerald-700 font-semibold">
                        {c.completed_bookings}
                      </td>
                      <td className="px-4 py-3 text-red-600 font-semibold">
                        {c.cancelled_bookings}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground" dir="ltr">
                        {c.last_visit ?? "-"}
                      </td>
                      <td className="px-4 py-3 font-bold text-primary">
                        {c.total_spending.toFixed(0)} {currency}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
