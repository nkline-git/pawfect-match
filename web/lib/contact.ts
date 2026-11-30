// Topics for the /contact form — shared by the page, the API route, and the
// admin inbox so the labels never drift apart.
export const CONTACT_TOPICS = [
  { value: 'general', label: 'General question' },
  { value: 'account', label: 'My account or my data (privacy request)' },
  { value: 'listing', label: 'Report a problem with a pet listing' },
  { value: 'rescue',  label: 'I run a rescue or shelter' },
  { value: 'other',   label: 'Something else' },
] as const

export type ContactTopic = (typeof CONTACT_TOPICS)[number]['value']

export const topicLabel = (t: string) => CONTACT_TOPICS.find(x => x.value === t)?.label ?? 'Something else'

export const isContactTopic = (t: unknown): t is ContactTopic =>
  CONTACT_TOPICS.some(x => x.value === t)

/** Link to the contact form pre-filled to report a listing */
export function reportListingHref(pet: { id: string; name: string }) {
  const q = new URLSearchParams({ topic: 'listing', pet: pet.name, ref: pet.id })
  return `/contact?${q.toString()}`
}
