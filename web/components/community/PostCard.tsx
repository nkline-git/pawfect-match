'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Heart, MessageCircle, Share2, Flag, Trash2, MapPin, Check } from 'lucide-react'
import { topicMeta, timeAgo } from '@/lib/community'
import type { FeedPost, Author } from '@/lib/communityData'
import CommentThread from './CommentThread'
import type { ReportTarget } from './ReportModal'

export default function PostCard({
  post, userId, userProfile, commentsEnabled, defaultOpen = false,
  onLike, onDelete, onReport, onCommentCount,
}: {
  post: FeedPost
  userId: string | null
  userProfile: Author | null
  commentsEnabled: boolean
  defaultOpen?: boolean
  onLike: (p: FeedPost) => void
  onDelete: (p: FeedPost) => void
  onReport: (t: ReportTarget) => void
  onCommentCount: (postId: string, delta: number) => void
}) {
  const [open, setOpen]     = useState(defaultOpen)
  const [copied, setCopied] = useState(false)
  const topic = topicMeta(post.topic)
  const mine = userId === post.user_id

  const share = async () => {
    const url = `${window.location.origin}/community/posts/${post.id}`
    const text = post.content.length > 100 ? `${post.content.slice(0, 97)}…` : post.content
    try {
      if (navigator.share) { await navigator.share({ title: 'Pawfect Match community', text, url }); return }
    } catch { return /* user closed the share sheet */ }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch { /* clipboard blocked */ }
  }

  return (
    <article className="bg-white rounded-2xl shadow-sm overflow-hidden">
      <div className="p-3.5 pb-2">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center text-lg flex-shrink-0" aria-hidden="true">
            {post.author?.avatar ?? '🙂'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm font-semibold text-gray-900 truncate">{post.author?.first_name ?? 'Pawfect member'}</span>
              <span
                className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: `${topic.color}1a`, color: topic.color }}
              >
                {topic.icon} {topic.label}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-gray-400 mt-0.5">
              <Link href={`/community/posts/${post.id}`} className="hover:underline">{timeAgo(post.created_at)}</Link>
              {post.city && (
                <>
                  <span aria-hidden="true">·</span>
                  <MapPin size={10} className="flex-shrink-0" />
                  <span className="truncate">{post.city}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <p className="text-[14px] text-gray-800 leading-relaxed whitespace-pre-wrap break-words mt-2">{post.content}</p>
      </div>

      {post.image_url && (
        <div className="relative w-full bg-gray-100" style={{ aspectRatio: '4 / 3' }}>
          <Image src={post.image_url} alt={`Photo shared by ${post.author?.first_name ?? 'a member'}`} fill sizes="390px" className="object-cover" />
        </div>
      )}

      <div className="px-2.5 py-1.5 flex items-center gap-1">
        <button
          onClick={() => onLike(post)}
          disabled={!userId}
          title={userId ? undefined : 'Sign in to like posts'}
          aria-pressed={post.liked}
          aria-label={post.liked ? 'Unlike' : 'Like'}
          className={`flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-full transition-colors ${
            post.liked ? 'text-rose-500 bg-rose-50' : 'text-gray-500 hover:text-rose-500 hover:bg-rose-50'
          }`}
        >
          <Heart size={15} fill={post.liked ? 'currentColor' : 'none'} />
          {post.likes > 0 && post.likes}
        </button>

        {commentsEnabled && (
          <button
            onClick={() => setOpen(v => !v)}
            aria-expanded={open}
            className={`flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-full transition-colors ${
              open ? 'text-gray-800 bg-gray-100' : 'text-gray-500 hover:bg-gray-100'
            }`}
          >
            <MessageCircle size={15} />
            {post.comment_count > 0 ? post.comment_count : 'Comment'}
          </button>
        )}

        <button
          onClick={share}
          className="flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-full text-gray-500 hover:bg-gray-100 transition-colors"
          aria-label="Share post"
        >
          {copied ? <><Check size={14} className="text-green-600" /> Copied</> : <Share2 size={14} />}
        </button>

        <div className="flex-1" />

        {userId && (mine ? (
          <button onClick={() => onDelete(post)} className="p-1.5 rounded-full text-gray-300 hover:text-gray-500 hover:bg-gray-50" aria-label="Delete post">
            <Trash2 size={14} />
          </button>
        ) : (
          <button onClick={() => onReport({ type: 'post', id: post.id })} className="p-1.5 rounded-full text-gray-300 hover:text-gray-500 hover:bg-gray-50" aria-label="Report post">
            <Flag size={13} />
          </button>
        ))}
      </div>

      {commentsEnabled && open && (
        <div className="px-3.5 pb-3">
          <CommentThread
            postId={post.id}
            userId={userId}
            userProfile={userProfile}
            onReport={onReport}
            onCountChange={d => onCommentCount(post.id, d)}
          />
        </div>
      )}
    </article>
  )
}
