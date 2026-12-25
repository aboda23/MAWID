import type { Booking, BookingStatus } from "@/types/database";

const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending: ["confirmed", "waiting", "cancelled", "no_show"],
  confirmed: ["waiting", "completed", "cancelled", "no_show"],
  waiting: ["completed", "cancelled", "no_show"],
  completed: [],
  cancelled: [],
  no_show: ["confirmed"],
};

export function isValidStatusTransition(
  from: BookingStatus,
  to: BookingStatus
): boolean {
  if (from === to) return false;
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getAllowedNextStatuses(current: BookingStatus): BookingStatus[] {
  return ALLOWED_TRANSITIONS[current] ?? [];
}

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  {
    ar: string;
    en: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  pending: {
    ar: "قيد الانتظار",
    en: "Pending",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    dotClass: "bg-slate-500",
  },
  confirmed: {
    ar: "مؤكد",
    en: "Confirmed",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-600",
  },
  waiting: {
    ar: "في الانتظار",
    en: "Waiting",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
  },
  completed: {
    ar: "مكتمل",
    en: "Completed",
    badgeClass: "bg-teal-100 text-teal-800 border-teal-200",
    dotClass: "bg-teal-600",
  },
  cancelled: {
    ar: "ملغي",
    en: "Cancelled",
    badgeClass: "bg-red-100 text-red-700 border-red-200",
    dotClass: "bg-red-500",
  },
  no_show: {
    ar: "لم يحضر",
    en: "No-show",
    badgeClass: "bg-orange-100 text-orange-800 border-orange-200",
    dotClass: "bg-orange-500",
  },
};

export interface CustomerSummary {
  phoneKey: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  total_bookings: number;
  completed_bookings: number;
  cancelled_bookings: number;
  last_visit: string | null;
  total_spending: number;
}

export function normalizePhoneKey(phone: string): string {
  return phone.replace(/[^\d+]/g, "");
}

export function aggregateCustomersFromBookings(
  bookings: Booking[]
): CustomerSummary[] {
  const map = new Map<string, CustomerSummary>();

  for (const b of bookings) {
    const key = normalizePhoneKey(b.customer_phone) || b.customer_phone.trim();
    const existing = map.get(key) ?? {
      phoneKey: key,
      customer_name: b.customer_name,
      customer_phone: b.customer_phone,
      customer_email: b.customer_email || "",
      total_bookings: 0,
      completed_bookings: 0,
      cancelled_bookings: 0,
      last_visit: null,
      total_spending: 0,
    };

    existing.total_bookings += 1;
    if (b.status === "completed") {
      existing.completed_bookings += 1;
      existing.total_spending += Number(b.price_snapshot || 0);
    } else if (b.status === "cancelled") {
      existing.cancelled_bookings += 1;
    }

    if (!existing.customer_email && b.customer_email) {
      existing.customer_email = b.customer_email;
    }

    if (!existing.last_visit || b.appointment_date > existing.last_visit) {
      existing.last_visit = b.appointment_date;
      existing.customer_name = b.customer_name;
    }

    map.set(key, existing);
  }

  return Array.from(map.values()).sort((a, b) =>
    (b.last_visit ?? "").localeCompare(a.last_visit ?? "")
  );
}
