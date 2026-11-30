// Affiliate / referral links — all off until the owner joins a program and
// sets the matching environment variable in Vercel (then redeploys).
//
// NEXT_PUBLIC_CHEWY_AFFILIATE_URL — the deep-link prefix from Chewy's
//   affiliate dashboard. Either include {url} where the product link goes
//   (https://chewy.sjv.io/c/111/222/333?u={url}) or give the bare tracking
//   link (https://chewy.sjv.io/c/111/222/333) and ?u= is added.
// NEXT_PUBLIC_INSURANCE_REFERRAL_URL / NEXT_PUBLIC_INSURANCE_PARTNER — your
//   referral link from a pet-insurance partner program and the partner's name.

const CHEWY_PREFIX = process.env.NEXT_PUBLIC_CHEWY_AFFILIATE_URL ?? ''

const isHttps = (u: string) => {
  try { return new URL(u).protocol === 'https:' } catch { return false }
}

const isChewy = (u: string) => {
  try { return /(^|\.)chewy\.com$/i.test(new URL(u).hostname) } catch { return false }
}

/** Wraps a chewy.com link in the affiliate deep link; anything else is returned unchanged. */
export function affiliateUrl(url: string, prefix: string = CHEWY_PREFIX): string {
  const p = prefix.trim()
  if (!p || !isHttps(p.replace('{url}', '')) || !isChewy(url)) return url
  const encoded = encodeURIComponent(url)
  if (p.includes('{url}')) return p.replace('{url}', encoded)
  return `${p}${p.includes('?') ? '&' : '?'}u=${encoded}`
}

/** True when Shop links earn a commission (drives the disclosure + rel="sponsored"). */
export const shopLinksAreAffiliate = (prefix: string = CHEWY_PREFIX) =>
  !!prefix.trim() && isHttps(prefix.trim().replace('{url}', ''))

export type InsuranceReferral = { url: string; partner: string }

export function insuranceReferral(
  url: string = process.env.NEXT_PUBLIC_INSURANCE_REFERRAL_URL ?? '',
  partner: string = process.env.NEXT_PUBLIC_INSURANCE_PARTNER ?? '',
): InsuranceReferral | null {
  const u = url.trim()
  if (!isHttps(u)) return null
  return { url: u, partner: partner.trim() || 'our insurance partner' }
}
