import { describe, it, expect } from 'vitest'
import { geocode, suggest, reverse, normalize, resolveState } from './lookup'

const near = (p: { lat: number; lon: number } | null, lat: number, lon: number, tol = 0.25) => {
  expect(p).not.toBeNull()
  expect(Math.abs(p!.lat - lat)).toBeLessThan(tol)
  expect(Math.abs(p!.lon - lon)).toBeLessThan(tol)
}

describe('normalize / resolveState', () => {
  it('folds case, accents, punctuation and saint/fort/mount', () => {
    expect(normalize('St. Louis')).toBe('st louis')
    expect(normalize('Saint Louis')).toBe('st louis')
    expect(normalize('Cañon City')).toBe('canon city')
    expect(normalize('Fort Worth')).toBe(normalize('Ft. Worth'))
    expect(normalize("Coeur d'Alene")).toBe('coeur dalene')
  })
  it('resolves state abbreviations and names', () => {
    expect(resolveState('ks')).toBe('KS')
    expect(resolveState('Kansas')).toBe('KS')
    expect(resolveState('new york')).toBe('NY')
    expect(resolveState('Puerto Rico')).toBe('PR')
    expect(resolveState('Narnia')).toBeNull()
  })
})

describe('geocode', () => {
  it('finds "City, ST"', () => near(geocode('Wichita, KS'), 37.69, -97.34))
  it('finds "City, State" and "City ST" and "City State"', () => {
    near(geocode('San Diego, California'), 32.8, -117.1)
    near(geocode('San Diego CA'), 32.8, -117.1)
    near(geocode('Kansas City Missouri'), 39.1, -94.55, 0.3)
  })
  it('picks the biggest same-named place when no state is given', () => {
    near(geocode('Portland'), 45.5, -122.65)
    expect(geocode('Springfield, IL')!.label).toBe('Springfield, IL')
  })
  it('respects the state', () => {
    near(geocode('Portland, ME'), 43.66, -70.27)
    expect(geocode('Portland, ME')!.label).toBe('Portland, ME')
  })
  it('handles zips, zip+4, and "City, ST zip"', () => {
    near(geocode('67202'), 37.69, -97.33, 0.1)
    near(geocode('67202-1234'), 37.69, -97.33, 0.1)
    near(geocode('Wichita, KS 67202'), 37.69, -97.33, 0.1)
    expect(geocode('92101')!.label).toMatch(/San Diego, CA 92101/)
  })
  it('falls back to a nearby zip for PO-box zips with no Census area', () => {
    // 92112 is a San Diego PO-box-only ZIP
    near(geocode('92112'), 32.75, -117.15, 0.3)
  })
  it('handles saint/fort spellings, ", USA" suffixes, and aliases', () => {
    near(geocode('Saint Louis, MO'), 38.63, -90.24)
    near(geocode('Ft Worth, TX, USA'), 32.78, -97.35, 0.3)
    near(geocode('Honolulu, HI'), 21.3, -157.85)
    near(geocode('Nashville, TN'), 36.17, -86.78, 0.3)
    near(geocode('Brooklyn, NY'), 40.7, -73.95, 0.3)
    near(geocode('San Francisco, CA'), 37.77, -122.42, 0.05)
  })
  it('returns null for blanks and places that are not in the US', () => {
    expect(geocode('   ')).toBeNull()
    expect(geocode('Nowhereville, ZZ')).toBeNull()
    expect(geocode('Toronto, Ontario')).toBeNull()
  })
})

describe('suggest', () => {
  it('puts big cities first', () => {
    const labels = suggest('san').map(s => s.label)
    expect(labels.slice(0, 3)).toEqual(['San Antonio, TX', 'San Diego, CA', 'San Francisco, CA'])
  })
  it('filters by state (param, abbreviation after comma, or partial state name)', () => {
    expect(suggest('spring', 'IL').every(s => s.state === 'IL')).toBe(true)
    expect(suggest('portland, me')[0].label).toBe('Portland, ME')
    expect(suggest('portland, ore')[0].label).toBe('Portland, OR')
  })
  it('matches later words and splits a trailing state without a comma', () => {
    expect(suggest('diego').map(s => s.label)).toContain('San Diego, CA')
    expect(suggest('austin tx')[0].label).toBe('Austin, TX')
  })
  it('returns nothing for one-letter queries', () => {
    expect(suggest('s')).toEqual([])
  })
})

describe('reverse', () => {
  it('names the city a point is in', () => {
    expect(reverse(32.7157, -117.1611)!.label).toBe('San Diego, CA')   // downtown San Diego
    expect(reverse(40.7580, -73.9855)!.label).toBe('New York, NY')     // Times Square
    expect(reverse(37.6872, -97.3301)!.label).toBe('Wichita, KS')
  })
  it('returns null far out at sea', () => {
    expect(reverse(30, -140)).toBeNull()
  })
})
