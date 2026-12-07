const BASE = 'https://internal.invalid'

/**
 * Where to send someone after sign-in. `next` comes from the URL, so anyone can
 * put anything in it: only a path on this site is accepted, otherwise '/'.
 * Blocks `@evil.com`, `.evil.com`, `//evil.com`, `/\evil.com`, `javascript:…`.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/')) return '/'
  try {
    const url = new URL(next, BASE)
    // `/.//evil.com` normalizes to `//evil.com`, so check the result as well
    if (url.origin !== BASE || url.pathname.startsWith('//')) return '/'
    return url.pathname + url.search + url.hash
  } catch {
    return '/'
  }
}
