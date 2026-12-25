"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Building2, CreditCard, Inbox, MessageCircle } from "lucide-react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { cn } from "@/lib/utils";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/types/database";

export function AdminHeader({
  locale,
  t,
  basePath = "/admin",
}: {
  locale: Locale;
  t: Dictionary;
  basePath?: string;
}) {
  const pathname = usePathname();

  const links = [
    { href: basePath, label: t.nav.subscribers, icon: Building2 },
    { href: `${basePath}/subscriptions`, label: t.nav.subscriptions, icon: CreditCard },
    {
      href: `${basePath}/whatsapp`,
      label: locale === "ar" ? "واتساب" : "WhatsApp",
      icon: MessageCircle,
    },
    {
      href: `${basePath}/analytics`,
      label: locale === "ar" ? "التقارير" : "Analytics",
      icon: BarChart3,
    },
    {
      href: `${basePath}/inquiries`,
      label: locale === "ar" ? "طلبات الاشتراك" : "Inquiries",
      icon: Inbox,
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-2.5 gap-4">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/mawid-logo.png"
              alt="موعد — MAWID"
              className="h-11 sm:h-12 w-auto object-contain"
            />
            <div className="hidden md:block">
              <h1 className="text-sm font-extrabold text-foreground">
                {t.admin.dashboardTitle}
              </h1>
              <p className="text-[11px] text-muted-foreground">
                {t.admin.dashboardSubtitle}
              </p>
            </div>
          </div>

          <nav className="hidden sm:flex items-center gap-1 rounded-xl bg-muted/60 p-1">
            {links.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors",
                    active
                      ? "bg-white text-primary shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <LanguageSwitcher locale={locale} label={t.nav.switchLang} />
          <SignOutButton label={t.nav.logout} />
        </div>
      </div>

      {/* Mobile nav */}
      <div className="flex sm:hidden overflow-x-auto border-t border-border px-3 py-2 gap-1.5 bg-muted/30">
        {links.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold",
                active
                  ? "bg-white text-primary shadow-xs"
                  : "text-muted-foreground"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </header>
  );
}
