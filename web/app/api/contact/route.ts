import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { sendEmail, APPROVAL_RECIPIENT } from '@/lib/email'
import { limitFormPost, countLinks } from '@/lib/rateLimit'
import { isContactTopic, topicLabel } from '@/lib/contact'

// POST /api/contact — the site's contact form (support, privacy requests,
// listing problems). Stores the message (contact_messages, migration 017;
// listed in /admin → Reports) and emails the owner with Reply-To set to the
// sender. Either one succeeding counts, so the form works before 017 too.

const LIMITS = { name: 200, email: 320, message: 4000, pet_name: 200, pet_ref: 200, page_url: 500 }

const MAX_LINKS = 3

export async function POST(request: Request) {
  const limited = limitFormPost(request, 'contact')
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many messages from your connection. Please wait a few minutes and try again.' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfterSec) } },
    )
  }

  let body: Record<string, unknown>
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid request' }, { status: 400 }) }

  // Honeypot: real people never see or fill this field
  if (typeof body.website === 'string' && body.website.trim()) {
    return NextResponse.json({ ok: true })
  }

  const str = (k: keyof typeof LIMITS) => (typeof body[k] === 'string' ? (body[k] as string).trim() : '')
  const fields = {
    name:     str('name'),
    email:    str('email'),
    topic:    isContactTopic(body.topic) ? body.topic : 'other',
    message:  str('message'),
    pet_name: str('pet_name') || null,
    pet_ref:  str('pet_ref') || null,
  }

  if (!fields.name) return NextResponse.json({ error: 'Please add your name.' }, { status: 400 })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
    return NextResponse.json({ error: 'Please enter a valid email address so we can reply.' }, { status: 400 })
  }
  if (fields.message.length < 5) return NextResponse.json({ error: 'Please add a short message.' }, { status: 400 })
  for (const [k, max] of Object.entries(LIMITS)) {
    const v = fields[k as keyof typeof fields]
    if (typeof v === 'string' && v.length > max) {
      return NextResponse.json({ error: 'Your message is too long.' }, { status: 400 })
    }
  }

  if (countLinks(fields.message ?? '') > MAX_LINKS) {
    return NextResponse.json({ error: `Please include no more than ${MAX_LINKS} links.` }, { status: 400 })
  }

  const supabase = await createClient()
  const { error: insertError } = await supabase.from('contact_messages').insert(fields)
  if (insertError) console.error('contact message insert failed:', insertError.message)

  const esc = (s: string | null) => (s ?? '—').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const email = await sendEmail({
    to: APPROVAL_RECIPIENT,
    subject: `✉️ ${topicLabel(fields.topic)}: ${fields.name}`,
    replyTo: fields.email,
    html: `
      <h2>New message from the contact form</h2>
      <table cellpadding="4">
        <tr><td><b>From</b></td><td>${esc(fields.name)} &lt;${esc(fields.email)}&gt;</td></tr>
        <tr><td><b>Topic</b></td><td>${esc(topicLabel(fields.topic))}</td></tr>
        ${fields.pet_name ? `<tr><td><b>Pet</b></td><td>${esc(fields.pet_name)} (${esc(fields.pet_ref)})</td></tr>` : ''}
      </table>
      <p style="white-space:pre-line">${esc(fields.message)}</p>
      <p>Hit Reply to answer ${esc(fields.email)}. Messages are also listed in /admin → Reports.</p>
    `,
  }).catch(() => ({ sent: false }))

  if (insertError && !email.sent) {
    return NextResponse.json(
      { error: "We couldn't send your message right now. Please try again in a few minutes." },
      { status: 503 },
    )
  }
  return NextResponse.json({ ok: true })
}
