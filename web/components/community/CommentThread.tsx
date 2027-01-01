'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Loader2, Send, Trash2, Flag } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { timeAgo, friendlyWriteError } from '@/lib/community'
import { fetchComments, addComment, deleteComment, type PostComment, type Author } from '@/lib/communityData'
import type { ReportTarget } from './ReportModal'

export default function CommentThread({
  postId, userId, userProfile, onCountChange, onReport,
}: {
  postId: string
  userId: string | null
  userProfile: Author | null
  onCountChange: (delta: number) => void
  onReport: (t: ReportTarget) => void
}) {
  const [supabase] = useState(createClient)
  const [comments, setComments]   = useState<PostComment[]>([])
  const [loading, setLoading]     = useState(true)
  const [available, setAvailable] = useState(true)
  const [text, setText]           = useState('')
  const [sending, setSending]     = useState(false)
  const [error, setError]         = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const res = await fetchComments(supabase, postId)
      if (cancelled) return
      setComments(res.comments)
      setAvailable(res.available)
      setLoading(false)
    })()
    return () => { cancelled = true }
  }, [supabase, postId])

  const send = async () => {
    const content = text.trim()
    if (!content || !userId) return
    setSending(true); setError(null)
    const { data, error } = await addComment(supabase, userId, postId, content)
    setSending(false)
    if (error || !data) { setError(friendlyWriteError(error?.message, 'Could not add your comment. Please try again.')); return }
    setComments(prev => [...prev, { ...(data as Omit<PostComment, 'author'>), author: userProfile }])
    setText('')
    onCountChange(1)
  }

  const remove = async (c: PostComment) => {
    if (!confirm('Delete your comment?')) return
    const { error } = await deleteComment(supabase, c.id)
    if (error) return
    setComments(prev => prev.filter(x => x.id !== c.id))
    onCountChange(-1)
  }

  if (!available) return null

  return (
    <div className="mt-3 pt-3 border-t border-gray-100">
      {loading ? (
        <div className="flex items-center gap-2 text-xs text-gray-400 py-1">
          <Loader2 size={12} className="animate-spin" /> Loading comments…
        </div>
      ) : (
        <ul className="space-y-2.5">
          {comments.map(c => (
            <li key={c.id} className="flex items-start gap-2">
              <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs flex-shrink-0" aria-hidden="true">
                {c.author?.avatar ?? '🙂'}
              </span>
              <div className="flex-1 min-w-0 bg-gray-50 rounded-xl px-2.5 py-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-gray-800 truncate">{c.author?.first_name ?? 'Pawfect member'}</span>
                  <span className="text-[10px] text-gray-400 flex-shrink-0">{timeAgo(c.created_at)}</span>
                </div>
                <p className="text-[13px] text-gray-700 leading-snug whitespace-pre-wrap break-words">{c.content}</p>
              </div>
              {userId && (
                c.user_id === userId ? (
                  <button onClick={() => remove(c)} className="text-gray-300 hover:text-gray-500 p-1" aria-label="Delete comment">
                    <Trash2 size={12} />
                  </button>
                ) : (
                  <button onClick={() => onReport({ type: 'comment', id: c.id })} className="text-gray-300 hover:text-gray-500 p-1" aria-label="Report comment">
                    <Flag size={11} />
                  </button>
                )
              )}
            </li>
          ))}
          {comments.length === 0 && (
            <li className="text-xs text-gray-400">No comments yet{userId ? '. Start the conversation.' : '.'}</li>
          )}
        </ul>
      )}

      {userId ? (
        <div className="mt-2.5">
          <div className="flex items-end gap-2">
            <textarea
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
              placeholder="Write a comment…"
              rows={1}
              maxLength={500}
              aria-label="Write a comment"
              className="flex-1 text-[13px] border border-gray-200 rounded-xl px-3 py-2 outline-none resize-none placeholder:text-gray-400 focus:border-[#e05a4e]"
            />
            <button
              onClick={send}
              disabled={sending || !text.trim()}
              className="w-8 h-8 rounded-full flex items-center justify-center text-white disabled:opacity-40 flex-shrink-0"
              style={{ backgroundColor: '#e05a4e' }}
              aria-label="Send comment"
            >
              {sending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
            </button>
          </div>
          {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
        </div>
      ) : (
        <Link href="/login?next=/community" className="block text-xs font-medium mt-2.5" style={{ color: '#e05a4e' }}>
          Sign in to comment
        </Link>
      )}
    </div>
  )
}
