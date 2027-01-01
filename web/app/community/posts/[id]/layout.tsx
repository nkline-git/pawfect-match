import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { topicMeta } from '@/lib/community'

type Props = { params: Promise<{ id: string }> }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  if (!UUID.test(id)) return { title: 'Community post' }
  const supabase = await createClient()
  const { data: post } = await supabase
    .from('community_posts')
    .select('content, topic')
    .eq('id', id)
    .eq('hidden', false)
    .maybeSingle()

  if (!post) return { title: 'Community post', robots: { index: false } }

  const text = post.content.replace(/\s+/g, ' ').trim()
  const excerpt = text.length > 150 ? `${text.slice(0, 147)}…` : text
  const topic = topicMeta(post.topic).label
  return {
    title: `${topic}: ${excerpt.slice(0, 60)}${excerpt.length > 60 ? '…' : ''}`,
    description: excerpt,
    openGraph: { title: `${topic} on Pawfect Match`, description: excerpt, type: 'article' },
  }
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
