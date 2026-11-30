// One place for the site's public address and contact details, so moving to
// a custom domain is a single environment-variable change in Vercel
// (NEXT_PUBLIC_APP_URL), followed by a redeploy.

const DEFAULT_URL = 'https://pawfect-match-khaki.vercel.app'

/** Absolute site origin without a trailing slash, e.g. https://pawfectmatch.com */
export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || DEFAULT_URL).replace(/\/+$/, '')

/** Bare host for display, e.g. pawfectmatch.com */
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, '')

/**
 * Public support address (NEXT_PUBLIC_SUPPORT_EMAIL). Optional: until one is
 * set, every "contact us" link goes to the /contact form, which emails the
 * owner without publishing any address.
 */
export const SUPPORT_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? '')
  ? process.env.NEXT_PUBLIC_SUPPORT_EMAIL!
  : null
