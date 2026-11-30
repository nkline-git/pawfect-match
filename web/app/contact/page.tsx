import ContactForm from './ContactForm'
import { isContactTopic } from '@/lib/contact'

// /contact — server wrapper reads ?topic=&pet=&ref= (e.g. from "Report a
// problem with this listing") and hands them to the client form.
export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const sp = await searchParams
  const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v.slice(0, 200) : '')
  const topic = isContactTopic(sp.topic) ? sp.topic : 'general'
  return <ContactForm initialTopic={topic} petName={one(sp.pet)} petRef={one(sp.ref)} />
}
