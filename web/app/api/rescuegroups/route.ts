import { NextResponse } from 'next/server'
import {
  RG_BASE, ANIMAL_FIELDS, ORG_FIELDS, searchFilters, mapAnimal,
  parsePrefs, matchesPrefs, distanceMiles, type RgAnimal,
} from '@/lib/rescuegroups'
import { geocode } from '@/lib/geo/lookup'

// ── RescueGroups v5 search ───────────────────────────────────────────
// Filtering (freshness, location box, species) happens at RescueGroups;
// exact distance, adopter preferences, and pagination happen here. See
// lib/rescuegroups.ts for why it's split this way.

const PAGE_SIZE       = 250    // RescueGroups max per page
const MAX_PAGES       = 8      // cap: 2,000 animals considered per search
const PAGE_TIMEOUT_MS = 12_000

type RgPage = { data?: unknown[]; included?: unknown[]; meta?: { pages?: number; count?: number } }
type Nearby = { animals: (RgAnimal & { distance: number })[]; partial: boolean }
type NearbyResult = Nearby | { error: string }

// ── Search cache ─────────────────────────────────────────────────────
// One search costs up to MAX_PAGES RescueGroups calls, and the feed pages
// through the same search (offset=20, 40, …) as the user swipes. Keep each
// search's full result in memory for a few minutes so paging, preference
// changes and other visitors in the same city reuse it instead of asking
// RescueGroups again. Identical searches in flight share one request.
const CACHE_TTL_MS         = 5 * 60_000
const PARTIAL_CACHE_TTL_MS = 60_000    // a page failed: retry sooner
const CACHE_MAX_ENTRIES    = 25        // ~1.5 KB/animal × ≤2,000 animals each
const searchCache = new Map<string, { expires: number; value: Promise<NearbyResult> }>()

function searchNearby(apiKey: string, lat: number, lon: number, radius: number, type: string): Promise<NearbyResult> {
  const key = `${lat.toFixed(4)},${lon.toFixed(4)}|${radius}|${type}`
  const now = Date.now()
  const hit = searchCache.get(key)
  if (hit && hit.expires > now) return hit.value

  const value = fetchNearby(apiKey, lat, lon, radius, type)
  searchCache.delete(key)   // re-insert so Map order stays oldest-first
  searchCache.set(key, { expires: now + CACHE_TTL_MS, value })
  void value.then(r => {
    if (searchCache.get(key)?.value !== value) return
    if ('error' in r) searchCache.delete(key)    // never cache failures
    else if (r.partial) searchCache.set(key, { expires: Date.now() + PARTIAL_CACHE_TTL_MS, value })
  })
  for (const [k, v] of searchCache) {
    if (searchCache.size <= CACHE_MAX_ENTRIES && v.expires > now) break
    searchCache.delete(k)
  }
  return value
}

// Every available animal within `radius` miles, closest first, before
// adopter preferences are applied.
async function fetchNearby(apiKey: string, lat: number, lon: number, radius: number, type: string): Promise<NearbyResult> {
  const body = JSON.stringify({
    data: { filters: searchFilters({ lat, lon, radius, species: type || undefined }) },
  })
  const fetchPage = (page: number): Promise<RgPage> => {
    const p = new URLSearchParams({
      limit:             String(PAGE_SIZE),
      page:              String(page),
      sort:              '-animals.updatedDate',
      include:           'orgs,locations,species',
      'fields[animals]': ANIMAL_FIELDS,
      'fields[orgs]':    ORG_FIELDS,
    })
    return fetch(`${RG_BASE}/animals/search/available/?${p}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/vnd.api+json', Authorization: apiKey },
      body,
      signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
    }).then(res => res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`)))
  }

  // First page tells us how many pages exist; RescueGroups occasionally
  // rejects a request outright, so give it one delayed retry.
  let first: RgPage
  try {
    first = await fetchPage(1)
  } catch {
    await new Promise(r => setTimeout(r, 1_000))
    try {
      first = await fetchPage(1)
    } catch (err) {
      console.error('RescueGroups search failed:', err)
      return { error: String(err) }
    }
  }

  const totalPages = Math.min(MAX_PAGES, first.meta?.pages ?? 1)
  const rest = await Promise.allSettled(
    Array.from({ length: Math.max(0, totalPages - 1) }, (_, i) => fetchPage(i + 2))
  )
  const pages = [first, ...rest.flatMap(r => {
    if (r.status === 'fulfilled') return [r.value]
    console.warn('RescueGroups page failed:', r.reason?.message ?? r.reason)
    return []
  })]
  const partial = rest.some(r => r.status === 'rejected')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const included = pages.flatMap(p => (p.included ?? []) as any[])
  const seen = new Set<string>()
  const animals: (RgAnimal & { distance: number })[] = []
  for (const page of pages) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const raw of (page.data ?? []) as any[]) {
      const id = String(raw.id)
      if (seen.has(id)) continue
      seen.add(id)
      const a = mapAnimal(raw, included)
      if (!a || a.adoptionPending) continue
      const distance = distanceMiles(lat, lon, a.lat, a.lon)
      if (distance > radius) continue
      animals.push({ ...a, distance: Math.round(distance) })
    }
  }
  // Closest first; among equally-close, most recently updated first
  animals.sort((a, b) => a.distance - b.distance || (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
  return { animals, partial }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const location = (searchParams.get('location') ?? '').trim()
  const type     = searchParams.get('type') ?? ''
  const limit    = Math.min(100, Math.max(1, parseInt(searchParams.get('limit')  ?? '20',  10) || 20))
  const radius   = Math.max(1, parseInt(searchParams.get('radius') ?? '100', 10) || 100)
  const offset   = Math.max(0, parseInt(searchParams.get('offset') ?? '0',   10) || 0)
  const prefs    = parsePrefs(searchParams)

  if (!location) {
    return NextResponse.json({ error: 'location param required' }, { status: 400 })
  }

  const apiKey = process.env.RESCUEGROUPS_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: 'RescueGroups not configured', setup: true }, { status: 503 })
  }

  try {
    const userCoords = geocode(location)
    if (!userCoords) {
      return NextResponse.json(
        { error: `Could not find location: ${location}`, animals: [] },
        { status: 422 }
      )
    }

    const result = await searchNearby(apiKey, userCoords.lat, userCoords.lon, radius, type)
    if ('error' in result) {
      return NextResponse.json(
        { error: 'Could not reach RescueGroups', reasons: [result.error] },
        { status: 502 }
      )
    }
    const animals = result.animals.filter(a => matchesPrefs(a, prefs))

    const paged = animals
      .slice(offset, offset + limit)
      // Raw org coordinates stay server-side; the rounded distance is enough
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      .map(({ lat, lon, adoptionPending, goodWith, energy, ...rest }) => rest)

    return NextResponse.json({
      animals: paged,
      searchCoords: { lat: userCoords.lat, lon: userCoords.lon },
      pagination: { countReturned: paged.length, total: animals.length, offset },
      partial: result.partial,
    }, {
      // CDN-cache identical searches for 5 min (serve stale up to 1h while
      // revalidating) — cuts RescueGroups load and absorbs their blips
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' },
    })
  } catch (err) {
    console.error('RescueGroups route error:', err)
    return NextResponse.json({ error: 'Search failed' }, { status: 500 })
  }
}
