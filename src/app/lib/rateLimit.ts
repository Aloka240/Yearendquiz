interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateLimitBucket>();
const MAX_BUCKETS = 5000;

function sanitizeIp(raw: string): string {
  const cleaned = raw.trim().slice(0, 64);
  return cleaned || "unknown";
}

/**
 * Collapses IPv6 addresses to their /64 prefix so mobile carriers rotating
 * host interface identifiers cannot trivially bypass per-IP rate limits.
 */
function normalizeIpKey(ip: string): string {
  if (!ip || ip === "unknown" || !ip.includes(":")) {
    return ip;
  }

  // Strip zone IDs if any (e.g. fe80::1%eth0)
  const noZone = ip.split("%")[0] ?? ip;

  // Preserve IPv4-mapped IPv6 addresses (e.g. ::ffff:192.0.2.1)
  if (noZone.includes(".")) {
    const lastColon = noZone.lastIndexOf(":");
    return lastColon !== -1 ? noZone.slice(lastColon + 1) : noZone;
  }

  const [head, tail] = noZone.split("::");
  const headParts = head ? head.split(":").filter(Boolean) : [];
  const tailParts = tail ? tail.split(":").filter(Boolean) : [];
  const missing = Math.max(0, 8 - (headParts.length + tailParts.length));
  const full = [
    ...headParts,
    ...new Array<string>(missing).fill("0"),
    ...tailParts,
  ]
    .slice(0, 8)
    .map((h) => h.padStart(4, "0").toLowerCase());

  if (full.length < 4) return noZone.toLowerCase();
  return `${full.slice(0, 4).join(":")}/64`;
}

function getClientIp(request: Request): string {
  // Prefer platform-set single-value headers over client-modifiable x-forwarded-for.
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return normalizeIpKey(sanitizeIp(cfIp));

  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  if (vercelIp) return normalizeIpKey(sanitizeIp(vercelIp.split(",")[0] ?? ""));

  const realIp = request.headers.get("x-real-ip");
  if (realIp) return normalizeIpKey(sanitizeIp(realIp));

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return normalizeIpKey(sanitizeIp(forwarded.split(",")[0] ?? ""));
  }

  return "unknown";
}

function pruneExpired(now: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
  if (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey) buckets.delete(oldestKey);
  }
}

function checkInMemoryRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number,
): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
  const now = Date.now();
  pruneExpired(now);

  const existing = buckets.get(bucketKey);

  if (!existing || existing.resetAt <= now) {
    buckets.set(bucketKey, {
      count: 1,
      resetAt: now + windowMs,
    });
    return { allowed: true };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true };
}

async function checkUpstashRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number,
): Promise<{ allowed: true } | { allowed: false; retryAfterSeconds: number } | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;

  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  const endpoint = `${url.replace(/\/+$/, "")}/pipeline`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", bucketKey],
        ["EXPIRE", bucketKey, windowSeconds, "NX"],
        ["TTL", bucketKey],
      ]),
      cache: "no-store",
    });

    if (!res.ok) return null;

    const results = (await res.json()) as Array<{ result?: number }>;
    const count = Number(results?.[0]?.result ?? 0);
    const ttl = Number(results?.[2]?.result ?? windowSeconds);

    if (count > maxRequests) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, ttl > 0 ? ttl : windowSeconds),
      };
    }

    return { allowed: true };
  } catch {
    // Fail open to in-memory fallback on transient Redis errors.
    return null;
  }
}

export async function checkRateLimit(
  request: Request,
  options: {
    key: string;
    maxRequests: number;
    windowMs: number;
    scope?: "ip" | "global";
  },
): Promise<{ allowed: true } | { allowed: false; retryAfterSeconds: number }> {
  const bucketKey =
    options.scope === "global"
      ? `rl:${options.key}:global`
      : `rl:${options.key}:${getClientIp(request)}`;

  const distributed = await checkUpstashRateLimit(
    bucketKey,
    options.maxRequests,
    options.windowMs,
  );
  if (distributed) return distributed;

  return checkInMemoryRateLimit(bucketKey, options.maxRequests, options.windowMs);
}
