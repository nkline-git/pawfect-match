'use client'

import { useState } from 'react'
import { Loader2, Plus } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { EVENT_TYPES, friendlyWriteError } from '@/lib/community'
import { geocodeCity } from '@/lib/geocode'
import type { CommunityEvent } from '@/lib/communityData'
import CityAutocomplete from '@/components/ui/CityAutocomplete'

const inputCls = 'w-full border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none placeholder:text-gray-400 focus:border-[#e05a4e] bg-white text-gray-800'

export default function CreateEventForm({
  userId, v2, defaultCity, onCreated,
}: {
  userId: string
  v2: boolean
  defaultCity: string
  onCreated: (ev: CommunityEvent) => void
}) {
  const [supabase] = useState(createClient)
  const [title, setTitle]       = useState('')
  const [evType, setEvType]     = useState('adoption_event')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt]     = useState('')
  const [venue, setVenue]       = useState('')
  const [city, setCity]         = useState(defaultCity)
  const [desc, setDesc]         = useState('')
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState<string | null>(null)

  const create = async () => {
    if (!title.trim() || !startsAt) { setError('Add a title and a start date and time.'); return }
    const start = new Date(startsAt)
    if (start.getTime() < Date.now() - 60_000) { setError('The start time is in the past.'); return }
    const end = endsAt ? new Date(endsAt) : null
    if (end && end <= start) { setError('The end time needs to be after the start.'); return }
    if (v2 && !city.trim()) { setError('Add the city or ZIP so people nearby can find it.'); return }

    setSaving(true); setError(null)
    let coords: { lat: number; lon: number } | null = null
    if (v2) {
      coords = await geocodeCity(city)
      if (!coords) { setSaving(false); setError(`Couldn't find "${city}". Try "City, ST" or a ZIP code.`); return }
    }

    const row: Record<string, unknown> = {
      user_id: userId, title: title.trim(), description: desc.trim() || null,
      event_type: evType, location: venue.trim() || null,
      starts_at: start.toISOString(), ends_at: end ? end.toISOString() : null,
    }
    if (v2) { row.city = city.trim(); row.lat = coords!.lat; row.lon = coords!.lon }

    const { data, error } = await supabase.from('events').insert(row).select('id').single()
    setSaving(false)
    if (error || !data) { setError(friendlyWriteError(error?.message, 'Could not create the event. Please try again.')); return }

    onCreated({
      id: data.id, user_id: userId, title: title.trim(), description: desc.trim() || null,
      event_type: evType, location: venue.trim() || null, city: v2 ? city.trim() : null,
      lat: coords?.lat ?? null, lon: coords?.lon ?? null,
      starts_at: start.toISOString(), ends_at: end ? end.toISOString() : null,
      going_count: 0, rescue: null, going: false,
    })
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm p-3.5 mb-3 space-y-2">
      <p className="text-sm font-semibold text-gray-800">Post an event</p>
      <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Event title *" maxLength={120} className={inputCls} aria-label="Event title" />
      <select value={evType} onChange={e => setEvType(e.target.value)} className={inputCls} aria-label="Event type">
        {Object.entries(EVENT_TYPES).map(([v, m]) => <option key={v} value={v}>{m.icon} {m.label}</option>)}
      </select>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[11px] text-gray-500">
          Starts *
          <input type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} className={`${inputCls} mt-0.5`} />
        </label>
        <label className="text-[11px] text-gray-500">
          Ends
          <input type="datetime-local" value={endsAt} onChange={e => setEndsAt(e.target.value)} className={`${inputCls} mt-0.5`} />
        </label>
      </div>
      <input value={venue} onChange={e => setVenue(e.target.value)} placeholder="Venue or address" maxLength={160} className={inputCls} aria-label="Venue or address" />
      {v2 && (
        <div>
          <CityAutocomplete value={city} onChange={setCity} placeholder="City, ST or ZIP *" />
        </div>
      )}
      <textarea value={desc} onChange={e => setDesc(e.target.value)} placeholder="What should people know? (optional)" rows={3} maxLength={2000} className={`${inputCls} resize-none`} aria-label="Description" />
      {error && <p className="text-xs text-red-600">{error}</p>}
      <button
        onClick={create}
        disabled={saving}
        className="w-full py-2.5 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
        style={{ backgroundColor: '#e05a4e' }}
      >
        {saving ? <Loader2 size={14} className="animate-spin" /> : <><Plus size={14} /> Post event</>}
      </button>
    </div>
  )
}
