'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { fetchPost, setLike, deletePost, type FeedPost, type Author } from '@/lib/communityData'
import PostCard from '@/components/community/PostCard'
import ReportModal, { type ReportTarget } from '@/components/community/ReportModal'
import BottomNav from '@/components/ui/BottomNav'

export default function PostPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [supabase] = useState(createClient)
  const [post, setPost]       = useState<FeedPost | null>(null)
  const [v2, setV2]           = useState(false)
  const [loading, setLoading] = useState(true)
  const [userId, setUserId]   = useState<string | null>(null)
  const [profile, setProfile] = useState<Author | null>(null)
  const [report, setReport]   = useState<ReportTarget | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data } = await supabase.auth.getUser()
      const uid = data.user?.id ?? null
      if (uid) {
        const { data: p } = await supabase.from('profiles').select('first_name, avatar').eq('id', uid).maybeSingle()
        if (!cancelled && p) setProfile(p)
      }
      const res = await fetchPost(supabase, id, uid)
      if (cancelled) return
      setUserId(uid); setPost(res.post); setV2(res.v2); setLoading(false)
    })()
    return () => { cancelled = true }
  }, [supabase, id])

  const like = async (p: FeedPost) => {
    if (!userId) return
    const next = !p.liked
    setPost({ ...p, liked: next, likes: Math.max(0, p.likes + (next ? 1 : -1)) })
    const { error } = await setLike(supabase, userId, p.id, next)
    if (error) setPost(p)
  }

  const remove = async (p: FeedPost) => {
    if (!confirm('Delete this post? This cannot be undone.')) return
    const { error } = await deletePost(supabase, p.id)
    if (!error) router.push('/community')
  }

  return (
    <div className="app-shell-height flex items-start justify-center px-3 py-2 overflow-hidden">
      <div className="w-full max-w-[390px] h-full flex flex-col overflow-hidden">
        <header className="flex items-center gap-2 px-3 py-3 bg-white rounded-2xl shadow-sm mb-3 flex-shrink-0">
          <Link href="/community" className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100" aria-label="Back to community">
            <ArrowLeft size={18} className="text-gray-700" />
          </Link>
          <span className="text-base font-bold text-gray-900">Post</span>
        </header>

        <div className="flex-1 overflow-y-auto pb-2">
          {loading ? (
            <div className="flex justify-center py-16"><Loader2 size={24} className="animate-spin text-white/70" /></div>
          ) : !post ? (
            <div className="bg-white rounded-2xl shadow-sm px-5 py-8 text-center">
              <span className="text-4xl" aria-hidden="true">🐾</span>
              <p className="text-sm font-bold text-gray-900 mt-2">This post isn&apos;t available</p>
              <p className="text-xs text-gray-500 mt-1">It may have been deleted by its author.</p>
              <Link href="/community" className="inline-block mt-3 text-xs font-semibold" style={{ color: '#e05a4e' }}>Go to the community</Link>
            </div>
          ) : (
            <PostCard
              post={post}
              userId={userId}
              userProfile={profile}
              commentsEnabled={v2}
              defaultOpen
              onLike={like}
              onDelete={remove}
              onReport={setReport}
              onCommentCount={(_, d) => setPost(p => p ? { ...p, comment_count: Math.max(0, p.comment_count + d) } : p)}
            />
          )}
        </div>
        <BottomNav />
      </div>
      {report && <ReportModal target={report} onClose={() => setReport(null)} />}
    </div>
  )
}
