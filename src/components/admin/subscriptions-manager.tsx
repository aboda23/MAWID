"use client";

import * as React from "react";
import {
  ArrowUpDown,
  History,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AdminHeader } from "@/components/admin/admin-header";
import {
  RenewSubscriptionModal,
  SuspendSubscriptionModal,
  SubscriptionHistoryModal,
} from "@/components/admin/subscriber-modals";
import {
  computeEffectiveStatus,
  formatDateLocalized,
  getDaysRemaining,
} from "@/lib/utils";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type {
  Locale,
  SubscriberWithSubscription,
  Subscription,
} from "@/types/database";

type SortField = "expires_at" | "start_date" | "remaining_days" | "name";

export function SubscriptionsManager({
  initialSubscribers,
  locale,
  t,
  basePath = "/admin",
}: {
  initialSubscribers: SubscriberWithSubscription[];
  locale: Locale;
  t: Dictionary;
  basePath?: string;
}) {
  const [subscribers, setSubscribers] =
    React.useState<SubscriberWithSubscription[]>(initialSubscribers);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [sortField, setSortField] = React.useState<SortField>("expires_at");
  const [sortAsc, setSortAsc] = React.useState(true);

  const [renewingSub, setRenewingSub] =
    React.useState<SubscriberWithSubscription | null>(null);
  const [suspendingSub, setSuspendingSub] =
    React.useState<SubscriberWithSubscription | null>(null);
  const [historySub, setHistorySub] =
    React.useState<SubscriberWithSubscription | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [checkingExpiry, setCheckingExpiry] = React.useState(false);

  const filteredAndSorted = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = subscribers.filter((s) => {
      const effective = computeEffectiveStatus(s.subscription);
      if (statusFilter !== "all" && effective !== statusFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.owner_name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === "name") {
        cmp = a.name.localeCompare(b.name);
      } else if (sortField === "start_date") {
        cmp =
          new Date(a.subscription?.start_date ?? 0).getTime() -
          new Date(b.subscription?.start_date ?? 0).getTime();
      } else if (sortField === "remaining_days") {
        const remA = a.subscription ? getDaysRemaining(a.subscription.expires_at) : 0;
        const remB = b.subscription ? getDaysRemaining(b.subscription.expires_at) : 0;
        cmp = remA - remB;
      } else {
        cmp =
          new Date(a.subscription?.expires_at ?? 0).getTime() -
          new Date(b.subscription?.expires_at ?? 0).getTime();
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [subscribers, search, statusFilter, sortField, sortAsc]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleReactivate = async (sub: SubscriberWithSubscription) => {
    setBusyId(sub.id);
    try {
      const res = await fetch(`/api/admin/subscribers/${sub.id}/subscription`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reactivate" }),
      });
      const data = await res.json();
      if (res.ok && data.subscription) {
        setSubscribers((prev) =>
          prev.map((item) =>
            item.id === sub.id ? { ...item, subscription: data.subscription } : item
          )
        );
      } else if (data.error) {
        alert(data.error);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleRunExpiryCheck = async () => {
    setCheckingExpiry(true);
    try {
      await fetch("/api/cron/expire-subscriptions", { method: "POST" });
      const res = await fetch("/api/admin/subscribers");
      const data = await res.json();
      if (res.ok && data.subscribers) {
        setSubscribers(data.subscribers);
      }
    } finally {
      setCheckingExpiry(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <AdminHeader locale={locale} t={t} basePath={basePath} />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        <Card>
          <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-3 start-3 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.admin.searchPlaceholder}
                  className="ps-9"
                />
              </div>

              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="sm:w-44"
              >
                <option value="all">{t.admin.allStatuses}</option>
                <option value="active">{t.admin.status.active}</option>
                <option value="expired">{t.admin.status.expired}</option>
                <option value="suspended">{t.admin.status.suspended}</option>
              </Select>
            </div>

            <Button
              variant="outline"
              onClick={handleRunExpiryCheck}
              disabled={checkingExpiry}
            >
              <RefreshCw
                className={`h-4 w-4 ${checkingExpiry ? "animate-spin" : ""}`}
              />
              <span>{t.admin.runExpiryCheck}</span>
            </Button>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort("name")}
                      className="inline-flex items-center gap-1 cursor-pointer hover:text-foreground"
                    >
                      <span>{t.admin.table.business}</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {t.admin.table.owner}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {t.auth.email}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort("start_date")}
                      className="inline-flex items-center gap-1 cursor-pointer hover:text-foreground"
                    >
                      <span>{locale === "ar" ? "تاريخ البدء" : "Start Date"}</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort("expires_at")}
                      className="inline-flex items-center gap-1 cursor-pointer hover:text-foreground"
                    >
                      <span>{t.admin.table.expiresAt}</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {locale === "ar" ? "إجمالي الأيام" : "Total Days"}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort("remaining_days")}
                      className="inline-flex items-center gap-1 cursor-pointer hover:text-foreground"
                    >
                      <span>{t.admin.table.daysLeft}</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {t.admin.table.status}
                  </th>
                  <th className="px-4 py-3 text-end font-semibold">
                    {t.admin.table.actions}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {filteredAndSorted.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-12 text-center text-muted-foreground"
                    >
                      {t.admin.table.noResults}
                    </td>
                  </tr>
                ) : (
                  filteredAndSorted.map((item) => {
                    const status = computeEffectiveStatus(item.subscription);
                    const daysLeft = item.subscription
                      ? getDaysRemaining(item.subscription.expires_at)
                      : 0;

                    return (
                      <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3.5 font-bold text-foreground">
                          {item.name}
                        </td>
                        <td className="px-4 py-3.5">{item.owner_name}</td>
                        <td className="px-4 py-3.5 text-muted-foreground" dir="ltr">
                          {item.email}
                        </td>
                        <td className="px-4 py-3.5 text-muted-foreground">
                          {item.subscription
                            ? formatDateLocalized(item.subscription.start_date, locale)
                            : "-"}
                        </td>
                        <td className="px-4 py-3.5 text-muted-foreground">
                          {item.subscription
                            ? formatDateLocalized(item.subscription.expires_at, locale)
                            : "-"}
                        </td>
                        <td className="px-4 py-3.5 font-medium">
                          {item.subscription?.duration_days ?? 0} {t.common.days}
                        </td>
                        <td className="px-4 py-3.5 font-semibold">
                          {daysLeft} {t.common.days}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={status}>{t.admin.status[status]}</Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              title={t.admin.actions.renew}
                              onClick={() => setRenewingSub(item)}
                            >
                              <RefreshCw className="h-4 w-4 text-primary" />
                            </Button>
                            {status === "suspended" ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                disabled={busyId === item.id}
                                title={t.admin.actions.reactivate}
                                onClick={() => handleReactivate(item)}
                              >
                                <PlayCircle className="h-4 w-4 text-emerald-600" />
                              </Button>
                            ) : (
                              <Button
                                variant="ghost"
                                size="icon"
                                disabled={busyId === item.id}
                                title={t.admin.actions.suspend}
                                onClick={() => setSuspendingSub(item)}
                              >
                                <PauseCircle className="h-4 w-4 text-amber-600" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              title={t.admin.actions.history}
                              onClick={() => setHistorySub(item)}
                            >
                              <History className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </main>

      <RenewSubscriptionModal
        subscriber={renewingSub}
        onClose={() => setRenewingSub(null)}
        onRenewed={(businessId, updatedSub: Subscription) =>
          setSubscribers((prev) =>
            prev.map((item) =>
              item.id === businessId ? { ...item, subscription: updatedSub } : item
            )
          )
        }
        locale={locale}
        t={t}
      />

      <SuspendSubscriptionModal
        subscriber={suspendingSub}
        onClose={() => setSuspendingSub(null)}
        onSuspended={(businessId, updatedSub: Subscription) =>
          setSubscribers((prev) =>
            prev.map((item) =>
              item.id === businessId ? { ...item, subscription: updatedSub } : item
            )
          )
        }
        locale={locale}
        t={t}
      />

      <SubscriptionHistoryModal
        subscriber={historySub}
        onClose={() => setHistorySub(null)}
        locale={locale}
        t={t}
      />
    </div>
  );
}
