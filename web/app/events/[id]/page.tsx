'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft, MapPin, ExternalLink, Loader2, Calendar, Download, Share2, Check, Users, Navigation,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { eventMeta, eventWhere, eventToIcs, googleCalendarUrl, eventEnd } from '@/lib/community'
import { isGoing, setRsvp } from '@/lib/communityData'
import type { PawfectEvent } from '@/types'

type EventRow = PawfectEvent & { city?: string | null; going_count?: number }

export default function EventDetailPage() {
  const params   = useParams()
  const router   = useRouter()
  const id       = params.id as string
  const [supabase] = useState(createClient)

  const [event,   setEvent]   = useState<EventRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [userId,  setUserId]  = useState<string | null>(null)
  const [going,   setGoing]   = useState(false)
  const [rsvpOn,  setRsvpOn]  = useState(false)
  const [busy,    setBusy]    = useState(false)
  const [copied,  setCopied]  = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const [{ data: auth }, { data }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from('events').select('*, rescue:rescues(id, name, logo, city)').eq('id', id).eq('hidden', false).maybeSingle(),
      ])
      if (cancelled) return
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const d = data as any
      if (d) setEvent({ ...d, rescue: Array.isArray(d.rescue) ? d.rescue[0] ?? null : d.rescue, profile: null })
      const uid = auth.user?.id ?? null
      setUserId(uid)
      if (d && uid && 'going_count' in d) {
        const r = await isGoing(supabase, uid, id)
        if (cancelled) return
        setGoing(r.going); setRsvpOn(r.available)
      } else if (d && 'going_count' in d) {
        setRsvpOn(true) // signed out: show the button as a sign-in prompt
      }
      setLoading(false)
    })()
    return () => { cancelled = true }
  }, [id, supabase])

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <Loader2 size={28} className="animate-spin text-white/60" />
      </div>
    )
  }

  if (!event) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-4 px-4">
        <span className="text-5xl">📅</span>
        <p className="text-white font-semibold">Event not found.</p>
        <Link href="/community?tab=events" className="text-sm text-white/80 hover:text-white underline">
          See upcoming events
        </Link>
      </div>
    )
  }

  const meta  = eventMeta(event.event_type)
  const where = eventWhere(event)
  const ended = eventEnd(event) < new Date()
  const cancelled = event.status === 'cancelled'
  const url   = typeof window !== 'undefined' ? `${window.location.origin}/events/${event.id}` : `/events/${event.id}`

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
  const fmtTime = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

  const toggleRsvp = async () => {
    if (!userId) { router.push(`/login?next=/events/${event.id}`); return }
    const next = !going
    setBusy(true)
    setGoing(next)
    setEvent(e => e ? { ...e, going_count: Math.max(0, (e.going_count ?? 0) + (next ? 1 : -1)) } : e)
    const { error } = await setRsvp(supabase, userId, event.id, next)
    if (error) {
      setGoing(!next)
      setEvent(e => e ? { ...e, going_count: Math.max(0, (e.going_count ?? 0) + (next ? -1 : 1)) } : e)
    }
    setBusy(false)
  }

  const downloadIcs = () => {
    const blob = new Blob([eventToIcs(event, url)], { type: 'text/calendar;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${event.title.replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'event'}.ics`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  const share = async () => {
    try {
      if (navigator.share) { await navigator.share({ title: event.title, url }); return }
    } catch { return }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch { /* clipboard blocked */ }
  }

  const cancelEvent = async () => {
    if (!confirm('Cancel this event? People will see it as cancelled.')) return
    const { error } = await supabase.from('events').update({ status: 'cancelled' }).eq('id', event.id)
    if (!error) setEvent(e => e ? { ...e, status: 'cancelled' } : e)
  }

  return (
    <div className="min-h-dvh flex items-start justify-center py-4 px-4">
      <div className="w-full max-w-[390px]">

        <div className="flex items-center gap-3 mb-4">
          <Link
            href="/community?tab=events"
            className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition-colors"
            aria-label="Back to events"
          >
            <ArrowLeft size={18} />
          </Link>
          <span className="text-white font-semibold truncate">Event</span>
        </div>

        <div className="bg-white rounded-2xl shadow-lg overflow-hidden mb-3">
          {event.image_url ? (
            <div className="relative w-full h-44">
              <Image src={event.image_url} alt={event.title} fill unoptimized sizes="390px" className="object-cover" />
            </div>
          ) : (
            <div className="w-full h-28 flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${meta.color}22, ${meta.color}44)` }}>
              <span className="text-6xl" aria-hidden="true">{meta.icon}</span>
            </div>
          )}

          <div className="px-5 py-4">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full text-white" style={{ backgroundColor: meta.color }}>
                {meta.icon} {meta.label}
              </span>
              {cancelled && <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-red-100 text-red-600">Cancelled</span>}
              {!cancelled && ended && <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-100 text-gray-500">This event has ended</span>}
              {(event.going_count ?? 0) > 0 && (
                <span className="text-xs font-medium text-gray-500 flex items-center gap-1"><Users size={12} /> {event.going_count} going</span>
              )}
            </div>

            <h1 className="text-xl font-bold text-gray-900 mb-4">{event.title}</h1>

            <div className="space-y-3 mb-4">
              <div className="flex items-start gap-2.5">
                <Calendar size={16} className="text-gray-400 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-gray-800">{fmtDate(event.starts_at)}</p>
                  <p className="text-xs text-gray-500">
                    {fmtTime(event.starts_at)}{event.ends_at && ` – ${fmtTime(event.ends_at)}`}
                  </p>
                </div>
              </div>
              {where && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(where)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-2.5 group"
                >
                  <MapPin size={16} className="text-gray-400 flex-shrink-0 mt-0.5" />
                  <span className="text-sm text-gray-700 group-hover:underline">{where}</span>
                  <Navigation size={12} className="text-blue-500 flex-shrink-0 mt-1" />
                </a>
              )}
            </div>

            {event.description && (
              <div className="border-t border-gray-100 pt-4 mb-4">
                <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">{event.description}</p>
              </div>
            )}

            {event.rescue && (
              <div className="border-t border-gray-100 pt-4">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Hosted by</p>
                <Link href={`/rescues/${event.rescue_id}`} className="flex items-center gap-2.5 hover:opacity-80 transition-opacity">
                  <div className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center text-lg">{event.rescue.logo ?? '🏠'}</div>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">{event.rescue.name}</p>
                    {event.rescue.city && (
                      <p className="text-xs text-gray-500 flex items-center gap-1"><MapPin size={10} /> {event.rescue.city}</p>
                    )}
                  </div>
                  <ExternalLink size={12} className="text-gray-400 ml-auto" />
                </Link>
              </div>
            )}
          </div>
        </div>

        {!cancelled && !ended && (
          <div className="space-y-2 mb-6">
            {rsvpOn && (
              <button
                onClick={toggleRsvp}
                disabled={busy}
                aria-pressed={going}
                className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl font-semibold shadow-lg transition-colors"
                style={going ? { backgroundColor: '#16a34a', color: 'white' } : { backgroundColor: '#e05a4e', color: 'white' }}
              >
                {going ? <><Check size={18} /> You&apos;re going</> : userId ? "I'm going" : "Sign in to RSVP"}
              </button>
            )}
            <div className="grid grid-cols-3 gap-2">
              <a
                href={googleCalendarUrl(event, url)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center gap-1 py-2.5 rounded-2xl bg-white shadow-sm text-[11px] font-semibold text-gray-700 hover:shadow-md"
              >
                <Calendar size={16} style={{ color: '#e05a4e' }} /> Google Cal
              </a>
              <button onClick={downloadIcs} className="flex flex-col items-center gap-1 py-2.5 rounded-2xl bg-white shadow-sm text-[11px] font-semibold text-gray-700 hover:shadow-md">
                <Download size={16} style={{ color: '#e05a4e' }} /> Apple / Outlook
              </button>
              <button onClick={share} className="flex flex-col items-center gap-1 py-2.5 rounded-2xl bg-white shadow-sm text-[11px] font-semibold text-gray-700 hover:shadow-md">
                {copied ? <Check size={16} className="text-green-600" /> : <Share2 size={16} style={{ color: '#e05a4e' }} />}
                {copied ? 'Link copied' : 'Share'}
              </button>
            </div>
            {userId && userId === event.user_id && (
              <button onClick={cancelEvent} className="w-full text-xs text-white/80 hover:text-white underline pt-2">
                Cancel this event
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
