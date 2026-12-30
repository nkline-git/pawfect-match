'use client'

import { useState, useEffect, useRef } from 'react'
import { MapPin } from 'lucide-react'
import { suggestPlaces } from '@/lib/geocode'

type Suggestion = { key: string; label: string }

// City input with validated suggestions from our own Census place table
// (/api/geo/suggest).
// Free typing still works, but picking a suggestion guarantees a value the
// geocoder can resolve — typos and unknown towns break radius search.
export default function CityAutocomplete({
  value,
  onChange,
  onSelect,
  onEnter,
  placeholder = 'San Diego, CA',
  autoFocus = false,
}: {
  value: string
  onChange: (city: string) => void
  // Fires only when a suggestion is actually picked (click or arrow+Enter) —
  // distinct from onChange, which also fires on every keystroke. Callers
  // that want to auto-apply the moment a validated place is chosen (rather
  // than waiting for a separate submit) should use this instead of onChange.
  onSelect?: (city: string) => void
  // Fires on Enter when no suggestion is highlighted (freehand typing —
  // e.g. a zip code, which the city-only suggestion API may not surface).
  onEnter?: (typedValue: string) => void
  placeholder?: string
  autoFocus?: boolean
}) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [open,        setOpen]        = useState(false)
  const [highlight,   setHighlight]   = useState(-1)
  const skipNextFetch = useRef(false)
  const containerRef  = useRef<HTMLDivElement>(null)

  // Debounced suggestion fetch as the user types
  useEffect(() => {
    if (skipNextFetch.current) { skipNextFetch.current = false; return }
    const q = value.trim()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q.length < 2) { setSuggestions([]); setOpen(false); return }

    const ctrl  = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const items: Suggestion[] = (await suggestPlaces(q, undefined, ctrl.signal))
          .map(r => ({ key: r.label, label: r.label }))
        setSuggestions(items)
        setOpen(items.length > 0)
        setHighlight(-1)
      } catch { /* suggestions are best-effort — manual input still works */ }
    }, 250)
    return () => { clearTimeout(timer); ctrl.abort() }
  }, [value])

  // Close when clicking outside
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  const select = (s: Suggestion) => {
    skipNextFetch.current = true
    onChange(s.label)
    onSelect?.(s.label)
    setOpen(false)
    setSuggestions([])
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (open && suggestions.length > 0) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setHighlight(h => (h + 1) % suggestions.length); return }
      if (e.key === 'ArrowUp')   { e.preventDefault(); setHighlight(h => (h - 1 + suggestions.length) % suggestions.length); return }
      if (e.key === 'Enter' && highlight >= 0) { e.preventDefault(); select(suggestions[highlight]); return }
      if (e.key === 'Escape') { setOpen(false); return }
    }
    if (e.key === 'Enter') onEnter?.(value)
  }

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={e => { e.target.style.borderColor = '#e05a4e'; if (suggestions.length > 0) setOpen(true) }}
        onBlur={e => e.target.style.borderColor = '#e5e7eb'}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none transition-all placeholder:text-gray-400"
      />
      {open && (
        <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-gray-100 rounded-xl shadow-lg overflow-hidden">
          {suggestions.map((s, i) => (
            <button
              key={s.key}
              type="button"
              // mousedown so selection wins over the input's blur
              onMouseDown={e => { e.preventDefault(); select(s) }}
              onMouseEnter={() => setHighlight(i)}
              className={`w-full flex items-center gap-2 px-3.5 py-2.5 text-sm text-left transition-colors ${
                i === highlight ? 'bg-red-50 text-gray-900' : 'text-gray-700'
              }`}
            >
              <MapPin size={13} className="text-gray-400 flex-shrink-0" />
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
