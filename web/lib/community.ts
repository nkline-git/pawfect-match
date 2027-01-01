// Shared, pure helpers for the Community section (feed, Happy Tails,
// events, guides). No Supabase or browser APIs here, so it's all testable.

export const POST_TOPICS = [
  { value: 'general',    label: 'General',      icon: '🐾', color: '#6b7280' },
  { value: 'stories',    label: 'Happy Tails',  icon: '🏡', color: '#e05a4e' },
  { value: 'advice',     label: 'Advice',       icon: '💡', color: '#8b5cf6' },
  { value: 'training',   label: 'Training',     icon: '🎓', color: '#d97706' },
  { value: 'health',     label: 'Health',       icon: '🩺', color: '#dc2626' },
  { value: 'lost_found', label: 'Lost & Found', icon: '🔍', color: '#2563eb' },
] as const

export type TopicValue = (typeof POST_TOPICS)[number]['value']

export function topicMeta(value: string) {
  return POST_TOPICS.find(t => t.value === value) ?? POST_TOPICS[0]
}

export const EVENT_TYPES: Record<string, { icon: string; color: string; label: string }> = {
  adoption_event: { icon: '🐾', color: '#e05a4e', label: 'Adoption event' },
  fundraiser:     { icon: '💰', color: '#8b5cf6', label: 'Fundraiser' },
  volunteer_day:  { icon: '🤝', color: '#16a34a', label: 'Volunteer day' },
  training:       { icon: '🎓', color: '#d97706', label: 'Training class' },
  meetup:         { icon: '☕', color: '#2563eb', label: 'Meetup' },
  other:          { icon: '📅', color: '#6b7280', label: 'Event' },
}

export function eventMeta(type: string) {
  return EVENT_TYPES[type] ?? EVENT_TYPES.other
}

// Radius for "near me" in the feed and events.
export const NEAR_MILES = 50

export function timeAgo(iso: string, now: number = Date.now()) {
  const diff  = now - new Date(iso).getTime()
  const mins  = Math.floor(diff / 60_000)
  const hours = Math.floor(diff / 3_600_000)
  const days  = Math.floor(diff / 86_400_000)
  if (mins  < 1)  return 'just now'
  if (mins  < 60) return `${mins}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days  < 7)  return `${days}d ago`
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function distanceMiles(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 3959
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

type Located = { lat?: number | null; lon?: number | null }

/** True when the item has coordinates within `miles` of `origin`. */
export function isNear(item: Located, origin: { lat: number; lon: number } | null, miles = NEAR_MILES) {
  if (!origin || item.lat == null || item.lon == null) return false
  return distanceMiles(origin.lat, origin.lon, item.lat, item.lon) <= miles
}

// ── Weekly conversation prompt ─────────────────────────────────────
// A question from the app to get people talking. Rotates every Monday
// (UTC) so everyone sees the same prompt in the same week.
export const WEEKLY_PROMPTS: { text: string; topic: TopicValue }[] = [
  { text: 'How did you meet your pet? Tell us your gotcha-day story.',       topic: 'stories' },
  { text: "What's one thing you wish you'd known before adopting?",          topic: 'advice' },
  { text: "Show us your pet's favorite nap spot.",                            topic: 'general' },
  { text: 'What helped most in your rescue pet\'s first week home?',          topic: 'advice' },
  { text: "What's your pet's silliest habit?",                                topic: 'general' },
  { text: 'Training win this week? Big or small, share it.',                  topic: 'training' },
  { text: 'Best dog-friendly (or cat-approved) spot in your town?',           topic: 'general' },
  { text: 'Senior pet people: what do you love most about older pets?',       topic: 'stories' },
  { text: 'How did you pick your pet\'s name?',                               topic: 'general' },
  { text: 'How did you win over a shy or scared pet?',                        topic: 'advice' },
  { text: 'Fostering right now? Tell us how it\'s going.',                    topic: 'stories' },
  { text: 'What toy or treat has actually lasted in your house?',             topic: 'general' },
]

const WEEK_MS = 7 * 86_400_000
// 1970-01-05 was a Monday, so weeks roll over on Monday 00:00 UTC.
const FIRST_MONDAY = Date.UTC(1970, 0, 5)

export function weeklyPrompt(now: number = Date.now()) {
  const week = Math.floor((now - FIRST_MONDAY) / WEEK_MS)
  const i = ((week % WEEKLY_PROMPTS.length) + WEEKLY_PROMPTS.length) % WEEKLY_PROMPTS.length
  return WEEKLY_PROMPTS[i]
}

// ── Events ─────────────────────────────────────────────────────────
export type CalendarEvent = {
  id: string
  title: string
  description?: string | null
  location?: string | null
  city?: string | null
  starts_at: string
  ends_at?: string | null
}

/** Events without an end time are treated as two hours long. */
export function eventEnd(ev: Pick<CalendarEvent, 'starts_at' | 'ends_at'>) {
  if (ev.ends_at) return new Date(ev.ends_at)
  return new Date(new Date(ev.starts_at).getTime() + 2 * 3_600_000)
}

function icsStamp(d: Date) {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function icsEscape(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1')
}

export function eventWhere(ev: Pick<CalendarEvent, 'location' | 'city'>) {
  const parts = [ev.location?.trim(), ev.city?.trim()].filter(Boolean) as string[]
  // Don't repeat the city when the address already ends with it
  if (parts.length === 2 && parts[0].toLowerCase().includes(parts[1].toLowerCase())) return parts[0]
  return parts.join(', ')
}

/** An .ics file body for "Add to calendar" (Apple/Outlook/most apps). */
export function eventToIcs(ev: CalendarEvent, url: string, now: Date = new Date()) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pawfect Match//Community Events//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${ev.id}@pawfectmatch.app`,
    `DTSTAMP:${icsStamp(now)}`,
    `DTSTART:${icsStamp(new Date(ev.starts_at))}`,
    `DTEND:${icsStamp(eventEnd(ev))}`,
    `SUMMARY:${icsEscape(ev.title)}`,
  ]
  const where = eventWhere(ev)
  if (where) lines.push(`LOCATION:${icsEscape(where)}`)
  const desc = [ev.description?.trim(), url].filter(Boolean).join('\n\n')
  lines.push(`DESCRIPTION:${icsEscape(desc)}`, `URL:${url}`, 'END:VEVENT', 'END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}

export function googleCalendarUrl(ev: CalendarEvent, url: string) {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    dates: `${icsStamp(new Date(ev.starts_at))}/${icsStamp(eventEnd(ev))}`,
    details: [ev.description?.trim(), url].filter(Boolean).join('\n\n'),
  })
  const where = eventWhere(ev)
  if (where) p.set('location', where)
  return `https://calendar.google.com/calendar/render?${p}`
}

export type WhenGroup = 'This week' | 'Next week' | 'Later'

/** Groups upcoming events for the list headers (weeks start Monday, local time). */
export function whenGroup(startsAt: string, now: Date = new Date()): WhenGroup {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  const dow = (start.getDay() + 6) % 7 // Monday = 0
  start.setDate(start.getDate() - dow)
  const nextWeek  = new Date(start); nextWeek.setDate(start.getDate() + 7)
  const weekAfter = new Date(start); weekAfter.setDate(start.getDate() + 14)
  const t = new Date(startsAt)
  if (t < nextWeek) return 'This week'
  if (t < weekAfter) return 'Next week'
  return 'Later'
}

// ── Photos ─────────────────────────────────────────────────────────
export const COMMUNITY_PHOTO_PREFIX = 'community/'

/** Matches the DB check: community/<user uuid>/<safe file name>. */
export function isCommunityImagePath(path: string) {
  return /^community\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80}$/.test(path)
}

export function communityImagePath(userId: string, now: number = Date.now(), rand: string = Math.random().toString(36).slice(2, 8)) {
  return `${COMMUNITY_PHOTO_PREFIX}${userId}/${now}-${rand}.jpg`
}

// ── Errors ─────────────────────────────────────────────────────────
/** Friendly text for a Supabase write error (rate limit raised by 018). */
export function friendlyWriteError(message: string | undefined, fallback: string) {
  if (!message) return fallback
  const m = message.match(/rate_limited:\s*(.+)$/)
  if (m) return m[1]
  if (/row-level security/i.test(message)) return 'Please sign in again and retry.'
  return fallback
}
