'use client'

import { useCallback, useEffect, useState } from 'react'
import { Mail } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { topicLabel } from '@/lib/contact'

// /admin → Reports: messages from the /contact form (migration 017).
// Silently shows nothing before the table exists.

type Message = {
  id: string; name: string; email: string; topic: string; message: string
  pet_name: string | null; pet_ref: string | null
  status: 'new' | 'replied' | 'closed'; created_at: string
}

export default function ContactInbox() {
  const [supabase] = useState(createClient)
  const [messages, setMessages] = useState<Message[] | null>(null)
  const [showClosed, setShowClosed] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('contact_messages').select('*').order('created_at', { ascending: false }).limit(100)
    setMessages(error ? null : (data ?? []) as Message[])
  }, [supabase])

  useEffect(() => {
    let live = true
    supabase.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(100)
      .then(({ data, error }) => { if (live) setMessages(error ? null : (data ?? []) as Message[]) })
    return () => { live = false }
  }, [supabase])

  const setStatus = async (id: string, status: Message['status']) => {
    const { error } = await supabase.from('contact_messages').update({ status }).eq('id', id)
    if (!error) setMessages(prev => prev?.map(m => m.id === id ? { ...m, status } : m) ?? prev)
    else load()
  }

  if (messages === null) return null
  const visible = messages.filter(m => showClosed || m.status !== 'closed')
  const newCount = messages.filter(m => m.status === 'new').length

  return (
    <div className="bg-white rounded-2xl shadow-sm px-4 py-3 mb-3">
      <div className="flex items-center justify-between mb-1">
        <p className="text-sm font-bold text-gray-800 flex items-center gap-1.5">
          <Mail size={14} /> Messages
          {newCount > 0 && (
            <span className="text-[10px] font-bold text-white px-1.5 py-0.5 rounded-full" style={{ backgroundColor: '#e05a4e' }}>
              {newCount} new
            </span>
          )}
        </p>
        <label className="text-[11px] text-gray-500 flex items-center gap-1">
          <input type="checkbox" checked={showClosed} onChange={e => setShowClosed(e.target.checked)} /> Show closed
        </label>
      </div>
      {visible.length === 0 ? (
        <p className="text-xs text-gray-500">No messages. The contact form is at /contact.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {visible.map(m => (
            <li key={m.id} className="py-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{m.name}</p>
                  <p className="text-xs text-gray-600 truncate">
                    <a href={`mailto:${m.email}`} className="underline">{m.email}</a>
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {topicLabel(m.topic)} · {new Date(m.created_at).toLocaleDateString()}
                  </p>
                  {m.pet_name && (
                    <p className="text-[11px] text-amber-700">
                      Pet: {m.pet_ref && /^[0-9a-f-]{36}$/i.test(m.pet_ref)
                        ? <a href={`/pets/${m.pet_ref}`} className="underline">{m.pet_name}</a>
                        : <>{m.pet_name}{m.pet_ref ? ` (${m.pet_ref})` : ''}</>}
                    </p>
                  )}
                  <p className="text-xs text-gray-700 mt-1 whitespace-pre-line break-words">{m.message}</p>
                </div>
                <select
                  value={m.status}
                  onChange={e => setStatus(m.id, e.target.value as Message['status'])}
                  aria-label={`Status for message from ${m.name}`}
                  className="text-xs border border-gray-200 rounded-lg px-2 py-1 bg-white flex-shrink-0"
                >
                  <option value="new">New</option>
                  <option value="replied">Replied</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
