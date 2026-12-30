// Minimal email sender via Resend (https://resend.com — free tier).
// Set RESEND_API_KEY in the environment; without it, sending is a no-op
// (callers should still persist state so nothing is lost).
// APPROVAL_EMAIL overrides the admin notification recipient.

export const APPROVAL_RECIPIENT =
  process.env.APPROVAL_EMAIL ?? 'nick.kline0@gmail.com'

// pawfectmatch.app is verified in Resend (DKIM + SPF on the send. subdomain);
// EMAIL_FROM overrides it, e.g. for a staging domain.
export const EMAIL_FROM = process.env.EMAIL_FROM ?? 'Pawfect Match <noreply@pawfectmatch.app>'
const FALLBACK_FROM = 'Pawfect Match <onboarding@resend.dev>'

export async function sendEmail({
  to, subject, html, replyTo,
}: {
  to: string
  subject: string
  html: string
  /** Lets the owner answer a form submission by just hitting Reply */
  replyTo?: string
}): Promise<{ sent: boolean; reason?: string }> {
  const key = process.env.RESEND_API_KEY
  if (!key) return { sent: false, reason: 'RESEND_API_KEY not configured' }

  const send = (from: string) => fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
  })

  try {
    let res = await send(EMAIL_FROM)
    // 403/422 here means Resend won't send from our domain with this key
    // (domain unverified, or the key is limited to another domain). Fall
    // back to Resend's shared sender, which still reaches the account
    // owner, i.e. the admin inbox every notification goes to.
    if ((res.status === 403 || res.status === 422) && EMAIL_FROM !== FALLBACK_FROM) {
      console.error('Resend refused', EMAIL_FROM, res.status, await res.text())
      res = await send(FALLBACK_FROM)
    }
    if (!res.ok) {
      const body = await res.text()
      console.error('Resend send failed:', res.status, body)
      return { sent: false, reason: `Resend HTTP ${res.status}` }
    }
    return { sent: true }
  } catch (err) {
    console.error('Resend send error:', err)
    return { sent: false, reason: String(err) }
  }
}
