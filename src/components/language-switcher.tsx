"use client";

import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/types/database";

export function LanguageSwitcher({
  locale,
  label,
}: {
  locale: Locale;
  label: string;
}) {
  const router = useRouter();

  const toggleLocale = async () => {
    const nextLocale: Locale = locale === "ar" ? "en" : "ar";
    document.cookie = `mawid_locale=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };

  return (
    <Button variant="outline" size="sm" onClick={toggleLocale} type="button">
      <Languages className="h-4 w-4 text-primary" />
      <span>{label}</span>
    </Button>
  );
}
