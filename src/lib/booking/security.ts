import { createHash } from "node:crypto";

/**
 * Compute a SHA-256 hex digest for storing and verifying booking management tokens
 * without exposing raw tokens in logs or public queries.
 */
export function hashManagementToken(token: string): string {
  return createHash("sha256").update(token.trim()).digest("hex");
}

export function isManagementTokenExpired(
  expiresAt: string | null | undefined,
  now: Date = new Date()
): boolean {
  if (!expiresAt) return false;
  const ms = new Date(expiresAt).getTime();
  if (Number.isNaN(ms)) return false;
  return ms <= now.getTime();
}

// Lightweight sliding-window rate limiter for public lookup & management endpoints.
// In multi-instance production deployments, back this with Redis / Upstash or Supabase RPC.
const buckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 10,
  windowMs = 60_000,
  nowMs: number = Date.now()
): { allowed: boolean; remaining: number } {
  const cutoff = nowMs - windowMs;
  const existing = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);

  if (existing.length >= maxRequests) {
    buckets.set(key, existing);
    return { allowed: false, remaining: 0 };
  }

  existing.push(nowMs);
  buckets.set(key, existing);
  return { allowed: true, remaining: Math.max(0, maxRequests - existing.length) };
}

export function resetRateLimitBuckets() {
  buckets.clear();
}
