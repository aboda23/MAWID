import Link from "next/link";
import { ShieldAlert, Clock, ArrowRight, MessageCircle, ShieldCheck } from "lucide-react";
import { getServerI18n } from "@/lib/i18n/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/language-switcher";

export default async function SubscriptionExpiredPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { locale, t } = await getServerI18n();
  const params = await searchParams;
  const isSuspended = params.reason === "suspended";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="flex items-center justify-between border-b border-border bg-white px-6 py-4">
        <span className="text-xl font-extrabold text-primary">{t.brand}</span>
        <LanguageSwitcher locale={locale} label={t.nav.switchLang} />
      </header>

      <main className="flex flex-1 items-center justify-center p-4">
        <Card className="w-full max-w-lg text-center shadow-lg">
          <CardHeader className="space-y-4 pb-2">
            <div
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
                isSuspended
                  ? "bg-amber-100 text-amber-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {isSuspended ? (
                <ShieldAlert className="h-8 w-8" />
              ) : (
                <Clock className="h-8 w-8" />
              )}
            </div>
            <CardTitle className="text-2xl">
              {isSuspended
                ? t.subscriptionGate.suspendedTitle
                : t.subscriptionGate.expiredTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <p className="text-muted-foreground leading-relaxed">
              {isSuspended
                ? t.subscriptionGate.suspendedDesc
                : t.subscriptionGate.expiredDesc}
            </p>

            <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs font-medium text-emerald-900">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{t.subscriptionGate.dataPreserved}</span>
            </div>

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <a
                href="mailto:support@mawid.com?subject=MAWID%20Subscription%20Renewal"
                className="inline-flex"
              >
                <Button>
                  <MessageCircle className="h-4 w-4" />
                  <span>{t.subscriptionGate.contactButton}</span>
                </Button>
              </a>
              <Link href="/">
                <Button variant="outline">
                  <ArrowRight className="h-4 w-4" />
                  <span>{t.subscriptionGate.backHome}</span>
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
