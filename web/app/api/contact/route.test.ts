import { describe, it, expect, vi, beforeEach } from 'vitest'

const h = vi.hoisted(() => ({
  inserted: [] as unknown[],
  insertError: null as { message: string } | null,
  emailSent: true,
  emails: [] as { subject: string; html: string; replyTo?: string }[],
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    from: () => ({
      insert: async (row: unknown) => { h.inserted.push(row); return { error: h.insertError } },
    }),
  }),
}))
vi.mock('@/lib/email', () => ({
  APPROVAL_RECIPIENT: 'owner@example.com',
  sendEmail: async (m: { subject: string; html: string; replyTo?: string }) => { h.emails.push(m); return { sent: h.emailSent } },
}))

import { POST } from './route'
import { resetRateLimits } from '@/lib/rateLimit'

const post = (body: unknown) => POST(new Request('http://x/api/contact', { method: 'POST', body: JSON.stringify(body) }))
const VALID = { name: 'Sam', email: 'sam@example.com', topic: 'account', message: 'Please delete my account.' }

beforeEach(() => {
  resetRateLimits()
  h.inserted = []
  h.insertError = null
  h.emailSent = true
  h.emails = []
})

describe('POST /api/contact', () => {
  it('stores the message and emails the owner with Reply-To set to the sender', async () => {
    const res = await post(VALID)
    expect(res.status).toBe(200)
    expect(h.inserted).toEqual([expect.objectContaining({ name: 'Sam', email: 'sam@example.com', topic: 'account' })])
    expect(h.emails[0].replyTo).toBe('sam@example.com')
    expect(h.emails[0].subject).toContain('privacy request')
  })

  it('requires a name, a valid email, and a message', async () => {
    expect((await post({ ...VALID, name: '' })).status).toBe(400)
    expect((await post({ ...VALID, email: 'nope' })).status).toBe(400)
    expect((await post({ ...VALID, message: ' ' })).status).toBe(400)
    expect(h.inserted).toEqual([])
  })

  it('drops bot submissions that fill the hidden field', async () => {
    expect((await post({ ...VALID, website: 'http://spam.example' })).status).toBe(200)
    expect(h.inserted).toEqual([])
    expect(h.emails).toEqual([])
  })

  it('keeps listing reports tied to the pet, escapes HTML, and ignores a submitted status', async () => {
    await post({ ...VALID, topic: 'listing', pet_name: '<b>Rex</b>', pet_ref: 'abc', status: 'closed' })
    expect(h.inserted[0]).toEqual(expect.objectContaining({ topic: 'listing', pet_name: '<b>Rex</b>', pet_ref: 'abc' }))
    expect(h.inserted[0]).not.toHaveProperty('status')
    expect(h.emails[0].html).toContain('&lt;b&gt;Rex&lt;/b&gt;')
  })

  it('unknown topics become "other"', async () => {
    await post({ ...VALID, topic: 'free-money' })
    expect(h.inserted[0]).toEqual(expect.objectContaining({ topic: 'other' }))
  })

  it('works on email alone (before migration 017) but fails if nothing went through', async () => {
    h.insertError = { message: 'relation "contact_messages" does not exist' }
    expect((await post(VALID)).status).toBe(200)
    h.emailSent = false
    expect((await post(VALID)).status).toBe(503)
  })

  it('rejects link-stuffed messages', async () => {
    const res = await post({ ...VALID, message: 'buy https://a.com https://b.com https://c.com https://d.com' })
    expect(res.status).toBe(400)
    expect(h.inserted).toEqual([])
  })

  it('rate-limits one visitor to 5 messages per 15 minutes', async () => {
    const from = (ip: string) => POST(new Request('http://x/api/contact', {
      method: 'POST', headers: { 'x-forwarded-for': ip }, body: JSON.stringify(VALID),
    }))
    for (let i = 0; i < 5; i++) expect((await from('198.51.100.9')).status).toBe(200)
    const blocked = await from('198.51.100.9')
    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0)
    expect(h.inserted).toHaveLength(5)
    expect((await from('198.51.100.10')).status).toBe(200)
  })
})
