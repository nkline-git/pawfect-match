import { NextResponse } from 'next/server'
import { geocode } from '@/lib/geo/lookup'

// US city/zip → coordinates, from our own Census-derived table (no third-party
// geocoder, so no rate limits). Answers never change between data rebuilds,
// so the CDN can hold them for a day.
const CACHE = { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' }

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get('q') ?? '').slice(0, 200)
  const hit = geocode(q)
  return hit
    ? NextResponse.json(hit, { headers: CACHE })
    : NextResponse.json({ error: 'Location not found' }, { status: 404, headers: CACHE })
}
