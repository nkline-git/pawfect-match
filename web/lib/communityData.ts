// Supabase reads/writes for the Community section. Works before and after
// migration 018: when the new columns/tables are missing, reads fall back
// to the original columns and the new features (photos, comments, RSVPs,
// near-me) report themselves as unavailable instead of erroring.

import type { createClient } from '@/lib/supabase/client'
import { distanceMiles, NEAR_MILES } from '@/lib/community'

type Client = ReturnType<typeof createClient>
type Origin = { lat: number; lon: number }

export type Author = { first_name: string; avatar: string }

export type FeedPost = {
  id: string
  user_id: string
  content: string
  topic: string
  likes: number
  created_at: string
  image_url: string | null
  city: string | null
  lat: number | null
  lon: number | null
  comment_count: number
  author: Author | null
  liked: boolean
}

export type PostComment = {
  id: string
  post_id: string
  user_id: string
  content: string
  created_at: string
  author: Author | null
}

export type CommunityEvent = {
  id: string
  user_id: string | null
  title: string
  description: string | null
  event_type: string
  location: string | null
  city: string | null
  lat: number | null
  lon: number | null
  starts_at: string
  ends_at: string | null
  going_count: number
  rescue: { name: string; logo: string } | null
  going: boolean
}

export type NearbyLostPet = {
  id: string
  name: string
  species: string
  photo_url: string | null
  last_seen_location: string
  last_seen_at: string
  distance: number
}

const MISSING_COLUMN = '42703'
const MISSING_TABLE  = '42P01'
const PHOTO_BUCKET   = 'pet-photos'

const POST_V2 = 'id, user_id, content, topic, likes, created_at, image_path, city, lat, lon, comment_count'
const POST_V1 = 'id, user_id, content, topic, likes, created_at'

const EVENT_V2 = 'id, user_id, title, description, event_type, location, city, lat, lon, starts_at, ends_at, going_count, rescue:rescues(name, logo)'
const EVENT_V1 = 'id, user_id, title, description, event_type, location, starts_at, ends_at, rescue:rescues(name, logo)'

// Degrees of latitude/longitude that cover `miles` — a cheap bounding box
// for the DB query, refined with a real distance check afterwards.
function bbox(o: Origin, miles: number) {
  const dLat = miles / 69
  const dLon = miles / (69 * Math.max(0.2, Math.cos(o.lat * Math.PI / 180)))
  return { minLat: o.lat - dLat, maxLat: o.lat + dLat, minLon: o.lon - dLon, maxLon: o.lon + dLon }
}

export function photoUrl(supabase: Client, path: string | null | undefined) {
  if (!path) return null
  return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl
}

export async function uploadCommunityPhoto(supabase: Client, path: string, blob: Blob) {
  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, {
    contentType: 'image/jpeg',
    cacheControl: '31536000',
    upsert: false,
  })
  return error ? error.message : null
}

async function authorsFor(supabase: Client, userIds: string[]) {
  const map = new Map<string, Author>()
  const ids = [...new Set(userIds)]
  if (ids.length === 0) return map
  const { data } = await supabase.from('profiles').select('id, first_name, avatar').in('id', ids)
  for (const p of (data ?? []) as { id: string; first_name: string; avatar: string }[]) {
    map.set(p.id, { first_name: p.first_name, avatar: p.avatar })
  }
  return map
}

// ── Posts ──────────────────────────────────────────────────────────
export type PostQuery = {
  topic?: string            // 'all' or a topic value
  near?: Origin | null      // only posts tagged within NEAR_MILES
  photosOnly?: boolean
  before?: string           // created_at cursor for "load more"
  limit?: number
  userId?: string | null    // to mark which posts the viewer liked
}

export type PostPage = { posts: FeedPost[]; v2: boolean; hasMore: boolean; missing: boolean }

export async function fetchPosts(supabase: Client, q: PostQuery): Promise<PostPage> {
  const limit = q.limit ?? 20

  const build = (cols: string, v2: boolean) => {
    let query = supabase.from('community_posts').select(cols)
      .eq('hidden', false)
      .order('created_at', { ascending: false })
      .limit(limit + 1)
    if (q.topic && q.topic !== 'all') query = query.eq('topic', q.topic)
    if (q.before) query = query.lt('created_at', q.before)
    if (v2 && q.photosOnly) query = query.not('image_path', 'is', null)
    if (v2 && q.near) {
      const b = bbox(q.near, NEAR_MILES)
      query = query.gte('lat', b.minLat).lte('lat', b.maxLat).gte('lon', b.minLon).lte('lon', b.maxLon)
    }
    return query
  }

  let v2 = true
  let { data, error } = await build(POST_V2, true)
  if (error?.code === MISSING_COLUMN) {
    v2 = false
    ;({ data, error } = await build(POST_V1, false))
  }
  if (error?.code === MISSING_TABLE) return { posts: [], v2: false, hasMore: false, missing: true }
  if (error) throw new Error(error.message)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let rows = (data ?? []) as any[]
  const hasMore = rows.length > limit
  rows = rows.slice(0, limit)
  if (v2 && q.near) rows = rows.filter(r => r.lat != null && distanceMiles(q.near!.lat, q.near!.lon, r.lat, r.lon) <= NEAR_MILES)

  const authors = await authorsFor(supabase, rows.map(r => r.user_id))
  let liked = new Set<string>()
  if (q.userId && rows.length > 0) {
    const { data: likes } = await supabase.from('post_likes').select('post_id')
      .eq('user_id', q.userId).in('post_id', rows.map(r => r.id))
    liked = new Set((likes ?? []).map((l: { post_id: string }) => l.post_id))
  }

  return {
    v2, hasMore, missing: false,
    posts: rows.map(r => toPost(supabase, r, authors.get(r.user_id) ?? null, liked.has(r.id))),
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toPost(supabase: Client, r: any, author: Author | null, liked: boolean): FeedPost {
  return {
    id: r.id, user_id: r.user_id, content: r.content, topic: r.topic,
    likes: r.likes ?? 0, created_at: r.created_at,
    image_url: photoUrl(supabase, r.image_path),
    city: r.city ?? null, lat: r.lat ?? null, lon: r.lon ?? null,
    comment_count: r.comment_count ?? 0,
    author, liked,
  }
}

export async function fetchPost(supabase: Client, id: string, userId?: string | null) {
  let v2 = true
  let { data, error } = await supabase.from('community_posts').select(POST_V2).eq('id', id).eq('hidden', false).maybeSingle()
  if (error?.code === MISSING_COLUMN) {
    v2 = false
    ;({ data, error } = await supabase.from('community_posts').select(POST_V1).eq('id', id).eq('hidden', false).maybeSingle())
  }
  if (error || !data) return { post: null, v2 }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const r = data as any
  const authors = await authorsFor(supabase, [r.user_id])
  let liked = false
  if (userId) {
    const { data: like } = await supabase.from('post_likes').select('post_id')
      .eq('user_id', userId).eq('post_id', id).maybeSingle()
    liked = !!like
  }
  return { post: toPost(supabase, r, authors.get(r.user_id) ?? null, liked), v2 }
}

export type NewPost = {
  userId: string
  content: string
  topic: string
  imagePath?: string | null
  city?: string | null
  lat?: number | null
  lon?: number | null
}

export async function createPost(supabase: Client, p: NewPost, v2: boolean) {
  const row: Record<string, unknown> = { user_id: p.userId, content: p.content, topic: p.topic }
  if (v2) {
    row.image_path = p.imagePath ?? null
    row.city = p.city ?? null
    row.lat = p.lat ?? null
    row.lon = p.lon ?? null
  }
  return supabase.from('community_posts').insert(row).select(v2 ? POST_V2 : POST_V1).single()
}

export async function deletePost(supabase: Client, id: string) {
  return supabase.from('community_posts').delete().eq('id', id)
}

export async function setLike(supabase: Client, userId: string, postId: string, like: boolean) {
  return like
    ? supabase.from('post_likes').insert({ user_id: userId, post_id: postId })
    : supabase.from('post_likes').delete().eq('user_id', userId).eq('post_id', postId)
}

export { toPost as rowToPost }

// ── Comments ───────────────────────────────────────────────────────
export async function fetchComments(supabase: Client, postId: string): Promise<{ comments: PostComment[]; available: boolean }> {
  const { data, error } = await supabase.from('post_comments')
    .select('id, post_id, user_id, content, created_at')
    .eq('post_id', postId)
    .eq('hidden', false)
    .order('created_at', { ascending: true })
    .limit(200)
  if (error) return { comments: [], available: error.code !== MISSING_TABLE && error.code !== 'PGRST205' }
  const rows = (data ?? []) as Omit<PostComment, 'author'>[]
  const authors = await authorsFor(supabase, rows.map(r => r.user_id))
  return { available: true, comments: rows.map(r => ({ ...r, author: authors.get(r.user_id) ?? null })) }
}

export async function addComment(supabase: Client, userId: string, postId: string, content: string) {
  return supabase.from('post_comments')
    .insert({ user_id: userId, post_id: postId, content })
    .select('id, post_id, user_id, content, created_at')
    .single()
}

export async function deleteComment(supabase: Client, id: string) {
  return supabase.from('post_comments').delete().eq('id', id)
}

// ── Events ─────────────────────────────────────────────────────────
export type EventPage = { events: CommunityEvent[]; v2: boolean }

export async function fetchEvents(supabase: Client, userId?: string | null): Promise<EventPage> {
  const build = (cols: string) => supabase.from('events').select(cols)
    .eq('status', 'active')
    .eq('hidden', false)
    // Upcoming (or still running) only — past events shouldn't read as things to attend
    .gte('starts_at', new Date(Date.now() - 6 * 3_600_000).toISOString())
    .order('starts_at', { ascending: true })
    .limit(60)

  let v2 = true
  let { data, error } = await build(EVENT_V2)
  if (error?.code === MISSING_COLUMN) {
    v2 = false
    ;({ data, error } = await build(EVENT_V1))
  }
  if (error) return { events: [], v2: false }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = ((data ?? []) as any[]).filter(e => {
    // Keep events that haven't ended (missing end time = 2h long)
    const end = e.ends_at ? new Date(e.ends_at).getTime() : new Date(e.starts_at).getTime() + 2 * 3_600_000
    return end > Date.now()
  })

  let going = new Set<string>()
  if (v2 && userId && rows.length > 0) {
    const { data: rs } = await supabase.from('event_rsvps').select('event_id')
      .eq('user_id', userId).in('event_id', rows.map(r => r.id))
    going = new Set((rs ?? []).map((r: { event_id: string }) => r.event_id))
  }

  return {
    v2,
    events: rows.map(e => ({
      id: e.id, user_id: e.user_id ?? null, title: e.title, description: e.description ?? null,
      event_type: e.event_type, location: e.location ?? null, city: e.city ?? null,
      lat: e.lat ?? null, lon: e.lon ?? null, starts_at: e.starts_at, ends_at: e.ends_at ?? null,
      going_count: e.going_count ?? 0,
      rescue: Array.isArray(e.rescue) ? (e.rescue[0] ?? null) : (e.rescue ?? null),
      going: going.has(e.id),
    })),
  }
}

export async function setRsvp(supabase: Client, userId: string, eventId: string, going: boolean) {
  return going
    ? supabase.from('event_rsvps').insert({ user_id: userId, event_id: eventId })
    : supabase.from('event_rsvps').delete().eq('user_id', userId).eq('event_id', eventId)
}

export async function isGoing(supabase: Client, userId: string, eventId: string) {
  const { data, error } = await supabase.from('event_rsvps').select('event_id')
    .eq('user_id', userId).eq('event_id', eventId).maybeSingle()
  if (error) return { going: false, available: error.code !== MISSING_TABLE && error.code !== 'PGRST205' }
  return { going: !!data, available: true }
}

// ── Lost pets near a point (real SOS reports) ─────────────────────
export async function fetchNearbyLostPets(supabase: Client, origin: Origin, miles = 25): Promise<NearbyLostPet[]> {
  const b = bbox(origin, miles)
  const { data, error } = await supabase.from('lost_pets')
    .select('id, name, species, photo_url, last_seen_location, last_seen_at, lat, lon')
    .eq('status', 'missing')
    .gte('lat', b.minLat).lte('lat', b.maxLat).gte('lon', b.minLon).lte('lon', b.maxLon)
    // Older alerts are usually resolved but not marked found
    .gte('last_seen_at', new Date(Date.now() - 60 * 86_400_000).toISOString())
    .order('last_seen_at', { ascending: false })
    .limit(20)
  if (error) return []
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((data ?? []) as any[])
    .map(p => ({ ...p, distance: distanceMiles(origin.lat, origin.lon, p.lat, p.lon) }))
    .filter(p => p.distance <= miles)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 6)
}
