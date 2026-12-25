"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  BriefcaseMedical,
  CalendarCheck2,
  CalendarDays,
  Clock,
  ExternalLink,
  LayoutDashboard,
  Menu,
  MessageCircle,
  Settings,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { getExpirationWarningLevel } from "@/lib/subscription/lifecycle";
import { cn } from "@/lib/utils";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Business, Locale } from "@/types/database";

export function DashboardShell({
  business,
  remainingDays,
  locale,
  t,
  basePath = "/dashboard",
  publicBookingHref,
  children,
}: {
  business: Business;
  remainingDays: number;
  locale: Locale;
  t: Dictionary;
  basePath?: string;
  publicBookingHref?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const navItems = [
    {
      href: basePath,
      label: locale === "ar" ? "نظرة عامة" : "Overview",
      icon: LayoutDashboard,
    },
    {
      href: `${basePath}/appointments`,
      label: locale === "ar" ? "المواعيد والتقويم" : "Appointments",
      icon: CalendarDays,
    },
    {
      href: `${basePath}/analytics`,
      label: locale === "ar" ? "الإحصائيات والتقارير" : "Analytics",
      icon: BarChart3,
    },
    {
      href: `${basePath}/customers`,
      label: locale === "ar" ? "العملاء" : "Customers",
      icon: UserRound,
    },
    {
      href: `${basePath}/services`,
      label: locale === "ar" ? "الخدمات" : "Services",
      icon: BriefcaseMedical,
    },
    {
      href: `${basePath}/employees`,
      label: locale === "ar" ? "الأطباء والموظفون" : "Employees",
      icon: Users,
    },
    {
      href: `${basePath}/working-hours`,
      label: locale === "ar" ? "ساعات العمل والإجازات" : "Working Hours",
      icon: Clock,
    },
    {
      href: `${basePath}/whatsapp`,
      label: locale === "ar" ? "إعدادات واتساب" : "WhatsApp",
      icon: MessageCircle,
    },
    {
      href: `${basePath}/settings`,
      label: locale === "ar" ? "إعدادات المنشأة" : "Business Settings",
      icon: Settings,
    },
  ];

  const warningLevel = getExpirationWarningLevel(remainingDays);
  const warningMessage =
    warningLevel === "critical_1"
      ? t.subscriptionGate.warning1
      : warningLevel === "urgent_3"
        ? t.subscriptionGate.warning3.replace("{days}", String(remainingDays))
        : warningLevel === "upcoming_7"
          ? t.subscriptionGate.warning7.replace("{days}", String(remainingDays))
          : null;

  return (
    <div className="min-h-screen bg-background flex flex-col lg:flex-row">
      {/* Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:border-e lg:border-border lg:bg-white">
        <div className="flex items-center gap-3 border-b border-border px-5 py-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
            <CalendarCheck2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-extrabold text-sm text-foreground">
              {business.name}
            </p>
            <p className="truncate text-xs text-muted-foreground" dir="ltr">
              /{business.slug}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
                  active
                    ? "bg-primary text-white shadow-xs"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-4 space-y-3">
          <Link
            href={publicBookingHref || `/${business.slug}`}
            target="_blank"
            className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100/70 transition-colors"
          >
            <span>{locale === "ar" ? "صفحة الحجز العامة" : "Public Booking Page"}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <div className="text-xs text-muted-foreground flex items-center justify-between">
            <span>{locale === "ar" ? "المتبقي بالاشتراك" : "Days Left"}</span>
            <span className="font-bold text-primary">
              {remainingDays} {t.common.days}
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-4">
              <span className="font-extrabold text-primary">{business.name}</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold",
                      active
                        ? "bg-primary text-white"
                        : "text-muted-foreground hover:bg-muted"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur-xs px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-muted-foreground hover:bg-muted"
              aria-label="Menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-bold text-foreground lg:hidden">
              {business.name}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <LanguageSwitcher locale={locale} label={t.nav.switchLang} />
            <SignOutButton label={t.nav.logout} />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {warningMessage && (
            <div
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
                warningLevel === "critical_1"
                  ? "border-red-200 bg-red-50 text-red-800"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <span>{warningMessage}</span>
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
