import type { Subscription, SubscriptionStatus } from "@/types/database";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function calculateExpirationDate(
  startDate: Date | string,
  durationDays: number
): Date {
  if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 3650) {
    throw new Error("Duration must be an integer between 1 and 3650 days");
  }
  const start = new Date(startDate);
  if (Number.isNaN(start.getTime())) {
    throw new Error("Invalid start date");
  }
  return new Date(start.getTime() + durationDays * MS_PER_DAY);
}

export function getRemainingDays(
  expiresAt: Date | string,
  now: Date = new Date()
): number {
  const expiryMs = new Date(expiresAt).getTime();
  if (Number.isNaN(expiryMs)) return 0;
  const diff = expiryMs - now.getTime();
  if (diff <= 0) return 0;
  return Math.ceil(diff / MS_PER_DAY);
}

export function evaluateSubscriptionAccess(
  subscription: Pick<Subscription, "status" | "expires_at"> | null,
  businessIsActive = true,
  now: Date = new Date()
): {
  allowed: boolean;
  effectiveStatus: SubscriptionStatus;
  remainingDays: number;
  needsExpirationSync: boolean;
} {
  if (!businessIsActive) {
    return {
      allowed: false,
      effectiveStatus: "suspended",
      remainingDays: 0,
      needsExpirationSync: false,
    };
  }

  if (!subscription) {
    return {
      allowed: false,
      effectiveStatus: "expired",
      remainingDays: 0,
      needsExpirationSync: false,
    };
  }

  if (subscription.status === "suspended") {
    return {
      allowed: false,
      effectiveStatus: "suspended",
      remainingDays: getRemainingDays(subscription.expires_at, now),
      needsExpirationSync: false,
    };
  }

  const expiryMs = new Date(subscription.expires_at).getTime();
  const isPastExpiry = expiryMs <= now.getTime();

  if (subscription.status === "expired" || isPastExpiry) {
    return {
      allowed: false,
      effectiveStatus: "expired",
      remainingDays: 0,
      needsExpirationSync: subscription.status === "active" && isPastExpiry,
    };
  }

  return {
    allowed: true,
    effectiveStatus: "active",
    remainingDays: getRemainingDays(subscription.expires_at, now),
    needsExpirationSync: false,
  };
}

export function calculateRenewalResult(
  subscription: Pick<Subscription, "status" | "expires_at" | "duration_days">,
  daysToAdd: number,
  now: Date = new Date()
): {
  newExpiresAt: Date;
  newDurationDays: number;
  newStatus: SubscriptionStatus;
  previousStatus: SubscriptionStatus;
} {
  if (!Number.isInteger(daysToAdd) || daysToAdd < 1 || daysToAdd > 3650) {
    throw new Error("Renewal days must be an integer between 1 and 3650");
  }

  const currentExpiry = new Date(subscription.expires_at);
  const isCurrentlyUnexpired = currentExpiry.getTime() > now.getTime();

  // If active and unexpired: add to existing expiration date.
  // If expired (by status or time): start from renewal date (now).
  const baseDate =
    subscription.status !== "expired" && isCurrentlyUnexpired ? currentExpiry : now;

  const newExpiresAt = new Date(baseDate.getTime() + daysToAdd * MS_PER_DAY);

  // CRITICAL: Manual suspension must NEVER be overridden by renewal.
  const newStatus: SubscriptionStatus =
    subscription.status === "suspended" ? "suspended" : "active";

  const previousStatus: SubscriptionStatus =
    subscription.status === "suspended"
      ? "suspended"
      : isCurrentlyUnexpired && subscription.status === "active"
        ? "active"
        : "expired";

  return {
    newExpiresAt,
    newDurationDays: subscription.duration_days + daysToAdd,
    newStatus,
    previousStatus,
  };
}

export function getExpirationWarningLevel(
  remainingDays: number
): "critical_1" | "urgent_3" | "upcoming_7" | null {
  if (remainingDays <= 0) return null;
  if (remainingDays <= 1) return "critical_1";
  if (remainingDays <= 3) return "urgent_3";
  if (remainingDays <= 7) return "upcoming_7";
  return null;
}
