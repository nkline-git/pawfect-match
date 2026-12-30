// Geocode a US city string ("Wichita, KS") or zip ("67202") for client
// components. Lookups run on our own /api/geo/search route (Census data —
// see lib/geo/lookup.ts); server code should import lib/geo/lookup directly.
// Best-effort: returns null on any failure — callers treat coords as optional.
export async function geocodeCity(city: string): Promise<{ lat: number; lon: number } | null> {
  const trimmed = city.trim()
  if (!trimmed) return null
  try {
    const res = await fetch(`/api/geo/search?${new URLSearchParams({ q: trimmed })}`)
    if (!res.ok) return null
    const json = await res.json()
    const lat = Number(json?.lat)
    const lon = Number(json?.lon)
    return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null
  } catch {
    return null
  }
}

export type PlaceSuggestion = { city: string; state: string; label: string }

export async function suggestPlaces(q: string, state?: string, signal?: AbortSignal): Promise<PlaceSuggestion[]> {
  const params = new URLSearchParams({ q })
  if (state) params.set('state', state)
  const res = await fetch(`/api/geo/suggest?${params}`, { signal })
  if (!res.ok) return []
  const json = await res.json()
  return Array.isArray(json?.suggestions) ? json.suggestions : []
}

export async function reverseGeocode(lat: number, lon: number): Promise<string | null> {
  try {
    const res = await fetch(`/api/geo/reverse?${new URLSearchParams({ lat: String(lat), lon: String(lon) })}`)
    if (!res.ok) return null
    const json = await res.json()
    return typeof json?.label === 'string' ? json.label : null
  } catch {
    return null
  }
}
