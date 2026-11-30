import Link from 'next/link'
import { SUPPORT_EMAIL } from '@/lib/site'

/** "our contact form" (+ "or email x@y" once NEXT_PUBLIC_SUPPORT_EMAIL is set) */
export default function ContactLink({ topic }: { topic?: string }) {
  return (
    <>
      <Link href={topic ? `/contact?topic=${topic}` : '/contact'} className="text-[#e05a4e] underline">
        our contact form
      </Link>
      {SUPPORT_EMAIL && (
        <>
          {' '}or by email at{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[#e05a4e] underline">{SUPPORT_EMAIL}</a>
        </>
      )}
    </>
  )
}
