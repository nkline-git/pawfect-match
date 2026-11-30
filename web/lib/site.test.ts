import { describe, it, expect, vi, afterEach } from 'vitest'

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })

describe('site config', () => {
  it('uses NEXT_PUBLIC_APP_URL without a trailing slash', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://pawfectmatch.example/')
    const { SITE_URL, SITE_HOST } = await import('./site')
    expect(SITE_URL).toBe('https://pawfectmatch.example')
    expect(SITE_HOST).toBe('pawfectmatch.example')
  })

  it('only publishes a support email that looks valid', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPPORT_EMAIL', 'not an email')
    expect((await import('./site')).SUPPORT_EMAIL).toBeNull()
    vi.resetModules()
    vi.stubEnv('NEXT_PUBLIC_SUPPORT_EMAIL', 'support@pawfectmatch.example')
    expect((await import('./site')).SUPPORT_EMAIL).toBe('support@pawfectmatch.example')
  })
})
