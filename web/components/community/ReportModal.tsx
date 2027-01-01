'use client'

import { useState } from 'react'
import { Loader2, X, Check } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export type ReportTarget = { type: 'post' | 'event' | 'comment'; id: string }

const REPORT_REASONS = [
  { value: 'spam',          label: 'Spam or repetitive content' },
  { value: 'scam',          label: 'Scam or fraud' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'false_info',    label: 'False information' },
  { value: 'animal_safety', label: 'Animal safety concern' },
  { value: 'other',         label: 'Other' },
]

export default function ReportModal({ target, onClose }: { target: ReportTarget; onClose: () => void }) {
  const [supabase] = useState(createClient)
  const [reason, setReason]         = useState('')
  const [notes, setNotes]           = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone]             = useState(false)
  const [error, setError]           = useState<string | null>(null)

  const submit = async () => {
    if (!reason) return
    setSubmitting(true); setError(null)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { onClose(); return }
    const { error } = await supabase.from('reports').upsert({
      reporter_id:  user.id,
      content_type: target.type,
      content_id:   target.id,
      reason,
      notes: notes.trim() || null,
    }, { onConflict: 'reporter_id,content_type,content_id', ignoreDuplicates: true })
    setSubmitting(false)
    if (error) { setError('Could not send the report. Please try again.'); return }
    setDone(true)
    setTimeout(onClose, 1500)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center px-4 pb-6"
      style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Report ${target.type}`}
    >
      <div className="w-full max-w-[390px] bg-white rounded-2xl shadow-xl overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="font-bold text-gray-900">Report {target.type}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {done ? (
          <div className="px-5 py-8 text-center">
            <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-3">
              <Check size={22} className="text-green-600" />
            </div>
            <p className="font-semibold text-gray-900">Report submitted</p>
            <p className="text-sm text-gray-500 mt-1">Thanks. We review every report.</p>
          </div>
        ) : (
          <div className="px-5 py-4">
            <p className="text-sm text-gray-600 mb-3">Why are you reporting this?</p>
            <div className="space-y-2 mb-4">
              {REPORT_REASONS.map(r => (
                <button
                  key={r.value}
                  onClick={() => setReason(r.value)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all text-sm ${
                    reason === r.value ? 'font-medium text-red-600' : 'border-gray-100 text-gray-700 bg-gray-50 hover:border-gray-200'
                  }`}
                  style={reason === r.value ? { backgroundColor: '#fef2f2', borderColor: '#fca5a5' } : {}}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Anything else we should know? (optional)"
              rows={2}
              maxLength={500}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none resize-none mb-3 placeholder:text-gray-400"
            />
            {error && <p className="text-xs text-red-600 mb-2">{error}</p>}
            <button
              onClick={submit}
              disabled={!reason || submitting}
              className="w-full py-3 rounded-xl text-white font-semibold disabled:opacity-40 flex items-center justify-center gap-2"
              style={{ backgroundColor: '#e05a4e' }}
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : 'Submit report'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
