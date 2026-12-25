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
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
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

            {/* Native vector-sharp Hero Showcase */}
            <div className="relative mx-auto w-full max-w-[640px]">
              {/* Ambient emerald studio canvas */}
              <div className="relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] bg-gradient-to-br from-[#064e44] via-[#0d6e60] to-[#348a7a] p-3.5 pt-4 pb-5 sm:p-8 shadow-2xl shadow-emerald-950/25">
                {/* Soft radial highlights */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-16 -start-16 h-64 w-64 rounded-full bg-white/35 blur-3xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-12 -end-12 h-48 w-48 rounded-full bg-emerald-300/20 blur-2xl"
                />

                {/* Top floating WhatsApp pill */}
                <div className="relative z-20 flex justify-start sm:justify-center mb-3 sm:mb-6 ps-1 sm:ps-0">
                  <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-white/95 backdrop-blur-xs px-3 sm:px-4 py-1 sm:py-1.5 text-[10px] sm:text-xs font-bold text-[#064e44] shadow-lg shadow-emerald-950/20 ring-1 ring-white/60">
                    <span className="flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                      <MessageCircle className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                    </span>
                    <span>تذكير واتساب قبل 24 ساعة</span>
                  </div>
                </div>

                {/* Main composition (overlapping on BOTH mobile & desktop) */}
                <div className="relative z-10 pb-14 sm:pb-6">
                  {/* Dashboard card */}
                  <div className="relative rounded-2xl bg-white p-3 sm:p-5 shadow-2xl shadow-emerald-950/25 ring-1 ring-black/5 ms-6 -me-1 sm:ms-20 sm:me-0 transform rotate-[1.5deg]">
                    {/* Card header */}
                    <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-[#0B4F45] text-white shadow-sm shrink-0">
                          <CalendarCheck2 className="h-4 w-4 sm:h-5 sm:w-5" />
                        </div>
                        <div>
                          <div className="text-xs sm:text-[15px] font-extrabold text-[#083831] leading-tight">
                            لوحة موعد
                          </div>
                          <div className="text-[9px] sm:text-[11px] text-slate-500">
                            عيادة النور لطب الأسنان
                          </div>
                        </div>
                      </div>
                      <span className="rounded-full bg-[#e8f5f2] px-2 sm:px-3 py-0.5 sm:py-1 text-[9px] sm:text-[11px] font-bold text-[#0B4F45] shrink-0">
                        حجوزات اليوم
                      </span>
                    </div>

                    {/* 3 KPI tiles */}
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 mb-3 sm:mb-5">
                      <div className="rounded-xl border border-slate-100 bg-[#f6fbfa] p-2 sm:p-3 text-center">
                        <div className="text-[8px] sm:text-[10px] text-slate-500 mb-0.5">
                          إيرادات اليوم
                        </div>
                        <div className="text-[11px] sm:text-lg font-black text-[#083831] tabular-nums whitespace-nowrap">
                          4,150{" "}
                          <span className="text-[8px] sm:text-[10px] font-bold text-slate-500">
                            ج.م
                          </span>
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-100 bg-[#f6fbfa] p-2 sm:p-3 text-center">
                        <div className="text-[8px] sm:text-[10px] text-slate-500 mb-0.5">
                          حجوزات اليوم
                        </div>
                        <div className="text-xs sm:text-lg font-black text-[#083831] tabular-nums">
                          14
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-100 bg-[#f6fbfa] p-2 sm:p-3 text-center">
                        <div className="text-[8px] sm:text-[10px] text-slate-500 mb-0.5">
                          نسبة الحضور
                        </div>
                        <div className="text-xs sm:text-lg font-black text-[#0B4F45] tabular-nums">
                          96%
                        </div>
                      </div>
                    </div>

                    {/* Mobile: crisp upcoming appointment rows */}
                    <div className="space-y-1.5 sm:hidden pb-2">
                      {[
                        { time: "10:00", title: "تنظيف الأسنان" },
                        { time: "11:30", title: "حشوة تجميلية" },
                        { time: "12:15", title: "متابعة تقويم" },
                      ].map((apt) => (
                        <div
                          key={apt.time}
                          className="flex items-center gap-2 rounded-lg border border-slate-100 bg-[#f8fcfa] px-2.5 py-1.5 text-[10px]"
                        >
                          <span
                            className="font-mono font-bold text-[#0B4F45] tabular-nums"
                            dir="ltr"
                          >
                            {apt.time}
                          </span>
                          <span className="font-semibold text-[#083831] truncate">
                            {apt.title}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Desktop: crisp weekly bar chart */}
                    <div className="hidden sm:grid grid-cols-6 gap-2 items-end h-24 pt-2">
                      {[
                        { day: "السبت", h: "42%", active: false },
                        { day: "الأحد", h: "64%", active: false },
                        { day: "الإثنين", h: "55%", active: false },
                        { day: "الثلاثاء", h: "96%", active: true },
                        { day: "الأربعاء", h: "72%", active: false },
                        { day: "الخميس", h: "62%", active: false },
                      ].map((bar) => (
                        <div
                          key={bar.day}
                          className="flex flex-col items-center justify-end gap-1.5 h-full"
                        >
                          <div
                            className={`w-full rounded-lg transition-all ${
                              bar.active
                                ? "bg-gradient-to-t from-[#0B4F45] to-[#12907b] shadow-md shadow-emerald-900/25"
                                : "bg-[#dceee9]"
                            }`}
                            style={{ height: bar.h }}
                          />
                          <span
                            className={`text-[10px] ${
                              bar.active
                                ? "font-extrabold text-[#0B4F45]"
                                : "font-medium text-slate-500"
                            }`}
                          >
                            {bar.day}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Overlapping mobile booking card (stays overlapping on mobile too!) */}
                  <div className="absolute z-20 bottom-0 end-0 w-[138px] sm:w-[190px] rounded-[1.2rem] sm:rounded-[1.5rem] bg-white p-1.5 sm:p-2 shadow-2xl shadow-emerald-950/35 ring-1 ring-black/5 transform -rotate-[3deg]">
                    <div className="overflow-hidden rounded-[0.95rem] sm:rounded-[1.15rem] border border-slate-100">
                      <div className="bg-gradient-to-br from-[#0B4F45] to-[#0f6b5d] px-2.5 py-2 sm:px-3.5 sm:py-3 text-white">
                        <div className="text-[8px] sm:text-[10px] text-emerald-200 font-semibold">
                          موعد
                        </div>
                        <div className="text-[10px] sm:text-xs font-extrabold leading-snug mt-0.5">
                          عيادة النور لطب الأسنان
                        </div>
                      </div>
                      <div className="p-2 sm:p-3 space-y-1.5 sm:space-y-2.5 bg-white">
                        <div className="space-y-1 sm:space-y-1.5">
                          <div className="text-[8px] sm:text-[10px] font-bold text-slate-500">
                            اختر الخدمة
                          </div>
                          <div className="flex items-center justify-between gap-1 rounded-md sm:rounded-lg border border-[#0B4F45] bg-[#f1faf8] px-1.5 py-1 sm:px-2 sm:py-1.5 text-[8px] sm:text-[10px]">
                            <span className="font-bold text-[#083831] truncate">
                              تنظيف الأسنان
                            </span>
                            <span className="font-bold text-[#0B4F45] whitespace-nowrap">
                              300 ج.م
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1 rounded-md sm:rounded-lg border border-slate-200 bg-white px-1.5 py-1 sm:px-2 sm:py-1.5 text-[8px] sm:text-[10px]">
                            <span className="font-semibold text-slate-700 truncate">
                              حشوة تجميلية
                            </span>
                            <span className="font-semibold text-slate-500 whitespace-nowrap">
                              450 ج.م
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="text-[8px] sm:text-[10px] font-bold text-slate-500">
                            اختر الوقت
                          </div>
                          <div
                            className="grid grid-cols-3 gap-0.5 sm:gap-1 text-[8px] sm:text-[10px] font-bold tabular-nums"
                            dir="ltr"
                          >
                            <span className="rounded bg-[#0B4F45] py-0.5 sm:py-1 text-center text-white">
                              10:00
                            </span>
                            <span className="rounded bg-slate-100 py-0.5 sm:py-1 text-center text-slate-600">
                              11:30
                            </span>
                            <span className="rounded bg-slate-100 py-0.5 sm:py-1 text-center text-slate-600">
                              12:15
                            </span>
                          </div>
                        </div>

                        <div className="rounded-md sm:rounded-lg bg-[#0B4F45] py-1 sm:py-1.5 text-center text-[9px] sm:text-[11px] font-bold text-white shadow-sm">
                          تأكيد الحجز
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Floating confirmation pill (visible on mobile AND desktop!) */}
                  <div className="inline-flex items-center gap-1.5 absolute z-30 bottom-1.5 start-1 sm:bottom-14 sm:start-auto sm:end-[202px] rounded-full bg-white px-3 py-1 sm:px-3.5 sm:py-1.5 text-[10px] sm:text-[11px] font-bold text-[#083831] shadow-lg shadow-emerald-950/20 ring-1 ring-emerald-100">
                    <CheckCircle2 className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-emerald-600" />
                    <span>تم تأكيد الحجز</span>
                  </div>
                </div>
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
