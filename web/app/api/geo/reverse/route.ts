import { NextResponse } from 'next/server'
import { reverse } from '@/lib/geo/lookup'

// Coordinates (from the browser's geolocation) → "City, ST".
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const lat = Number(params.get('lat'))
  const lon = Number(params.get('lon'))
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return NextResponse.json({ error: 'lat and lon required' }, { status: 400 })
  }
  const place = reverse(lat, lon)
  // Coordinates are personal, so keep them out of shared caches
  return place
    ? NextResponse.json(place, { headers: { 'Cache-Control': 'private, no-store' } })
    : NextResponse.json({ error: 'No US place nearby' }, { status: 404 })
}
