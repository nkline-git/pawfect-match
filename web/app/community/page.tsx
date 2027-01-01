'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { MapPin, Plus, X, Loader2, MessageCircle, Home, CalendarDays, BookOpen } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import BottomNav from '@/components/ui/BottomNav'
import SponsoredBanner from '@/components/ui/SponsoredBanner'
import CityAutocomplete from '@/components/ui/CityAutocomplete'
import PostFeed from '@/components/community/PostFeed'
import EventCard from '@/components/community/EventCard'
import CreateEventForm from '@/components/community/CreateEventForm'
import NearYou from '@/components/community/NearYou'
import GuideList from '@/components/community/GuideList'
import ReportModal, { type ReportTarget } from '@/components/community/ReportModal'
import type { ComposerHandle } from '@/components/community/Composer'
import { POST_TOPICS, weeklyPrompt, isNear, whenGroup, NEAR_MILES, type WhenGroup } from '@/lib/community'
import { fetchEvents, setRsvp, type CommunityEvent, type Author } from '@/lib/communityData'
import { useCommunityLocation } from '@/hooks/useCommunityLocation'

type Tab = 'feed' | 'tails' | 'events' | 'guides'

const TABS: { value: Tab; label: string; icon: typeof MessageCircle }[] = [
  { value: 'feed',   label: 'Feed',        icon: MessageCircle },
  { value: 'tails',  label: 'Happy Tails', icon: Home },
  { value: 'events', label: 'Events',      icon: CalendarDays },
  { value: 'guides', label: 'Guides',      icon: BookOpen },
]

const ACCENT = '#e05a4e'

function Chip({ active, onClick, children, color = ACCENT }: { active: boolean; onClick: () => void; children: React.ReactNode; color?: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors flex-shrink-0 ${
        active ? 'text-white border-transparent' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
      }`}
      style={active ? { backgroundColor: color } : {}}
    >
      {children}
    </button>
  )
}

function EmptyCard({ icon, title, body, action }: { icon: string; title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm px-5 py-7 text-center">
      <span className="text-4xl" aria-hidden="true">{icon}</span>
      <p className="text-sm font-bold text-gray-900 mt-2">{title}</p>
      <p className="text-xs text-gray-500 mt-1 leading-relaxed">{body}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export default function CommunityPage() {
  const [supabase] = useState(createClient)

  const [tab, setTab] = useState<Tab>('feed')
  const [userId, setUserId]           = useState<string | null>(null)
  const [userProfile, setUserProfile] = useState<Author | null>(null)
  const [profileCity, setProfileCity] = useState<string | null>(null)
  const [authReady, setAuthReady]     = useState(false)

  const loc = useCommunityLocation(profileCity)
  const [editingCity, setEditingCity] = useState(false)
  const [cityDraft, setCityDraft]     = useState('')
  const [cityError, setCityError]     = useState<string | null>(null)
  const [savingCity, setSavingCity]   = useState(false)

  const [feedTopic, setFeedTopic] = useState('all')
  const [feedNear, setFeedNear]   = useState(false)

  const [events, setEvents]           = useState<CommunityEvent[]>([])
  const [eventsV2, setEventsV2]       = useState(false)
  const [eventsLoading, setEvLoading] = useState(true)
  const [eventsNear, setEventsNear]   = useState(true)
  const [showEventForm, setShowForm]  = useState(false)

  const [report, setReport] = useState<ReportTarget | null>(null)
  const composerRef = useRef<ComposerHandle>(null)
  const pendingCompose = useRef<string | null>(null)

  const prompt = useMemo(() => weeklyPrompt(), [])

  // Deep links: /community?tab=events, /community?compose=advice (from guides)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const t = params.get('tab')
    const compose = params.get('compose')
    ;(async () => {
      if (t === 'feed' || t === 'tails' || t === 'events' || t === 'guides') setTab(t)
      if (compose && POST_TOPICS.some(p => p.value === compose)) {
        setTab('feed')
        pendingCompose.current = compose
      }
    })()
  }, [])

  // Signed-in user + profile
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data } = await supabase.auth.getUser()
      if (cancelled) return
      if (data.user) {
        setUserId(data.user.id)
        const { data: p } = await supabase.from('profiles').select('first_name, avatar, city').eq('id', data.user.id).maybeSingle()
        if (cancelled) return
        if (p) { setUserProfile({ first_name: p.first_name, avatar: p.avatar }); setProfileCity(p.city ?? null) }
      }
      setAuthReady(true)
    })()
    return () => { cancelled = true }
  }, [supabase])

  // Focus the composer once it exists (deep link from a guide)
  useEffect(() => {
    if (!authReady || !pendingCompose.current) return
    const topic = pendingCompose.current
    const t = setTimeout(() => { composerRef.current?.focus(topic); pendingCompose.current = null }, 400)
    return () => clearTimeout(t)
  }, [authReady])

  // Events (shared by the Events tab and "near you")
  useEffect(() => {
    if (!authReady) return
    let cancelled = false
    ;(async () => {
      const res = await fetchEvents(supabase, userId)
      if (cancelled) return
      setEvents(res.events); setEventsV2(res.v2); setEvLoading(false)
    })()
    return () => { cancelled = true }
  }, [supabase, userId, authReady])

  const nearbyEvents = useMemo(
    () => events.filter(e => isNear(e, loc.origin)),
    [events, loc.origin],
  )
  const canFilterNear = !!loc.origin
  const shownEvents = canFilterNear && eventsNear ? nearbyEvents : events
  const grouped = useMemo(() => {
    const g = new Map<WhenGroup, CommunityEvent[]>()
    for (const ev of shownEvents) {
      const k = whenGroup(ev.starts_at)
      g.set(k, [...(g.get(k) ?? []), ev])
    }
    return g
  }, [shownEvents])

  const rsvp = async (ev: CommunityEvent) => {
    if (!userId) return
    const going = !ev.going
    const patch = (e: CommunityEvent) => e.id === ev.id ? { ...e, going, going_count: Math.max(0, e.going_count + (going ? 1 : -1)) } : e
    setEvents(prev => prev.map(patch))
    const { error } = await setRsvp(supabase, userId, ev.id, going)
    if (error) setEvents(prev => prev.map(e => e.id === ev.id ? ev : e))
  }

  const saveCity = async (value?: string) => {
    const v = (value ?? cityDraft).trim()
    setSavingCity(true); setCityError(null)
    const ok = await loc.setLocation(v)
    setSavingCity(false)
    if (!ok) { setCityError(`Couldn't find "${v}". Try "City, ST" or a ZIP code.`); return }
    setEditingCity(false)
  }

  const answerPrompt = () => {
    if (tab !== 'feed') setTab('feed')
    setTimeout(() => composerRef.current?.focus(prompt.topic), 50)
  }

  const location = { label: loc.label, origin: loc.origin }

  return (
    <div className="app-shell-height flex items-start justify-center px-3 py-2 overflow-hidden">
      <div className="w-full max-w-[390px] h-full flex flex-col overflow-hidden">

        {/* Header */}
        <header className="bg-white rounded-2xl shadow-sm mb-2 px-4 py-3 flex-shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h1 className="flex items-center gap-1.5 text-lg font-bold min-w-0">
              <span className="text-lg" aria-hidden="true">🐾</span>
              <span style={{ color: ACCENT }}>Pawfect</span>
              <span className="text-gray-900">Community</span>
            </h1>
            <button
              onClick={() => { setCityDraft(loc.label); setCityError(null); setEditingCity(v => !v) }}
              className="flex items-center gap-1 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 px-2.5 py-1.5 rounded-full max-w-[128px] flex-shrink-0"
              aria-expanded={editingCity}
            >
              <MapPin size={12} className="flex-shrink-0" style={{ color: ACCENT }} />
              <span className="truncate">{loc.ready ? (loc.label ? loc.label.split(',')[0] : 'Set city') : '…'}</span>
            </button>
          </div>

          {editingCity && (
            <div className="mt-3">
              <p className="text-xs text-gray-500 mb-1.5">Your city is used to show posts, events and lost pets near you.</p>
              <div className="flex gap-2">
                <div className="flex-1">
                  <CityAutocomplete
                    value={cityDraft}
                    onChange={setCityDraft}
                    onSelect={v => saveCity(v)}
                    onEnter={v => saveCity(v)}
                    autoFocus
                  />
                </div>
                <button
                  onClick={() => saveCity()}
                  disabled={savingCity}
                  className="px-3 rounded-xl text-white text-sm font-semibold disabled:opacity-50"
                  style={{ backgroundColor: ACCENT }}
                >
                  {savingCity ? <Loader2 size={14} className="animate-spin" /> : 'Save'}
                </button>
              </div>
              {cityError && <p className="text-xs text-red-600 mt-1">{cityError}</p>}
            </div>
          )}

          {/* Tabs */}
          <nav className="grid grid-cols-4 gap-1 mt-3 bg-gray-100 rounded-xl p-1" aria-label="Community sections">
            {TABS.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => setTab(value)}
                aria-current={tab === value ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                  tab === value ? 'bg-white shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
                style={tab === value ? { color: ACCENT } : {}}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </nav>
        </header>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto pb-2">

          {/* ── FEED ── */}
          {tab === 'feed' && (
            <>
              {/* Weekly question from the app */}
              <div className="rounded-2xl shadow-sm p-3.5 mb-3 text-white" style={{ background: 'linear-gradient(135deg,#e05a4e,#f08a5d)' }}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">This week&apos;s question</p>
                <p className="text-[15px] font-semibold leading-snug mt-1">{prompt.text}</p>
                {userId ? (
                  <button onClick={answerPrompt} className="mt-2.5 text-xs font-bold bg-white px-3 py-1.5 rounded-full" style={{ color: ACCENT }}>
                    Answer it
                  </button>
                ) : (
                  <Link href="/login?next=/community" className="inline-block mt-2.5 text-xs font-bold bg-white px-3 py-1.5 rounded-full" style={{ color: ACCENT }}>
                    Sign in to answer
                  </Link>
                )}
              </div>

              <NearYou
                origin={loc.origin}
                label={loc.label}
                events={nearbyEvents}
                onSeeEvents={() => { setEventsNear(true); setTab('events') }}
              />

              <SponsoredBanner placement="community" />

              {/* Filters */}
              <div className="flex gap-1.5 mb-3 overflow-x-auto scrollbar-none px-0.5">
                {canFilterNear && (
                  <Chip active={feedNear} onClick={() => setFeedNear(v => !v)} color="#2563eb">
                    <MapPin size={11} /> Near me
                  </Chip>
                )}
                <Chip active={feedTopic === 'all'} onClick={() => setFeedTopic('all')}>All</Chip>
                {POST_TOPICS.map(t => (
                  <Chip key={t.value} active={feedTopic === t.value} onClick={() => setFeedTopic(t.value)} color={t.color}>
                    {t.icon} {t.label}
                  </Chip>
                ))}
              </div>

              <PostFeed
                key={`feed-${feedTopic}-${feedNear}`}
                topic={feedTopic}
                near={feedNear ? loc.origin : null}
                userId={userId}
                userProfile={userProfile}
                authReady={authReady}
                location={location}
                composer={{ placeholder: 'Share a tip, a story, or ask a question…' }}
                composerRef={composerRef}
                signInPrompt="Sign in to post, comment and like"
                onReport={setReport}
                emptyState={
                  <EmptyCard
                    icon="🐾"
                    title={feedNear ? `No posts near ${loc.label.split(',')[0]} yet` : 'Be one of the first voices here'}
                    body={feedNear
                      ? `Nothing tagged within ${NEAR_MILES} miles yet. Post something and your neighbors will see it first.`
                      : 'Ask a question, share a training tip, or tell us about your pet. Every community starts with one post.'}
                    action={feedNear ? (
                      <button onClick={() => setFeedNear(false)} className="text-xs font-semibold" style={{ color: ACCENT }}>See posts from everywhere</button>
                    ) : undefined}
                  />
                }
              />

              {/* Get involved */}
              <p className="text-sm font-bold text-gray-800 mt-5 mb-2 px-1">Get involved</p>
              <div className="grid grid-cols-2 gap-2 mb-2">
                <Link href="/rehome" className="bg-white rounded-2xl shadow-sm p-3 hover:shadow-md transition-shadow">
                  <span className="text-xl" aria-hidden="true">💛</span>
                  <p className="text-xs font-bold text-gray-800 mt-1">Rehome a pet</p>
                  <p className="text-[11px] text-gray-500 leading-tight mt-0.5">Find them a loving home nearby</p>
                </Link>
                <Link href="/rescue/verify" className="bg-white rounded-2xl shadow-sm p-3 hover:shadow-md transition-shadow">
                  <span className="text-xl" aria-hidden="true">🏠</span>
                  <p className="text-xs font-bold text-gray-800 mt-1">Run a rescue?</p>
                  <p className="text-[11px] text-gray-500 leading-tight mt-0.5">List your animals and events free</p>
                </Link>
                <Link href="/stores/register" className="bg-white rounded-2xl shadow-sm p-3 hover:shadow-md transition-shadow">
                  <span className="text-xl" aria-hidden="true">🏪</span>
                  <p className="text-xs font-bold text-gray-800 mt-1">Own a pet store?</p>
                  <p className="text-[11px] text-gray-500 leading-tight mt-0.5">Create your free store page</p>
                </Link>
                <Link href="/sponsors" className="bg-white rounded-2xl shadow-sm p-3 hover:shadow-md transition-shadow">
                  <span className="text-xl" aria-hidden="true">💼</span>
                  <p className="text-xs font-bold text-gray-800 mt-1">Pet business?</p>
                  <p className="text-[11px] text-gray-500 leading-tight mt-0.5">Sponsor local adoptions</p>
                </Link>
              </div>
            </>
          )}

          {/* ── HAPPY TAILS ── */}
          {tab === 'tails' && (
            <>
              <div className="bg-white rounded-2xl shadow-sm p-4 mb-3" style={{ background: 'linear-gradient(135deg,#fff7ed,#ffe4e6)' }}>
                <p className="text-lg font-bold text-gray-900">🏡 Happy Tails</p>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  Adopted pets in their new homes, shared by the people who adopted them.
                  Your story shows someone on the fence what adoption looks like.
                </p>
              </div>
              <PostFeed
                key="tails"
                topic="stories"
                userId={userId}
                userProfile={userProfile}
                authReady={authReady}
                location={location}
                composer={{ fixedTopic: 'stories', placeholder: "How's your adopted pet doing? Tell their story…" }}
                signInPrompt="Sign in to share your adoption story"
                onReport={setReport}
                emptyState={
                  <EmptyCard
                    icon="📸"
                    title="Share the first Happy Tail"
                    body="Adopted a pet? Post a photo and a few lines about how they're settling in: their name, their quirks, the day you met."
                  />
                }
              />
            </>
          )}

          {/* ── EVENTS ── */}
          {tab === 'events' && (
            <>
              <div className="flex items-center gap-1.5 mb-3">
                {canFilterNear && (
                  <>
                    <Chip active={eventsNear} onClick={() => setEventsNear(true)} color="#2563eb">
                      <MapPin size={11} /> Near {loc.label.split(',')[0]}
                    </Chip>
                    <Chip active={!eventsNear} onClick={() => setEventsNear(false)}>Everywhere</Chip>
                  </>
                )}
                <div className="flex-1" />
                {userId && (
                  <button
                    onClick={() => setShowForm(v => !v)}
                    className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full text-white flex-shrink-0"
                    style={{ backgroundColor: showEventForm ? '#6b7280' : ACCENT }}
                  >
                    {showEventForm ? <><X size={12} /> Cancel</> : <><Plus size={12} /> Post event</>}
                  </button>
                )}
              </div>

              {showEventForm && userId && (
                <CreateEventForm
                  userId={userId}
                  v2={eventsV2}
                  defaultCity={loc.label}
                  onCreated={ev => {
                    setEvents(prev => [...prev, ev].sort((a, b) => a.starts_at.localeCompare(b.starts_at)))
                    setShowForm(false)
                  }}
                />
              )}

              {eventsLoading ? (
                <div className="flex flex-col gap-3">
                  {Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="bg-white rounded-2xl p-3 shadow-sm animate-pulse flex gap-3">
                      <div className="w-14 h-16 rounded-xl bg-gray-200" />
                      <div className="flex-1 space-y-2 pt-1">
                        <div className="h-3.5 bg-gray-200 rounded w-3/4" />
                        <div className="h-2.5 bg-gray-100 rounded w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : shownEvents.length === 0 ? (
                <EmptyCard
                  icon="📅"
                  title={canFilterNear && eventsNear ? `No upcoming events near ${loc.label.split(',')[0]}` : 'No upcoming events yet'}
                  body={userId
                    ? 'Hosting an adoption day, fundraiser, volunteer shift or dog meetup? Post it and it shows up for people nearby.'
                    : 'Rescues and members post adoption days, fundraisers and meetups here. Sign in to post one.'}
                  action={canFilterNear && eventsNear && events.length > 0 ? (
                    <button onClick={() => setEventsNear(false)} className="text-xs font-semibold" style={{ color: ACCENT }}>
                      See {events.length} event{events.length === 1 ? '' : 's'} elsewhere
                    </button>
                  ) : !userId ? (
                    <Link href="/login?next=/community" className="text-xs font-semibold" style={{ color: ACCENT }}>Sign in</Link>
                  ) : undefined}
                />
              ) : (
                (['This week', 'Next week', 'Later'] as WhenGroup[]).map(group => {
                  const list = grouped.get(group)
                  if (!list?.length) return null
                  return (
                    <section key={group} className="mb-3">
                      <p className="text-sm font-bold text-gray-800 mb-1.5 px-1">{group}</p>
                      <div className="flex flex-col gap-2">
                        {list.map(ev => (
                          <EventCard
                            key={ev.id}
                            ev={ev}
                            origin={loc.origin}
                            userId={userId}
                            rsvpEnabled={eventsV2}
                            onRsvp={rsvp}
                            onReport={setReport}
                          />
                        ))}
                      </div>
                    </section>
                  )
                })
              )}
            </>
          )}

          {/* ── GUIDES ── */}
          {tab === 'guides' && (
            <>
              <div className="bg-white rounded-2xl shadow-sm p-4 mb-3">
                <p className="text-lg font-bold text-gray-900">📚 New pet parent guides</p>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  Short, practical reads for the first weeks with your new pet. Still have a question? Ask the community.
                </p>
              </div>
              <GuideList />
              <button
                onClick={() => { setTab('feed'); setTimeout(() => composerRef.current?.focus('advice'), 50) }}
                className="w-full mt-3 py-3 rounded-2xl text-white text-sm font-semibold flex items-center justify-center gap-2"
                style={{ backgroundColor: ACCENT }}
              >
                <MessageCircle size={15} /> Ask the community
              </button>
            </>
          )}

        </div>{/* end scrollable */}
        <BottomNav />
      </div>

      {report && <ReportModal target={report} onClose={() => setReport(null)} />}
    </div>
  )
}
