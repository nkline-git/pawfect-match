'use client'

import { useEffect, useState } from 'react'

// Sponsored adoptions: "Adoption fee sponsored by …" credits on local pets.
// Fetched once per page load from /api/sponsorships (CDN-cached) and shared
// by every badge on the page.

export type PublicSponsorship = {
  pet_id: string
  sponsor_name: string
  sponsor_url: string | null
  amount_cents: number | null
  message: string | null
}

let cache: Promise<Map<string, PublicSponsorship>> | null = null

export function loadSponsorships(fetcher: typeof fetch = fetch): Promise<Map<string, PublicSponsorship>> {
  if (!cache) {
    cache = fetcher('/api/sponsorships')
      .then(r => (r.ok ? r.json() : { sponsorships: [] }))
      .then((j: { sponsorships?: PublicSponsorship[] }) => new Map((j.sponsorships ?? []).map(s => [s.pet_id, s])))
      .catch(() => new Map<string, PublicSponsorship>())
  }
  return cache
}

/** Test hook */
export function resetSponsorshipCache() { cache = null }

/** The running sponsorship for a pet, or null. Local pets only — pass null for others. */
export function useSponsorship(petId: string | null): PublicSponsorship | null {
  const [map, setMap] = useState<Map<string, PublicSponsorship> | null>(null)
  useEffect(() => {
    if (!petId) return
    let live = true
    loadSponsorships().then(m => { if (live) setMap(m) })
    return () => { live = false }
  }, [petId])
  return petId && map ? map.get(petId) ?? null : null
}

/** "$150 adoption fee sponsored by Smith Vet" / "Adoption fee sponsored by Smith Vet" */
export function sponsorshipLine(s: Pick<PublicSponsorship, 'sponsor_name' | 'amount_cents'>): string {
  const amount = s.amount_cents ? `$${Math.round(s.amount_cents / 100).toLocaleString('en-US')} adoption fee` : 'Adoption fee'
  return `${amount} sponsored by ${s.sponsor_name}`
}
