import { describe, it, expect, beforeEach } from 'vitest'
import { rateLimit, clientIp, limitFormPost, resetRateLimits, countLinks } from './rateLimit'

const req = (ip?: string) => new Request('http://x/api/contact', {
  method: 'POST', headers: ip ? { 'x-forwarded-for': ip } : {},
})

beforeEach(() => resetRateLimits())

describe('rateLimit', () => {
  it('allows up to the limit, then blocks until the window resets', () => {
    const t = 1_000_000
    for (let i = 0; i < 3; i++) expect(rateLimit('k', 3, 60_000, t).ok).toBe(true)
    const blocked = rateLimit('k', 3, 60_000, t + 1_000)
    expect(blocked).toEqual({ ok: false, retryAfterSec: 59 })
    expect(rateLimit('k', 3, 60_000, t + 60_000).ok).toBe(true)
  })
  it('keeps keys separate', () => {
    expect(rateLimit('a', 1, 60_000, 0).ok).toBe(true)
    expect(rateLimit('a', 1, 60_000, 0).ok).toBe(false)
    expect(rateLimit('b', 1, 60_000, 0).ok).toBe(true)
  })
})

describe('clientIp', () => {
  it('takes the first x-forwarded-for entry', () => {
    expect(clientIp(req('203.0.113.7, 10.0.0.1'))).toBe('203.0.113.7')
    expect(clientIp(req())).toBe('unknown')
  })
})

describe('limitFormPost', () => {
  it('allows 5 posts per visitor per 15 minutes', () => {
    for (let i = 0; i < 5; i++) expect(limitFormPost(req('1.1.1.1'), 'contact', 0).ok).toBe(true)
    expect(limitFormPost(req('1.1.1.1'), 'contact', 0).ok).toBe(false)
    expect(limitFormPost(req('2.2.2.2'), 'contact', 0).ok).toBe(true)      // someone else
    expect(limitFormPost(req('1.1.1.1'), 'sponsors', 0).ok).toBe(true)     // other form
    expect(limitFormPost(req('1.1.1.1'), 'contact', 15 * 60_000).ok).toBe(true)
  })
  it('caps everyone combined at 60 per hour', () => {
    for (let i = 0; i < 60; i++) expect(limitFormPost(req(`10.0.0.${i}`), 'contact', 0).ok).toBe(true)
    expect(limitFormPost(req('10.0.1.1'), 'contact', 0).ok).toBe(false)
  })
})

describe('countLinks', () => {
  it('counts http(s) and www links', () => {
    expect(countLinks('see https://a.com and http://b.com or www.c.com')).toBe(3)
    expect(countLinks('my dog Rex is great')).toBe(0)
  })
})
