// Offline US location lookup — city/zip → coordinates, type-ahead
// suggestions, and coordinates → nearest city. Backed by the Census
// Gazetteer tables in data.generated.ts (rebuild with
// scripts/build-geo-data.mjs). SERVER ONLY: the data is ~2 MB, so client
// code goes through /api/geo/* (see lib/geocode.ts) instead of importing this.
import { PLACES, ZIPS } from './data.generated'
import { US_STATES } from '@/lib/usStates'

export type Place = { name: string; state: string; lat: number; lon: number; radius: number; keys: string[] }
export type GeoPoint = { lat: number; lon: number; label: string }

const TOKEN_ALIASES: Record<string, string> = { saint: 'st', sainte: 'ste', fort: 'ft', mount: 'mt' }

const STATES = [...US_STATES, { abbr: 'PR', name: 'Puerto Rico' }]
const STATE_BY_KEY = new Map<string, string>()
for (const s of STATES) {
  STATE_BY_KEY.set(s.abbr.toLowerCase(), s.abbr)
  STATE_BY_KEY.set(normalize(s.name), s.abbr)
}

// "St. Louis" / "Saint Louis" / "st louis" → "st louis"; "Cañon City" → "canon city"
export function normalize(s: string): string {
  return s
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .map(t => TOKEN_ALIASES[t] ?? t)
    .join(' ')
}

let places: Place[] | null = null
let byName: Map<string, Place[]> | null = null
let zips: Map<string, { lat: number; lon: number }> | null = null
let zipList: string[] | null = null

function load() {
  if (places) return
  places = PLACES.split('\n').map(line => {
    const [name, state, lat, lon, radius, , aliases] = line.split('|')
    const keys = [name, ...(aliases ? aliases.split(';') : [])].map(normalize)
    return { name, state, lat: +lat, lon: +lon, radius: +radius, keys }
  })
  byName = new Map()
  for (const p of places) {
    for (const k of p.keys) {
      const list = byName.get(k)
      if (list) list.push(p); else byName.set(k, [p])
    }
  }
  zips = new Map()
  for (const line of ZIPS.split('\n')) {
    const [zip, lat, lon] = line.split('|')
    zips.set(zip, { lat: +lat, lon: +lon })
  }
  zipList = [...zips.keys()]
}

export function resolveState(s: string): string | null {
  return STATE_BY_KEY.get(normalize(s)) ?? null
}

const label = (p: Place) => `${p.name}, ${p.state}`

function lookupZip(zip: string): GeoPoint | null {
  load()
  let hit = zips!.get(zip)
  let key = zip
  if (!hit) {
    // PO-box and single-building ZIPs have no Census area; use the
    // numerically closest ZIP in the same 3-digit region instead.
    const prefix = zip.slice(0, 3)
    const n = +zip
    let best: string | null = null
    for (const z of zipList!) {
      if (!z.startsWith(prefix)) continue
      if (best === null || Math.abs(+z - n) < Math.abs(+best - n)) best = z
    }
    if (!best) return null
    key = best
    hit = zips!.get(best)!
  }
  const near = nearestPlace(hit.lat, hit.lon)
  return { lat: hit.lat, lon: hit.lon, label: near ? `${label(near)} ${zip}` : key }
}

function bestNamed(name: string, state: string | null): Place | null {
  load()
  const list = byName!.get(normalize(name)) ?? []
  // Lists keep the generated order, which is biggest place first
  return (state ? list.find(p => p.state === state) : list[0]) ?? null
}

// Accepts "Wichita, KS", "Wichita KS", "Wichita, Kansas", "Wichita",
// "67202", "67202-1234", "Wichita, KS 67202", "Wichita, KS, USA".
export function geocode(input: string): GeoPoint | null {
  const text = input.trim().replace(/,?\s*(usa|us|united states( of america)?)\.?$/i, '').trim()
  if (!text) return null

  const zip = text.match(/(?:^|\D)(\d{5})(?:-\d{4})?(?:\D|$)/)?.[1]
  if (zip) {
    const z = lookupZip(zip)
    if (z) return z
  }
  const withoutZip = text.replace(/\d{5}(-\d{4})?/, '').replace(/[\s,]+$/, '').trim()

  const parts = withoutZip.split(',').map(s => s.trim()).filter(Boolean)
  if (parts.length >= 2) {
    const state = resolveState(parts[parts.length - 1])
    const p = state
      ? bestNamed(parts.slice(0, -1).join(' '), state) ?? bestNamed(parts[0], state)
      // "Wichita, KS, 67202"-style middle state; an unknown region ("Toronto,
      // Ontario") is not a US place, so don't guess a same-named US town
      : resolveState(parts[1]) ? bestNamed(parts[0], resolveState(parts[1])) : null
    return p ? { lat: p.lat, lon: p.lon, label: label(p) } : null
  }

  // No comma: maybe "San Diego CA" / "Kansas City Missouri" / "Salem New Hampshire"
  const tokens = withoutZip.split(/\s+/)
  for (const n of [2, 1]) {
    if (tokens.length <= n) continue
    const state = resolveState(tokens.slice(-n).join(' '))
    if (!state) continue
    const p = bestNamed(tokens.slice(0, -n).join(' '), state)
    if (p) return { lat: p.lat, lon: p.lon, label: label(p) }
  }
  const p = bestNamed(withoutZip, null)
  return p ? { lat: p.lat, lon: p.lon, label: label(p) } : null
}

export type Suggestion = { city: string; state: string; label: string }

// Type-ahead: names starting with the query first, then names with a later
// word starting with it ("diego" → San Diego), biggest places first.
export function suggest(query: string, stateFilter?: string | null, limit = 5): Suggestion[] {
  load()
  let text = query.trim()
  let state = stateFilter ? resolveState(stateFilter) : null
  let statePrefix: string | null = null
  const comma = text.lastIndexOf(',')
  if (comma >= 0) {
    const after = normalize(text.slice(comma + 1))
    text = text.slice(0, comma)
    if (after) {
      const exact = resolveState(after)
      if (exact) state = exact
      else statePrefix = after
    }
  }
  const q = normalize(text)
  if (q.length < 2) return []

  const stateOk = (p: Place) =>
    (!state || p.state === state) &&
    (!statePrefix || STATES.some(s => s.abbr === p.state && normalize(s.name).startsWith(statePrefix!)))

  const starts: Place[] = []
  const inner: Place[] = []
  for (const p of places!) {
    if (!stateOk(p)) continue
    if (p.keys.some(k => k.startsWith(q))) { starts.push(p); if (starts.length >= limit) break }
    else if (inner.length < limit && p.keys.some(k => k.includes(' ' + q))) inner.push(p)
  }
  const results = [...starts, ...inner].slice(0, limit)

  // "san diego ca" (no comma): retry with the trailing state split off
  if (results.length === 0 && comma < 0 && !stateFilter) {
    const tokens = text.trim().split(/\s+/)
    for (const n of [2, 1]) {
      if (tokens.length <= n) continue
      const s = resolveState(tokens.slice(-n).join(' '))
      if (s) return suggest(tokens.slice(0, -n).join(' '), s, limit)
    }
  }
  return results.map(p => ({ city: p.name, state: p.state, label: label(p) }))
}

// Coordinates → the place they're in (or closest to). Distance is scaled by
// each place's size so a point in a big city's outskirts resolves to that
// city rather than to a tiny neighbor whose center happens to be nearer.
export function nearestPlace(lat: number, lon: number): Place | null {
  load()
  const cosLat = Math.cos(lat * Math.PI / 180)
  let best: Place | null = null
  let bestScore = Infinity
  for (const p of places!) {
    const dLat = (p.lat - lat) * 69
    if (Math.abs(dLat) > 60) continue
    const dLon = (p.lon - lon) * 69 * cosLat
    const d = Math.sqrt(dLat * dLat + dLon * dLon)
    if (d > 60) continue
    const score = d / Math.max(1, p.radius)
    if (score < bestScore) { bestScore = score; best = p }
  }
  return best
}

export function reverse(lat: number, lon: number): Suggestion | null {
  const p = nearestPlace(lat, lon)
  return p ? { city: p.name, state: p.state, label: label(p) } : null
}
