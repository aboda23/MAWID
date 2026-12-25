import { redirect } from "next/navigation";
import Link from "next/link";
import { getServerI18n } from "@/lib/i18n/server";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LoginForm } from "@/components/auth/login-form";

export default async function LoginPage() {
  const isSupabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (isSupabaseConfigured) {
    const ctx = await getAuthenticatedContext();
    if (ctx) {
      redirect(ctx.profile.role === "super_admin" ? "/admin" : "/dashboard");
    }
  }

  const { locale, t } = await getServerI18n();

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-emerald-950 via-teal-950 to-emerald-900">
      <header className="flex items-center justify-between px-6 py-3">
        <Link href="/" className="flex items-center shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/mawid-logo-light.png"
            alt="موعد — MAWID"
            className="h-12 sm:h-14 w-auto object-contain"
          />
        </Link>
        <LanguageSwitcher locale={locale} label={t.nav.switchLang} />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md border-emerald-800/30 shadow-2xl">
          <CardHeader className="text-center space-y-2">
            <div className="mx-auto flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/mawid-icon.jpg"
                alt="MAWID"
                className="h-14 w-14 rounded-2xl object-cover shadow-sm"
              />
            </div>
            <CardTitle className="text-2xl">{t.auth.title}</CardTitle>
            <CardDescription>{t.auth.subtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            {!isSupabaseConfigured ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5">
                  <p className="text-sm font-bold text-emerald-950">
                    معاينة النظام مباشرة (وضع تجريبي بدون Supabase)
                  </p>
                  <div className="grid gap-2">
                    <Link
                      href="/demo/admin"
                      className="block w-full rounded-lg bg-primary px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-emerald-900 transition-colors"
                    >
                      معاينة لوحة السوبر أدمن
                    </Link>
                    <Link
                      href="/demo/dashboard"
                      className="block w-full rounded-lg bg-secondary px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-teal-900 transition-colors"
                    >
                      معاينة لوحة المشترك (عيادة النور)
                    </Link>
                    <Link
                      href="/demo/book"
                      className="block w-full rounded-lg border border-border bg-white px-4 py-2.5 text-center text-sm font-bold text-foreground hover:bg-muted transition-colors"
                    >
                      معاينة صفحة الحجز العامة للعميل
                    </Link>
                  </div>
                  <p className="text-[11px] text-muted-foreground text-center" dir="ltr">
                    WhatsApp Linked: +201070459789
                  </p>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1.5">
                  <p className="font-bold">للتشغيل الفعلي بقاعدة بيانات حقيقية:</p>
                  <p>أضف ملف <code className="font-mono">.env.local</code> ببيانات Supabase ثم أعد تشغيل السيرفر.</p>
                </div>
              </div>
            ) : (
              <LoginForm t={t} />
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
