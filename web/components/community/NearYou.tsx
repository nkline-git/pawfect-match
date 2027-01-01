'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { eventMeta, timeAgo } from '@/lib/community'
import { fetchNearbyLostPets, type CommunityEvent, type NearbyLostPet } from '@/lib/communityData'

const SPECIES_ICON: Record<string, string> = { dog: '🐕', cat: '🐈', rabbit: '🐇', bird: '🐦' }

/**
 * "Happening near you": real lost-pet SOS reports and upcoming events close
 * to the viewer's city. Renders nothing extra when there's nothing nearby,
 * apart from the always-on SOS entry point.
 */
export default function NearYou({
  origin, label, events, onSeeEvents,
}: {
  origin: { lat: number; lon: number } | null
  label: string
  events: CommunityEvent[]      // already filtered to nearby, soonest first
  onSeeEvents: () => void
}) {
  const [supabase] = useState(createClient)
  const [lost, setLost] = useState<NearbyLostPet[]>([])
  const key = origin ? `${origin.lat},${origin.lon}` : ''

  useEffect(() => {
    if (!origin) return
    let cancelled = false
    ;(async () => {
      const pets = await fetchNearbyLostPets(supabase, origin)
      if (!cancelled) setLost(pets)
    })()
    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, key])

  const shownLost = origin ? lost : []
  const soon = events.slice(0, 3)
  const city = label.split(',')[0]

  return (
    <section className="mb-3" aria-label="Happening near you">
      {(shownLost.length > 0 || soon.length > 0) && (
        <p className="text-sm font-bold text-gray-800 mb-1.5 px-1">📍 Happening near {city}</p>
      )}

      {shownLost.length > 0 && (
        <div className="flex gap-2 overflow-x-auto scrollbar-none mb-2 -mx-0.5 px-0.5">
          {shownLost.map(p => (
            <Link key={p.id} href="/sos"
              className="flex-shrink-0 w-40 bg-white rounded-2xl shadow-sm overflow-hidden border-2 border-red-200 hover:shadow-md transition-shadow">
              <div className="relative h-20 bg-red-50 flex items-center justify-center">
                {p.photo_url ? (
                  <Image src={p.photo_url} alt={`${p.name}, missing`} fill sizes="160px" className="object-cover" unoptimized />
                ) : (
                  <span className="text-3xl" aria-hidden="true">{SPECIES_ICON[p.species] ?? '🐾'}</span>
                )}
                <span className="absolute top-1.5 left-1.5 text-[9px] font-bold bg-red-600 text-white px-1.5 py-0.5 rounded-full">MISSING</span>
              </div>
              <div className="px-2.5 py-1.5">
                <p className="text-xs font-bold text-gray-900 truncate">{p.name}</p>
                <p className="text-[10px] text-gray-500 truncate">{p.last_seen_location}</p>
                <p className="text-[10px] text-red-600 font-medium">{Math.round(p.distance)} mi · {timeAgo(p.last_seen_at)}</p>
              </div>
            </Link>
          ))}
        </div>
      )}

      {soon.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm divide-y divide-gray-100 mb-2">
          {soon.map(ev => {
            const meta = eventMeta(ev.event_type)
            const d = new Date(ev.starts_at)
            return (
              <Link key={ev.id} href={`/events/${ev.id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-gray-50/60">
                <span className="w-10 text-center flex-shrink-0">
                  <span className="block text-[9px] font-bold" style={{ color: meta.color }}>
                    {d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}
                  </span>
                  <span className="block text-base font-bold text-gray-900 leading-none">{d.getDate()}</span>
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-gray-900 truncate">{ev.title}</span>
                  <span className="block text-[11px] text-gray-500 truncate">
                    {meta.icon} {meta.label} · {d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                    {ev.going_count > 0 ? ` · ${ev.going_count} going` : ''}
                  </span>
                </span>
              </Link>
            )
          })}
          <button onClick={onSeeEvents} className="w-full text-xs font-semibold py-2 text-center" style={{ color: '#e05a4e' }}>
            See all events →
          </button>
        </div>
      )}

      <Link
        href="/sos"
        className="flex items-center gap-3 rounded-2xl shadow-sm px-3.5 py-2.5 hover:shadow-md transition-shadow"
        style={{ background: 'linear-gradient(135deg,#fef2f2,#fee2e2)', border: '1px solid #fecaca' }}
      >
        <span className="text-xl" aria-hidden="true">🚨</span>
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-bold text-red-700">Lost or found a pet?</span>
          <span className="block text-[11px] text-red-500">Post an SOS and neighbors can join the search</span>
        </span>
        <span className="text-xs font-bold text-red-600 flex-shrink-0">SOS →</span>
      </Link>
    </section>
  )
}
