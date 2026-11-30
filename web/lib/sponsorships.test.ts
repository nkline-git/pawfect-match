import { describe, it, expect, beforeEach } from 'vitest'
import { loadSponsorships, resetSponsorshipCache, sponsorshipLine } from './sponsorships'

beforeEach(() => resetSponsorshipCache())

const json = (body: unknown, ok = true) => Promise.resolve({ ok, json: async () => body } as Response)

describe('sponsorships', () => {
  it('formats the credit line with and without an amount', () => {
    expect(sponsorshipLine({ sponsor_name: 'Smith Vet', amount_cents: 15000 })).toBe('$150 adoption fee sponsored by Smith Vet')
    expect(sponsorshipLine({ sponsor_name: 'Smith Vet', amount_cents: null })).toBe('Adoption fee sponsored by Smith Vet')
    expect(sponsorshipLine({ sponsor_name: 'Big Co', amount_cents: 125000 })).toBe('$1,250 adoption fee sponsored by Big Co')
  })

  it('loads once per page and indexes by pet', async () => {
    let calls = 0
    const fetcher = (() => {
      calls++
      return json({ sponsorships: [{ pet_id: 'p1', sponsor_name: 'Vet', sponsor_url: null, amount_cents: null, message: null }] })
    }) as unknown as typeof fetch
    const a = await loadSponsorships(fetcher)
    const b = await loadSponsorships(fetcher)
    expect(calls).toBe(1)
    expect(a).toBe(b)
    expect(a.get('p1')?.sponsor_name).toBe('Vet')
  })

  it('treats a failed request as no sponsorships', async () => {
    const m = await loadSponsorships((() => Promise.reject(new Error('offline'))) as unknown as typeof fetch)
    expect(m.size).toBe(0)
    resetSponsorshipCache()
    expect((await loadSponsorships((() => json({}, false)) as unknown as typeof fetch)).size).toBe(0)
  })
})
