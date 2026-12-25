import { cookies } from "next/headers";
import type { Locale } from "@/types/database";
import { getDictionary } from "./dictionaries";

export const LOCALE_COOKIE = "mawid_locale";

export async function getServerLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const value = cookieStore.get(LOCALE_COOKIE)?.value;
  return value === "en" ? "en" : "ar";
}

export async function getServerI18n() {
  const locale = await getServerLocale();
  return {
    locale,
    dir: locale === "ar" ? ("rtl" as const) : ("ltr" as const),
    t: getDictionary(locale),
  };
}
