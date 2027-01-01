'use client'

import { useCallback, useEffect, useState, type ReactNode, type Ref } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { fetchPosts, setLike, deletePost, type FeedPost, type Author } from '@/lib/communityData'
import PostCard from './PostCard'
import Composer, { type ComposerHandle } from './Composer'
import type { ReportTarget } from './ReportModal'

export default function PostFeed({
  topic = 'all', near = null, photosOnly = false,
  userId, userProfile, authReady, location,
  composer, composerRef, emptyState, signInPrompt, onReport,
}: {
  topic?: string
  near?: { lat: number; lon: number } | null
  photosOnly?: boolean
  userId: string | null
  userProfile: Author | null
  authReady: boolean
  location: { label: string; origin: { lat: number; lon: number } | null }
  composer?: { fixedTopic?: string; placeholder?: string } | null
  composerRef?: Ref<ComposerHandle>
  emptyState: ReactNode
  signInPrompt: string
  onReport: (t: ReportTarget) => void
}) {
  const [supabase] = useState(createClient)
  const [posts, setPosts]       = useState<FeedPost[]>([])
  const [loading, setLoading]   = useState(true)
  const [loadingMore, setMore]  = useState(false)
  const [hasMore, setHasMore]   = useState(false)
  const [v2, setV2]             = useState(false)
  const [failed, setFailed]     = useState(false)

  const nearKey = near ? `${near.lat.toFixed(3)},${near.lon.toFixed(3)}` : ''

  const load = useCallback(async (before?: string) => {
    const page = await fetchPosts(supabase, {
      topic, near, photosOnly, before, userId, limit: 15,
    })
    return page
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, topic, nearKey, photosOnly, userId])

  useEffect(() => {
    if (!authReady) return
    let cancelled = false
    ;(async () => {
      setLoading(true); setFailed(false)
      try {
        const page = await load()
        if (cancelled) return
        setPosts(page.posts); setHasMore(page.hasMore); setV2(page.v2)
      } catch {
        if (!cancelled) setFailed(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [load, authReady])

  const loadMore = async () => {
    const last = posts[posts.length - 1]
    if (!last) return
    setMore(true)
    try {
      const page = await load(last.created_at)
      setPosts(prev => [...prev, ...page.posts.filter(p => !prev.some(x => x.id === p.id))])
      setHasMore(page.hasMore)
    } catch { /* keep what we have */ }
    setMore(false)
  }

  const like = async (post: FeedPost) => {
    if (!userId) return
    const next = !post.liked
    setPosts(prev => prev.map(p => p.id === post.id ? { ...p, liked: next, likes: Math.max(0, p.likes + (next ? 1 : -1)) } : p))
    const { error } = await setLike(supabase, userId, post.id, next)
    if (error) setPosts(prev => prev.map(p => p.id === post.id ? { ...p, liked: post.liked, likes: post.likes } : p))
  }

  const remove = async (post: FeedPost) => {
    if (!confirm('Delete this post? This cannot be undone.')) return
    const { error } = await deletePost(supabase, post.id)
    if (!error) setPosts(prev => prev.filter(p => p.id !== post.id))
  }

  const bumpComments = (postId: string, delta: number) =>
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, comment_count: Math.max(0, p.comment_count + delta) } : p))

  return (
    <>
      {composer && authReady && (userId ? (
        <Composer
          ref={composerRef}
          userId={userId}
          userProfile={userProfile}
          v2={v2}
          location={location}
          fixedTopic={composer.fixedTopic}
          placeholder={composer.placeholder}
          onPosted={p => setPosts(prev => {
            // Only show it here if it belongs in this view
            if (topic !== 'all' && p.topic !== topic) return prev
            if (photosOnly && !p.image_url) return prev
            return [p, ...prev]
          })}
        />
      ) : (
        <Link
          href="/login?next=/community"
          className="flex items-center gap-3 bg-white rounded-2xl shadow-sm px-4 py-3 mb-3 hover:shadow-md transition-shadow"
        >
          <span className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center text-lg" aria-hidden="true">🙂</span>
          <span className="flex-1 text-sm text-gray-400">{signInPrompt}</span>
          <span className="text-xs font-semibold text-white px-3 py-1.5 rounded-full" style={{ backgroundColor: '#e05a4e' }}>Sign in</span>
        </Link>
      ))}

      <div className="flex flex-col gap-3">
        {loading ? (
          Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl p-3.5 shadow-sm animate-pulse">
              <div className="flex gap-2.5 mb-3">
                <div className="w-9 h-9 rounded-full bg-gray-200" />
                <div className="flex-1 space-y-1.5 pt-1">
                  <div className="h-3 bg-gray-200 rounded w-28" />
                  <div className="h-2.5 bg-gray-100 rounded w-16" />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="h-3 bg-gray-200 rounded w-full" />
                <div className="h-3 bg-gray-200 rounded w-4/5" />
              </div>
            </div>
          ))
        ) : failed ? (
          <div className="bg-white rounded-2xl shadow-sm px-4 py-6 text-center text-sm text-gray-500">
            Couldn&apos;t load posts. Check your connection and try again.
          </div>
        ) : posts.length === 0 ? (
          emptyState
        ) : (
          posts.map(p => (
            <PostCard
              key={p.id}
              post={p}
              userId={userId}
              userProfile={userProfile}
              commentsEnabled={v2}
              onLike={like}
              onDelete={remove}
              onReport={onReport}
              onCommentCount={bumpComments}
            />
          ))
        )}

        {hasMore && !loading && (
          <button
            onClick={loadMore}
            disabled={loadingMore}
            className="w-full py-2.5 rounded-2xl bg-white shadow-sm text-sm font-medium text-gray-600 hover:shadow-md flex items-center justify-center gap-2"
          >
            {loadingMore ? <Loader2 size={14} className="animate-spin" /> : 'Load more'}
          </button>
        )}
      </div>
    </>
  )
}
