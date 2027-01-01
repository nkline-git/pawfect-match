import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Clock, MessageCircle } from 'lucide-react'
import { GUIDES, findGuide } from '@/lib/guides'
import { SITE_URL } from '@/lib/site'

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false

export function generateStaticParams() {
  return GUIDES.map(g => ({ slug: g.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const guide = findGuide(slug)
  if (!guide) return { title: 'Guide' }
  return {
    title: guide.title,
    description: guide.summary,
    alternates: { canonical: `${SITE_URL}/guides/${guide.slug}` },
    openGraph: { title: guide.title, description: guide.summary, type: 'article' },
  }
}

export default async function GuidePage({ params }: Props) {
  const { slug } = await params
  const guide = findGuide(slug)
  if (!guide) notFound()

  const others = GUIDES.filter(g => g.slug !== guide.slug).slice(0, 3)

  return (
    <div className="min-h-dvh py-6 px-4">
      <div className="max-w-2xl mx-auto">
        <Link
          href="/community?tab=guides"
          className="inline-flex items-center gap-1.5 text-sm text-white/80 hover:text-white mb-4"
        >
          <ArrowLeft size={14} /> Community guides
        </Link>

        <article className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <header className="px-6 pt-6 pb-5 md:px-8" style={{ background: 'linear-gradient(135deg,#fff1ee,#fde7e3)' }}>
            <span className="text-4xl" aria-hidden="true">{guide.icon}</span>
            <h1 className="text-2xl font-bold text-gray-900 mt-2 leading-tight">{guide.title}</h1>
            <p className="text-sm text-gray-600 mt-1.5 leading-relaxed">{guide.summary}</p>
            <div className="flex items-center gap-3 mt-3 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1"><Clock size={12} /> {guide.minutes} min read</span>
              <span className="px-2 py-0.5 rounded-full bg-white/80 font-medium">{guide.forWho}</span>
            </div>
          </header>

          <div className="px-6 py-6 md:px-8 space-y-6 text-[15px] text-gray-700 leading-relaxed">
            {guide.sections.map(s => (
              <section key={s.heading} className="space-y-2">
                <h2 className="text-base font-bold text-gray-900">{s.heading}</h2>
                {s.paragraphs?.map((p, i) => <p key={i}>{p}</p>)}
                {s.bullets && (
                  <ul className="space-y-1.5">
                    {s.bullets.map((b, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="mt-2 w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: '#e05a4e' }} />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}

            <p className="text-xs text-gray-400 border-t border-gray-100 pt-4">
              General information, not veterinary or behavioral advice. Your vet and your rescue know your pet best.
            </p>

            <Link
              href={`/community?compose=${guide.topic}`}
              className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-white font-semibold text-sm"
              style={{ backgroundColor: '#e05a4e' }}
            >
              <MessageCircle size={16} /> Ask the community a question
            </Link>
          </div>
        </article>

        <div className="mt-5">
          <p className="text-sm font-semibold text-white mb-2">More guides</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {others.map(g => (
              <Link key={g.slug} href={`/guides/${g.slug}`}
                className="bg-white rounded-2xl shadow-sm p-3 hover:shadow-md transition-shadow">
                <span className="text-2xl" aria-hidden="true">{g.icon}</span>
                <p className="text-sm font-semibold text-gray-900 leading-tight mt-1">{g.title}</p>
                <p className="text-[11px] text-gray-400 mt-1">{g.minutes} min read</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
