import type { Metadata } from "next";
import { Cairo, Plus_Jakarta_Sans } from "next/font/google";
import { getServerI18n } from "@/lib/i18n/server";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  weight: ["400", "500", "600", "700", "800"],
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "موعد | MAWID — مواعيدك كلها في مكان واحد",
  description:
    "منصة موعد تساعد العيادات ومراكز التجميل على تنظيم الحجوزات وإدارة المواعيد بسهولة، مع تأكيدات وتذكيرات تلقائية عبر واتساب.",
  icons: {
    icon: "/mawid-icon.jpg",
    apple: "/mawid-icon.jpg",
  },
  openGraph: {
    title: "موعد | MAWID — مواعيدك كلها في مكان واحد",
    description:
      "منصة حجز المواعيد وإدارة العيادات والصالونات مع رابط حجز خاص وتذكيرات واتساب التلقائية.",
    type: "website",
    locale: "ar_SA",
    siteName: "MAWID — موعد",
  },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { locale, dir } = await getServerI18n();

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${cairo.variable} ${jakarta.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
