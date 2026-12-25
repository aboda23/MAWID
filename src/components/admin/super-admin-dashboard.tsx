"use client";

import * as React from "react";
import {
  Building2,
  Clock,
  Edit3,
  History,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AdminHeader } from "@/components/admin/admin-header";
import { CreateSubscriberModal } from "@/components/admin/create-subscriber-modal";
import {
  EditSubscriberModal,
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

export function SuperAdminDashboard({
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
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingSub, setEditingSub] = React.useState<SubscriberWithSubscription | null>(
    null
  );
  const [renewingSub, setRenewingSub] =
    React.useState<SubscriberWithSubscription | null>(null);
  const [suspendingSub, setSuspendingSub] =
    React.useState<SubscriberWithSubscription | null>(null);
  const [historySub, setHistorySub] = React.useState<SubscriberWithSubscription | null>(
    null
  );
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [checkingExpiry, setCheckingExpiry] = React.useState(false);

  const stats = React.useMemo(() => {
    let active = 0;
    let expired = 0;
    let suspended = 0;
    let expiringSoon = 0;

    for (const s of subscribers) {
      const st = computeEffectiveStatus(s.subscription);
      if (st === "active") {
        active++;
        if (s.subscription && getDaysRemaining(s.subscription.expires_at) <= 7) {
          expiringSoon++;
        }
      } else if (st === "expired") {
        expired++;
      } else {
        suspended++;
      }
    }
    return {
      total: subscribers.length,
      active,
      expired,
      suspended,
      expiringSoon,
    };
  }, [subscribers]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscribers.filter((s) => {
      const effective = computeEffectiveStatus(s.subscription);
      if (statusFilter !== "all" && effective !== statusFilter) return false;
      if (categoryFilter !== "all" && s.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.owner_name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q)
      );
    });
  }, [subscribers, search, statusFilter, categoryFilter]);

  const handleSuspendOrReactivate = async (
    sub: SubscriberWithSubscription,
    action: "suspend" | "reactivate"
  ) => {
    setBusyId(sub.id);
    try {
      const res = await fetch(`/api/admin/subscribers/${sub.id}/subscription`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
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
        {/* KPI Cards */}
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {t.admin.totalSubscribers}
              </CardTitle>
              <Building2 className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-extrabold">{stats.total}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {t.admin.activeSubscriptions}
              </CardTitle>
              <Sparkles className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-extrabold text-emerald-700">{stats.active}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {t.admin.expiringSoon}
              </CardTitle>
              <Clock className="h-4 w-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-extrabold text-amber-600">
                {stats.expiringSoon}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {t.admin.expiredSubscriptions}
              </CardTitle>
              <Clock className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-extrabold text-red-600">{stats.expired}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {t.admin.suspendedSubscriptions}
              </CardTitle>
              <ShieldAlert className="h-4 w-4 text-amber-700" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-extrabold text-amber-700">
                {stats.suspended}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters & Actions */}
        <Card>
          <CardContent className="p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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

              <Select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="sm:w-44"
              >
                <option value="all">{t.admin.allCategories}</option>
                <option value="clinic">{t.admin.category.clinic}</option>
                <option value="salon">{t.admin.category.salon}</option>
                <option value="other">{t.admin.category.other}</option>
              </Select>
            </div>

            <div className="flex flex-wrap gap-2">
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
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                <span>{t.admin.addSubscriber}</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Subscribers Table */}
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold">
                    {t.admin.table.business}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {t.admin.table.owner}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {t.admin.table.city}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {t.admin.table.slug}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {t.admin.table.status}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {t.admin.table.expiresAt}
                  </th>
                  <th className="px-4 py-3 text-start font-semibold">
                    {t.admin.table.daysLeft}
                  </th>
                  <th className="px-4 py-3 text-end font-semibold">
                    {t.admin.table.actions}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-12 text-center text-muted-foreground"
                    >
                      {t.admin.table.noResults}
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => {
                    const status = computeEffectiveStatus(item.subscription);
                    const daysLeft = item.subscription
                      ? getDaysRemaining(item.subscription.expires_at)
                      : 0;

                    return (
                      <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-foreground">{item.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {t.admin.category[item.category]}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium">{item.owner_name}</div>
                          <div className="text-xs text-muted-foreground" dir="ltr">
                            {item.phone}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-muted-foreground">{item.city}</td>
                        <td className="px-4 py-3.5 font-mono text-xs text-primary" dir="ltr">
                          /{item.slug}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={status}>{t.admin.status[status]}</Badge>
                        </td>
                        <td className="px-4 py-3.5 text-muted-foreground">
                          {item.subscription
                            ? formatDateLocalized(item.subscription.expires_at, locale)
                            : "-"}
                        </td>
                        <td className="px-4 py-3.5 font-semibold">
                          {daysLeft} {t.common.days}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              title={t.admin.actions.edit}
                              onClick={() => setEditingSub(item)}
                            >
                              <Edit3 className="h-4 w-4" />
                            </Button>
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
                                onClick={() =>
                                  handleSuspendOrReactivate(item, "reactivate")
                                }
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

      <CreateSubscriberModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => setSubscribers((prev) => [created, ...prev])}
        t={t}
      />

      <EditSubscriberModal
        subscriber={editingSub}
        onClose={() => setEditingSub(null)}
        onUpdated={(updated) =>
          setSubscribers((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item))
          )
        }
        t={t}
      />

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
