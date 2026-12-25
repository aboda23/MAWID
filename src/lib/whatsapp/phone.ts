export const COUNTRY_CODES = [
  { code: "+966", labelAr: "السعودية (+966)", labelEn: "Saudi Arabia (+966)" },
  { code: "+971", labelAr: "الإمارات (+971)", labelEn: "UAE (+971)" },
  { code: "+965", labelAr: "الكويت (+965)", labelEn: "Kuwait (+965)" },
  { code: "+973", labelAr: "البحرين (+973)", labelEn: "Bahrain (+973)" },
  { code: "+974", labelAr: "قطر (+974)", labelEn: "Qatar (+974)" },
  { code: "+968", labelAr: "عمان (+968)", labelEn: "Oman (+968)" },
  { code: "+20", labelAr: "مصر (+20)", labelEn: "Egypt (+20)" },
  { code: "+962", labelAr: "الأردن (+962)", labelEn: "Jordan (+962)" },
] as const;

/**
 * Normalize a phone number into strict E.164 international format (+<digits>).
 * Strips spaces, hyphens, parentheses, and leading local zero when combined with countryCode.
 */
export function normalizePhoneE164(rawPhone: string, countryCode = "+966"): string {
  const cleaned = rawPhone.replace(/[^\d+]/g, "");
  if (!cleaned) return "";

  if (cleaned.startsWith("+")) {
    return `+${cleaned.slice(1).replace(/\D/g, "")}`;
  }

  if (cleaned.startsWith("00")) {
    return `+${cleaned.slice(2).replace(/\D/g, "")}`;
  }

  const ccDigits = countryCode.replace(/\D/g, "");
  const localDigits = cleaned.startsWith("0") ? cleaned.slice(1) : cleaned;

  if (localDigits.startsWith(ccDigits) && localDigits.length >= ccDigits.length + 7) {
    return `+${localDigits}`;
  }

  return `+${ccDigits}${localDigits}`;
}

export function isValidE164(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(phone);
}

/**
 * Build an official WhatsApp click-to-chat URL (https://wa.me/<digits>).
 */
export function buildWhatsAppLink(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  return `https://wa.me/${digits}`;
}

/**
 * Accepts either a full wa.me link (e.g. https://wa.me/201116939631)
 * or a raw phone number (e.g. 01116939631 / +201116939631)
 * and returns normalized { e164, link }.
 */
export function parseWhatsAppInput(
  input: string,
  defaultCountryCode = "+20"
): { e164: string; link: string } {
  const trimmed = input.trim();
  if (!trimmed) return { e164: "", link: "" };

  const waMatch = trimmed.match(/wa\.me\/(\d{7,15})/i);
  if (waMatch) {
    const digits = waMatch[1];
    return { e164: `+${digits}`, link: `https://wa.me/${digits}` };
  }

  const e164 = normalizePhoneE164(trimmed, defaultCountryCode);
  return { e164, link: buildWhatsAppLink(e164) };
}
