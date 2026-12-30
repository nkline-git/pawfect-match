import { NextResponse } from 'next/server'
import { suggest } from '@/lib/geo/lookup'

// Type-ahead for the city boxes. Served from our own table, so it's fine to
// call on every (debounced) keystroke — unlike public geocoders, whose usage
// policies forbid autocomplete.
const CACHE = { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' }

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const q     = (params.get('q') ?? '').slice(0, 100)
  const state = params.get('state')
  return NextResponse.json({ suggestions: suggest(q, state) }, { headers: CACHE })
}
