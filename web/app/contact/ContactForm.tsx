'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { CONTACT_TOPICS, type ContactTopic } from '@/lib/contact'
import { SUPPORT_EMAIL } from '@/lib/site'

type Form = { name: string; email: string; topic: ContactTopic; message: string; website: string }

export default function ContactForm({ initialTopic, petName, petRef }: {
  initialTopic: ContactTopic
  petName: string
  petRef: string
}) {
  const [form, setForm] = useState<Form>({ name: '', email: '', topic: initialTopic, message: '', website: '' })
  const [sending, setSending] = useState(false)
  const [sent, setSent]       = useState(false)
  const [error, setError]     = useState<string | null>(null)
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  const aboutPet = form.topic === 'listing' && !!petName

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSending(true)
    setError(null)
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, ...(aboutPet ? { pet_name: petName, pet_ref: petRef } : {}) }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setError(json.error ?? 'Something went wrong. Please try again.'); return }
      setSent(true)
    } catch {
      setError('Network error. Please check your connection and try again.')
    } finally {
      setSending(false)
    }
  }

  const input = 'w-full border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#e05a4e] placeholder:text-gray-400'

  return (
    <div className="min-h-screen flex items-start justify-center py-4 px-4">
      <div className="w-full max-w-[560px] space-y-3">
        <div className="flex items-center gap-3">
          <Link href="/" aria-label="Back to Pawfect Match"
            className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition-colors">
            <ArrowLeft size={18} />
          </Link>
          <span className="text-white font-semibold">Contact us</span>
        </div>

        <section className="bg-white rounded-2xl shadow-sm px-5 py-5" aria-labelledby="contact-heading">
          {sent ? (
            <div className="text-center py-4" role="status">
              <p className="text-3xl mb-2" aria-hidden="true">📬</p>
              <h1 id="contact-heading" className="text-lg font-bold text-gray-900">Message sent</h1>
              <p className="text-sm text-gray-600 mt-1">Thanks — we’ll reply to {form.email}.</p>
              <Link href="/" className="inline-block mt-4 text-sm font-semibold" style={{ color: '#e05a4e' }}>
                Back to Pawfect Match →
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3" noValidate>
              <div>
                <h1 id="contact-heading" className="text-xl font-bold text-gray-900">Get in touch</h1>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  Questions, privacy or account-deletion requests, or something wrong with a listing — a real
                  person reads every message. Want to adopt a pet? Contact its rescue from the pet’s page.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs font-medium text-gray-700 mb-1">Your name *</span>
                  <input required value={form.name} onChange={set('name')} className={input} autoComplete="name" />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-gray-700 mb-1">Email *</span>
                  <input required type="email" value={form.email} onChange={set('email')} className={input} autoComplete="email" />
                </label>
              </div>

              <label className="block">
                <span className="block text-xs font-medium text-gray-700 mb-1">What’s it about?</span>
                <select value={form.topic} onChange={set('topic')} className={`${input} bg-white`}>
                  {CONTACT_TOPICS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </label>

              {aboutPet && (
                <p className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-xl px-3 py-2">
                  About the listing for <strong>{petName}</strong>
                </p>
              )}
              {form.topic === 'rescue' && (
                <p className="text-xs bg-gray-50 border border-gray-200 text-gray-700 rounded-xl px-3 py-2">
                  Rescues can list pets for free — <Link href="/rescue/verify" className="underline font-semibold">start your page here</Link>.
                </p>
              )}

              <label className="block">
                <span className="block text-xs font-medium text-gray-700 mb-1">Message *</span>
                <textarea required value={form.message} onChange={set('message')} rows={5} maxLength={4000}
                  placeholder={aboutPet ? 'What’s wrong with this listing? (already adopted, wrong photo, suspicious…)' : 'How can we help?'}
                  className={`${input} resize-none`} />
              </label>

              {/* Honeypot — hidden from people, catches form-filling bots */}
              <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
                <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} /></label>
              </div>

              {error && (
                <p role="alert" className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-3 py-2">{error}</p>
              )}

              <button type="submit" disabled={sending}
                className="w-full py-3 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
                style={{ backgroundColor: '#e05a4e' }}>
                {sending && <Loader2 size={15} className="animate-spin" />}
                {sending ? 'Sending…' : 'Send message'}
              </button>
              <p className="text-[11px] text-gray-500 text-center">
                We only use these details to reply to you.
                {SUPPORT_EMAIL && <> You can also email <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">{SUPPORT_EMAIL}</a>.</>}
              </p>
            </form>
          )}
        </section>
      </div>
    </div>
  )
}
