'use client'

import Link from 'next/link'
import { Flag, MapPin, Clock, Users, Check } from 'lucide-react'
import { eventMeta, eventWhere, distanceMiles } from '@/lib/community'
import type { CommunityEvent } from '@/lib/communityData'
import type { ReportTarget } from './ReportModal'

export default function EventCard({
  ev, origin, userId, rsvpEnabled, onRsvp, onReport,
}: {
  ev: CommunityEvent
  origin: { lat: number; lon: number } | null
  userId: string | null
  rsvpEnabled: boolean
  onRsvp: (ev: CommunityEvent) => void
  onReport: (t: ReportTarget) => void
}) {
  const meta  = eventMeta(ev.event_type)
  const start = new Date(ev.starts_at)
  const month = start.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()
  const day   = start.getDate()
  const when  = start.toLocaleDateString('en-US', { weekday: 'short' }) + ' · ' +
    start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const where = eventWhere(ev)
  const miles = origin && ev.lat != null && ev.lon != null
    ? distanceMiles(origin.lat, origin.lon, ev.lat, ev.lon) : null
  const host  = ev.rescue?.name

  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
      <Link href={`/events/${ev.id}`} className="flex items-stretch gap-3 p-3 hover:bg-gray-50/60 transition-colors">
        <div className="w-14 flex-shrink-0 rounded-xl flex flex-col items-center justify-center py-1.5" style={{ backgroundColor: `${meta.color}14` }}>
          <span className="text-[10px] font-bold tracking-wide" style={{ color: meta.color }}>{month}</span>
          <span className="text-xl font-bold text-gray-900 leading-none mt-0.5">{day}</span>
          <span className="text-base mt-0.5" aria-hidden="true">{meta.icon}</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-gray-900 text-sm leading-snug line-clamp-2">{ev.title}</p>
          <p className="flex items-center gap-1 mt-1 text-[11px] text-gray-500">
            <Clock size={10} className="flex-shrink-0" /> {when}
          </p>
          {where && (
            <p className="flex items-center gap-1 mt-0.5 text-[11px] text-gray-500 min-w-0">
              <MapPin size={10} className="flex-shrink-0" />
              <span className="truncate">{where}</span>
              {miles != null && <span className="flex-shrink-0 text-blue-600 font-medium">· {miles < 1 ? '<1' : Math.round(miles)} mi</span>}
            </p>
          )}
          <div className="flex items-center gap-1.5 mt-1.5 min-w-0">
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ backgroundColor: `${meta.color}1a`, color: meta.color }}>
              {meta.label}
            </span>
            {host && <span className="text-[10px] text-gray-400 truncate">by {host}</span>}
          </div>
        </div>
      </Link>

      <div className="flex items-center gap-2 px-3 pb-2.5 -mt-0.5">
        {rsvpEnabled && (
          <>
            <button
              onClick={() => onRsvp(ev)}
              disabled={!userId}
              aria-pressed={ev.going}
              title={userId ? undefined : 'Sign in to RSVP'}
              className={`flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors ${
                ev.going ? 'text-white border-transparent' : 'text-gray-700 border-gray-200 hover:border-gray-300'
              } disabled:opacity-50`}
              style={ev.going ? { backgroundColor: '#16a34a' } : {}}
            >
              {ev.going ? <><Check size={12} /> Going</> : "I'm going"}
            </button>
            {ev.going_count > 0 && (
              <span className="flex items-center gap-1 text-[11px] text-gray-500">
                <Users size={11} /> {ev.going_count} going
              </span>
            )}
          </>
        )}
        <div className="flex-1" />
        {userId && userId !== ev.user_id && (
          <button onClick={() => onReport({ type: 'event', id: ev.id })} className="p-1 text-gray-300 hover:text-gray-500" aria-label="Report event">
            <Flag size={12} />
          </button>
        )}
      </div>
    </div>
  )
}
