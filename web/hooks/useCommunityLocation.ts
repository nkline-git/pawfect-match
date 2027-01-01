'use client'

import { useCallback, useEffect, useState } from 'react'
import { geocodeCity } from '@/lib/geocode'

// Same key the home page and shop use, so one saved city drives everything.
const LOCATION_KEY = 'pawfect_city'

export type CommunityLocation = {
  label: string                              // "San Diego, CA" or '' when unknown
  origin: { lat: number; lon: number } | null
  ready: boolean                             // finished the first lookup
  setLocation: (label: string) => Promise<boolean>
}

/**
 * The viewer's city for "near me": the saved city first, then the
 * profile city of a signed-in user. Coordinates are the city centre from
 * our own Census lookup, never the device's GPS.
 */
export function useCommunityLocation(profileCity: string | null | undefined): CommunityLocation {
  const [label, setLabel]   = useState('')
  const [origin, setOrigin] = useState<{ lat: number; lon: number } | null>(null)
  const [ready, setReady]   = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const saved = typeof window !== 'undefined' ? (localStorage.getItem(LOCATION_KEY) ?? '').trim() : ''
      const city = saved || (profileCity ?? '').trim()
      if (!city) { if (!cancelled) setReady(true); return }
      const coords = await geocodeCity(city)
      if (cancelled) return
      setLabel(city)
      setOrigin(coords)
      setReady(true)
    })()
    return () => { cancelled = true }
  }, [profileCity])

  const setLocation = useCallback(async (next: string) => {
    const city = next.trim()
    if (!city) {
      localStorage.removeItem(LOCATION_KEY)
      setLabel(''); setOrigin(null)
      return true
    }
    const coords = await geocodeCity(city)
    if (!coords) return false
    localStorage.setItem(LOCATION_KEY, city)
    setLabel(city); setOrigin(coords)
    return true
  }, [])

  return { label, origin, ready, setLocation }
}
