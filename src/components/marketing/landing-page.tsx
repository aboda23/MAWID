"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  BarChart3,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  LayoutDashboard,
  Menu,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SubscriptionRequestForm } from "@/components/marketing/subscription-request-form";

const NAV_LINKS = [
  { href: "#hero", label: "الرئيسية" },
  { href: "#features", label: "المميزات" },
  { href: "#how-it-works", label: "كيف يعمل؟" },
  { href: "#pricing", label: "الأسعار" },
  { href: "#faq", label: "الأسئلة الشائعة" },
  { href: "#contact", label: "تواصل معنا" },
];

const PROBLEMS = [
  "الحجوزات العشوائية عبر الرسائل والمكالمات",
  "تداخل المواعيد والحجز المزدوج",
  "نسيان العملاء لمواعيدهم وعدم الحضور",
  "الوقت الضائع في الرد المتكرر على الاستفسارات",
  "صعوبة متابعة الحجوزات اليومية والأداء",
];

const SOLUTIONS = [
  "رابط حجز خاص لكل عيادة أو صالون",
  "عرض المواعيد المتاحة فقط حسب الدوام الفعلي",
  "حماية قاعدة البيانات من الحجز المزدوج",
  "إدارة جميع المواعيد والخدمات من لوحة واحدة",
  "تأكيدات وتذكيرات تلقائية عبر واتساب",
];

const FEATURES = [
  {
    icon: Smartphone,
    title: "حجز إلكتروني فوري",
    desc: "يحجز العميل موعده مباشرة من رابط منشأتك في ثوانٍ بدون إنشاء حساب أو تحميل تطبيق.",
  },
  {
    icon: LayoutDashboard,
    title: "لوحة تحكم شاملة",
    desc: "إدارة الخدمات، الأسعار، الأطباء والموظفين، وساعات العمل والأوقات المغلقة بسهولة.",
  },
  {
    icon: MessageCircle,
    title: "إشعارات واتساب تلقائية",
    desc: "تأكيد فوري بعد الحجز وتذكير قبل الموعد بـ 24 ساعة مع رابط إدارة الموعد عبر Meta Cloud API.",
  },
  {
    icon: CalendarCheck2,
    title: "إدارة متكاملة للمواعيد",
    desc: "تقويم يومي وأسبوعي وشهري مع حالات الحجز الكاملة وإعادة الجدولة والإلغاء.",
  },
  {
    icon: BarChart3,
    title: "إحصائيات وتقارير شهرية",
    desc: "متابعة عدد الحجوزات، معدل الحضور، أداء الخدمات والموظفين، مع تصدير CSV.",
  },
  {
    icon: ShieldCheck,
    title: "اشتراك بسيط بدون عمولة",
    desc: "اشتراك واضح وثابت بدون أي عمولة على كل حجز مع عزل كامل لبيانات كل منشأة.",
  },
];

const PLANS = [
  {
    id: "free" as const,
    name: "المجانية",
    price: "0",
    period: "شهرياً",
    highlight: false,
    items: [
      "حتى 30 حجزاً شهرياً",
      "صفحة حجز إلكترونية أساسية",
      "إدارة أساسية للمواعيد",
    ],
  },
  {
    id: "growth" as const,
    name: "النمو",
    price: "99",
    period: "ر.س / شهرياً",
    highlight: true,
    items: [
      "حتى 300 حجز شهرياً",
      "إدارة كاملة للمواعيد والتقويم",
      "إشعارات وتذكيرات واتساب",
      "تقارير أساسية",
    ],
  },
  {
    id: "unlimited" as const,
    name: "المفتوحة",
    price: "149",
    period: "ر.س / شهرياً",
    highlight: false,
    items: [
      "حجوزات غير محدودة",
      "لوحة تحكم كاملة للموظفين والخدمات",
      "إشعارات وتذكيرات واتساب",
      "تحليلات وتقارير متقدمة وتصدير CSV",
    ],
  },
];

const FAQS = [
  {
    q: "هل العميل محتاج يعمل حساب؟",
    a: "لا، يمكن للعميل اختيار الخدمة والموعد وإتمام الحجز مباشرة بدون إنشاء حساب أو كلمة مرور.",
  },
  {
    q: "هل العميل محتاج يحمل تطبيق؟",
    a: "لا، منصة موعد تعمل بالكامل من متصفح الجوال والكمبيوتر عبر رابط الحجز الخاص بمنشأتك.",
  },
  {
    q: "هل كل منشأة لها رابط حجز خاص؟",
    a: "نعم، تحصل كل عيادة أو صالون على رابط فريد خاص بها مثل mawid.com/اسم-المنشأة.",
  },
  {
    q: "هل موعد بياخد عمولة على الحجوزات؟",
    a: "لا، موعد يعتمد على اشتراك واضح بدون أي عمولة على الحجوزات.",
  },
  {
    q: "هل التذكير بيتم عن طريق واتساب؟",
    a: "نعم، عند تفعيل وربط إعدادات واتساب المعتمدة من Meta، تُرسل رسائل التأكيد والتذكير تلقائياً للعملاء.",
  },
  {
    q: "هل أقدر أضيف أكثر من موظف أو طبيب؟",
    a: "نعم، يمكنك إضافة جميع الأطباء والموظفين، ربط كل موظف بالخدمات التي يقدمها، وتحديد جدول دوام خاص بكل واحد.",
  },
  {
    q: "ماذا يحدث عند انتهاء الاشتراك؟",
    a: "يتم إيقاف لوحة التحكم وصفحة الحجز العامة مؤقتاً لحين التجديد، مع الحفاظ الكامل على جميع البيانات وسجل المواعيد.",
  },
  {
    q: "كيف يمكنني تجديد الاشتراك؟",
    a: "يمكنك التواصل مع إدارة منصة موعد ليتم تجديد اشتراكك وإعادة تفعيل حسابك فوراً.",
  },
];

export function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [openFaq, setOpenFaq] = React.useState<number | null>(0);
  const [selectedPlan, setSelectedPlan] = React.useState<"free" | "growth" | "unlimited">("growth");

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-2.5">
          <Link href="/" className="flex items-center shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/mawid-logo.png"
              alt="موعد — MAWID"
              className="h-12 sm:h-14 w-auto object-contain"
            />
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold text-muted-foreground">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="hover:text-primary transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                تسجيل الدخول
              </Button>
            </Link>
            <a href="#contact">
              <Button size="sm">اشترك الآن</Button>
            </a>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden rounded-lg p-2 text-muted-foreground hover:bg-muted"
            aria-label="القائمة"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-border bg-white px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-2.5 text-sm font-semibold">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-1 text-foreground hover:text-primary"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <div className="flex gap-2 pt-2 border-t border-border">
              <Link href="/login" className="flex-1">
                <Button variant="outline" className="w-full" size="sm">
                  تسجيل الدخول
                </Button>
              </Link>
              <a
                href="#contact"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1"
              >
                <Button className="w-full" size="sm">
                  اشترك الآن
                </Button>
              </a>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Hero Section */}
        <section id="hero" className="bg-white border-b border-border py-16 sm:py-24 px-4 sm:px-6">
          <div className="mx-auto max-w-7xl grid gap-12 lg:grid-cols-2 items-center">
            <div className="space-y-6 text-center lg:text-start">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-primary">
                <CalendarCheck2 className="h-3.5 w-3.5" />
                <span>منصة SaaS متكاملة للعيادات ومراكز التجميل</span>
              </div>
              <h1 className="text-4xl sm:text-5xl font-extrabold leading-tight text-foreground">
                مواعيدك كلها في مكان واحد.
              </h1>
              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-xl mx-auto lg:mx-0">
                موعد يساعد العيادات والصالونات على تنظيم الحجوزات وإدارة المواعيد بسهولة، مع تأكيدات وتذكيرات تلقائية عبر واتساب.
              </p>
              <div className="flex flex-wrap justify-center lg:justify-start gap-3 pt-2">
                <a href="#contact">
                  <Button size="lg">ابدأ اشتراكك</Button>
                </a>
                <a href="#features">
                  <Button variant="outline" size="lg">
                    اكتشف المميزات
                  </Button>
                </a>
              </div>
            </div>

            {/* Clean representative product mockup */}
            <div className="rounded-2xl border border-border bg-background p-4 sm:p-6 shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-primary text-white flex items-center justify-center">
                    <CalendarCheck2 className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold">لوحة مواعيد المنشأة</div>
                    <div className="text-[11px] text-muted-foreground" dir="ltr">
                      mawid.com/your-clinic
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[11px] font-bold">
                  نشط
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl border border-border bg-white p-3">
                  <div className="text-[11px] text-muted-foreground">اليوم</div>
                  <div className="text-lg font-extrabold text-foreground">المواعيد</div>
                </div>
                <div className="rounded-xl border border-border bg-white p-3">
                  <div className="text-[11px] text-muted-foreground">تذكير تلقائي</div>
                  <div className="text-lg font-extrabold text-primary">واتساب</div>
                </div>
                <div className="rounded-xl border border-border bg-white p-3">
                  <div className="text-[11px] text-muted-foreground">التعارض</div>
                  <div className="text-lg font-extrabold text-secondary">محمي</div>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                {[
                  { time: "10:00", title: "استشارة / خدمة أولى", badge: "مؤكد" },
                  { time: "11:30", title: "موعد مجدول للعميل", badge: "قيد الانتظار" },
                ].map((row) => (
                  <div
                    key={row.time}
                    className="flex items-center justify-between rounded-xl border border-border bg-white px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-primary" dir="ltr">
                        {row.time}
                      </span>
                      <span className="font-semibold">{row.title}</span>
                    </div>
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      {row.badge}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Problem & Solution */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="border-red-100 bg-white">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2 text-red-700">
                  <AlertCircle className="h-5 w-5" />
                  <span>التحديات اليومية بدون نظام</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm text-muted-foreground">
                {PROBLEMS.map((p) => (
                  <div key={p} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-400 shrink-0" />
                    <span>{p}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-emerald-200 bg-emerald-50/40">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2 text-primary">
                  <CheckCircle2 className="h-5 w-5" />
                  <span>كيف يحلّ موعد هذه المشاكل؟</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm text-emerald-950 font-medium">
                {SOLUTIONS.map((s) => (
                  <div key={s} className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-primary shrink-0" />
                    <span>{s}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="bg-white border-y border-border py-16 px-4 sm:px-6">
          <div className="mx-auto max-w-7xl space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <h2 className="text-3xl font-extrabold">مميزات منصة موعد</h2>
              <p className="text-sm text-muted-foreground">
                كل ما تحتاجه العيادة أو مركز التجميل لتنظيم المواعيد وتقليل الغياب
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <Card key={f.title} className="hover:border-primary/40 transition-colors">
                    <CardHeader className="space-y-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-primary">
                        <Icon className="h-5 w-5" />
                      </div>
                      <CardTitle className="text-base">{f.title}</CardTitle>
                    </CardHeader>
                    <CardContent className="text-sm text-muted-foreground leading-relaxed">
                      {f.desc}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 sm:px-6 py-16 space-y-10">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <h2 className="text-3xl font-extrabold">كيف يعمل موعد؟</h2>
            <p className="text-sm text-muted-foreground">ثلاث خطوات بسيطة لتبدأ استقبال الحجوزات</p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                num: "1",
                title: "اشترك في موعد",
                desc: "أرسل طلب اشتراكك ويقوم فريقنا بإنشاء حساب منشأتك وتجهيز بيانات الدخول.",
              },
              {
                num: "2",
                title: "جهّز خدماتك ومواعيد العمل",
                desc: "أضف الخدمات والأسعار والأطباء أو الموظفين وحدد أوقات الدوام والإجازات.",
              },
              {
                num: "3",
                title: "شارك رابط الحجز واستقبل حجوزاتك",
                desc: "شارك رابطك الخاص مع العملاء لاستقبال الحجوزات الفورية وتنظيم يومك.",
              },
            ].map((step) => (
              <Card key={step.num} className="text-center">
                <CardContent className="p-6 space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white text-xl font-extrabold">
                    {step.num}
                  </div>
                  <h3 className="font-bold text-lg">{step.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {step.desc}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Product Preview */}
        <section className="bg-muted/40 border-y border-border py-16 px-4 sm:px-6">
          <div className="mx-auto max-w-7xl space-y-8">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-extrabold">نظرة على تجربة موعد</h2>
              <p className="text-sm text-muted-foreground">
                مكونات فعلية مبنية داخل المنصة لإدارة الحجز والتواصل والتقارير
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: Smartphone,
                  title: "صفحة الحجز العامة",
                  desc: "تدفق من 6 خطوات متوافق مع الجوال بدون تسجيل حساب.",
                },
                {
                  icon: Clock,
                  title: "التقويم اليومي والأسبوعي",
                  desc: "تصفية حسب الموظف أو الخدمة مع تأكيد وإلغاء وإعادة جدولة.",
                },
                {
                  icon: MessageCircle,
                  title: "رسائل واتساب",
                  desc: "قوالب عربية معتمدة للتأكيد والتذكير ورابط إدارة الموعد.",
                },
                {
                  icon: BarChart3,
                  title: "التقارير الشهرية",
                  desc: "متابعة الحجوزات ومعدل الحضور شهراً بشهر مع تصدير CSV.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.title} className="bg-white">
                    <CardContent className="p-5 space-y-2">
                      <Icon className="h-6 w-6 text-secondary" />
                      <h3 className="font-bold text-sm">{item.title}</h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {item.desc}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-7xl px-4 sm:px-6 py-16 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-3xl font-extrabold">باقات الاشتراك</h2>
            <p className="text-sm text-muted-foreground">
              بدون عمولة على الحجوزات. يتم تفعيل الحسابات يدوياً عبر إدارة موعد بعد اعتماد الطلب.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {PLANS.map((plan) => (
              <Card
                key={plan.id}
                className={`flex flex-col ${
                  plan.highlight ? "border-primary ring-2 ring-primary/20 shadow-lg" : ""
                }`}
              >
                <CardHeader className="text-center space-y-2">
                  <CardTitle className="text-xl">{plan.name}</CardTitle>
                  <div className="pt-2">
                    <span className="text-4xl font-extrabold text-primary">
                      {plan.price}
                    </span>
                    <span className="ms-1.5 text-sm text-muted-foreground">
                      {plan.period}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col justify-between space-y-6">
                  <ul className="space-y-2.5 text-sm">
                    {plan.items.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-primary shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <a href="#contact" onClick={() => setSelectedPlan(plan.id)}>
                    <Button
                      variant={plan.highlight ? "default" : "outline"}
                      className="w-full"
                    >
                      اطلب باقة {plan.name}
                    </Button>
                  </a>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Contact / Subscription Request */}
        <section id="contact" className="bg-white border-y border-border py-16 px-4 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-extrabold">اطلب اشتراكك الآن</h2>
              <p className="text-sm text-muted-foreground">
                أدخل بيانات منشأتك وسيتواصل معك فريق موعد لتفعيل حسابك
              </p>
            </div>
            <Card>
              <CardContent className="p-6">
                <SubscriptionRequestForm
                  key={selectedPlan}
                  selectedPlan={selectedPlan}
                />
              </CardContent>
            </Card>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl px-4 sm:px-6 py-16 space-y-8">
          <h2 className="text-3xl font-extrabold text-center">الأسئلة الشائعة</h2>
          <div className="space-y-2.5">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl border border-border bg-white overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between px-5 py-4 text-start font-bold text-sm cursor-pointer hover:bg-muted/30"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-muted-foreground transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed border-t border-border/50 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-emerald-950 text-emerald-100 py-12 px-4 sm:px-6">
        <div className="mx-auto max-w-7xl grid gap-8 sm:grid-cols-3">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/mawid-logo-light.png"
                alt="موعد — MAWID"
                className="h-12 sm:h-14 w-auto object-contain"
              />
            </div>
            <p className="text-xs text-emerald-200/80 leading-relaxed">
              منصة حجز المواعيد وإدارة العيادات ومراكز التجميل مع تذكيرات واتساب التلقائية.
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <div className="font-bold text-white mb-2">روابط سريعة</div>
            <div className="flex flex-col space-y-1.5 text-emerald-200/85">
              {NAV_LINKS.map((l) => (
                <a key={l.href} href={l.href} className="hover:text-white">
                  {l.label}
                </a>
              ))}
              <Link href="/booking/lookup" className="hover:text-white">
                استرجاع رابط حجز
              </Link>
              <Link href="/login" className="hover:text-white">
                تسجيل الدخول
              </Link>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="font-bold text-white mb-2">تواصل وقانوني</div>
            <p className="text-emerald-200/80">
              للتواصل والاشتراك: أرسل طلبك من النموذج وسيتواصل معك فريق موعد.
            </p>
            <p className="text-emerald-200/80">
              يتم إعداد رقم واتساب الدعم الرسمي والبريد عند الإطلاق عبر إعدادات المنصة.
            </p>
            <div className="pt-2 flex flex-wrap gap-4 text-emerald-300/80">
              <a href="#contact" className="hover:text-white">اطلب الاشتراك</a>
              <Link href="/booking/lookup" className="hover:text-white">استعلام عن حجز</Link>
            </div>
            <div className="pt-2 flex flex-wrap gap-4 text-emerald-300/70">
              <span title="سيتم نشرها عند الإطلاق">سياسة الخصوصية</span>
              <span title="سيتم نشرها عند الإطلاق">شروط الخدمة</span>
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-7xl border-t border-emerald-900 mt-8 pt-6 text-center text-xs text-emerald-300/70">
          © {new Date().getFullYear()} MAWID (موعد). جميع الحقوق محفوظة.
        </div>
      </footer>
    </div>
  );
}
