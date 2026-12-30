import { describe, it, expect, vi, afterEach } from 'vitest'
import { geocodeCity, suggestPlaces, reverseGeocode } from './geocode'

const ok = (body: unknown) => vi.fn().mockResolvedValue({ ok: true, json: async () => body })
const urlOf = (spy: ReturnType<typeof vi.fn>) => new URL(spy.mock.calls[0][0], 'http://localhost')

describe('geocodeCity', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('returns null for an empty/whitespace-only city without calling fetch', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    expect(await geocodeCity('   ')).toBeNull()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('asks our own /api/geo/search route, never a third-party geocoder', async () => {
    const fetchSpy = ok({ lat: 37.6872, lon: -97.3301, label: 'Wichita, KS' })
    vi.stubGlobal('fetch', fetchSpy)
    expect(await geocodeCity(' Wichita, KS ')).toEqual({ lat: 37.6872, lon: -97.3301 })
    const url = urlOf(fetchSpy)
    expect(url.pathname).toBe('/api/geo/search')
    expect(url.searchParams.get('q')).toBe('Wichita, KS')
  })

  it('returns null on a 404 (no match)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: 'Location not found' }) }))
    expect(await geocodeCity('Nowhereville')).toBeNull()
  })

  it('returns null when fetch throws (network failure)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')))
    expect(await geocodeCity('Wichita, KS')).toBeNull()
  })

  it('returns null for a malformed body', async () => {
    vi.stubGlobal('fetch', ok({ lat: 'abc' }))
    expect(await geocodeCity('Wichita, KS')).toBeNull()
  })
})

describe('suggestPlaces / reverseGeocode', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('passes the query and state through to /api/geo/suggest', async () => {
    const fetchSpy = ok({ suggestions: [{ city: 'Springfield', state: 'IL', label: 'Springfield, IL' }] })
    vi.stubGlobal('fetch', fetchSpy)
    expect(await suggestPlaces('spring', 'IL')).toHaveLength(1)
    const url = urlOf(fetchSpy)
    expect(url.pathname).toBe('/api/geo/suggest')
    expect(url.searchParams.get('q')).toBe('spring')
    expect(url.searchParams.get('state')).toBe('IL')
  })

  it('reverse-geocodes through /api/geo/reverse', async () => {
    const fetchSpy = ok({ city: 'San Diego', state: 'CA', label: 'San Diego, CA' })
    vi.stubGlobal('fetch', fetchSpy)
    expect(await reverseGeocode(32.7, -117.1)).toBe('San Diego, CA')
    expect(urlOf(fetchSpy).pathname).toBe('/api/geo/reverse')
  })

  it('reverseGeocode returns null on failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')))
    expect(await reverseGeocode(0, 0)).toBeNull()
  })
})
