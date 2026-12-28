const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

interface AttemptRecord {
  count: number;
  windowStart: number;
}

const attemptsByIp = new Map<string, AttemptRecord>();

export function getClientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

export function checkLoginRateLimit(
  ip: string,
  now = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  const record = attemptsByIp.get(ip);
  if (!record) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (now - record.windowStart >= WINDOW_MS) {
    attemptsByIp.delete(ip);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (record.count >= MAX_ATTEMPTS) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((record.windowStart + WINDOW_MS - now) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLoginAttempt(ip: string, now = Date.now()): void {
  const existing = attemptsByIp.get(ip);
  if (!existing || now - existing.windowStart >= WINDOW_MS) {
    attemptsByIp.set(ip, { count: 1, windowStart: now });
    return;
  }
  existing.count += 1;
}

export function resetLoginRateLimit(ip: string): void {
  attemptsByIp.delete(ip);
}

export function clearAllLoginRateLimits(): void {
  attemptsByIp.clear();
}
