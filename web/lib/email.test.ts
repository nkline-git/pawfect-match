import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { sendEmail } from './email'

const MSG = { to: 'owner@example.com', subject: 'Hi', html: '<p>x</p>', replyTo: 'sam@example.com' }
const reply = (status: number) => ({ ok: status < 300, status, text: async () => '{}', json: async () => ({}) })
const fromOf = (spy: ReturnType<typeof vi.fn>, call: number) => JSON.parse(spy.mock.calls[call][1].body).from

describe('sendEmail', () => {
  beforeEach(() => { vi.stubEnv('RESEND_API_KEY', 're_test') })
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('is a no-op without an API key', async () => {
    vi.stubEnv('RESEND_API_KEY', '')
    const spy = vi.fn()
    vi.stubGlobal('fetch', spy)
    expect(await sendEmail(MSG)).toEqual({ sent: false, reason: 'RESEND_API_KEY not configured' })
    expect(spy).not.toHaveBeenCalled()
  })

  it('sends from the verified pawfectmatch.app address with Reply-To', async () => {
    const spy = vi.fn().mockResolvedValue(reply(200))
    vi.stubGlobal('fetch', spy)
    expect(await sendEmail(MSG)).toEqual({ sent: true })
    expect(fromOf(spy, 0)).toBe('Pawfect Match <noreply@pawfectmatch.app>')
    expect(JSON.parse(spy.mock.calls[0][1].body).reply_to).toBe('sam@example.com')
  })

  it('falls back to the Resend shared sender if the domain is refused', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const spy = vi.fn().mockResolvedValueOnce(reply(403)).mockResolvedValueOnce(reply(200))
    vi.stubGlobal('fetch', spy)
    expect(await sendEmail(MSG)).toEqual({ sent: true })
    expect(fromOf(spy, 1)).toBe('Pawfect Match <onboarding@resend.dev>')
  })

  it('reports other failures without retrying', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const spy = vi.fn().mockResolvedValue(reply(500))
    vi.stubGlobal('fetch', spy)
    expect(await sendEmail(MSG)).toEqual({ sent: false, reason: 'Resend HTTP 500' })
    expect(spy).toHaveBeenCalledTimes(1)
  })
})
