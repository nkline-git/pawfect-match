// Small in-memory rate limiter for the public forms (contact, sponsor
// inquiry). Each server instance keeps its own counts, so this isn't a hard
// global cap, but it stops one script from flooding the inbox and the
// database: Vercel reuses warm instances, so a burst from one IP keeps
// hitting the same counters.

type Window = { count: number; resetAt: number }
const buckets = new Map<string, Window>()
const MAX_KEYS = 10_000

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()):
  { ok: true } | { ok: false; retryAfterSec: number } {
  const w = buckets.get(key)
  if (!w || w.resetAt <= now) {
    if (buckets.size >= MAX_KEYS) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k)
      // Still full of live keys: drop the oldest rather than grow forever
      if (buckets.size >= MAX_KEYS) buckets.delete(buckets.keys().next().value!)
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true }
  }
  if (w.count >= limit) return { ok: false, retryAfterSec: Math.ceil((w.resetAt - now) / 1000) }
  w.count++
  return { ok: true }
}

// Vercel puts the real client address first in x-forwarded-for
export function clientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for')
  return fwd?.split(',')[0].trim() || request.headers.get('x-real-ip')?.trim() || 'unknown'
}

// Per-visitor limit plus a per-instance ceiling on everything, so a
// botnet spread over many IPs still can't send unlimited mail.
export function limitFormPost(request: Request, form: string, now = Date.now()) {
  const perIp = rateLimit(`${form}|ip|${clientIp(request)}`, 5, 15 * 60_000, now)
  if (!perIp.ok) return perIp
  return rateLimit(`${form}|all`, 60, 60 * 60_000, now)
}

export function resetRateLimits() { buckets.clear() }

// Link-stuffed messages are the classic contact-form spam
export function countLinks(text: string): number {
  return (text.match(/https?:\/\/|www\./gi) ?? []).length
}
