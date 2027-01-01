import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { GUIDES } from '@/lib/guides'

export default function GuideList({ limit }: { limit?: number }) {
  const guides = limit ? GUIDES.slice(0, limit) : GUIDES
  return (
    <div className="space-y-2">
      {guides.map(g => (
        <Link
          key={g.slug}
          href={`/guides/${g.slug}`}
          className="flex items-center gap-3 bg-white rounded-2xl shadow-sm px-3.5 py-3 hover:shadow-md transition-shadow"
        >
          <span className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl flex-shrink-0" style={{ backgroundColor: '#fff1ee' }} aria-hidden="true">
            {g.icon}
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-900 leading-tight">{g.title}</p>
            <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{g.summary}</p>
            <p className="text-[11px] text-gray-400 mt-1">{g.forWho} · {g.minutes} min read</p>
          </div>
          <ChevronRight size={16} className="text-gray-300 flex-shrink-0" />
        </Link>
      ))}
    </div>
  )
}
