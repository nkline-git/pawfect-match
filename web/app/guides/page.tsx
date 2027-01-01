import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import GuideList from '@/components/community/GuideList'

export const metadata: Metadata = {
  title: 'Adopter guides',
  description: 'Practical guides for new pet parents: the first weeks with a rescue dog, bringing home a cat, introductions, pet-proofing and more.',
}

export default function GuidesPage() {
  return (
    <div className="min-h-dvh py-6 px-4">
      <div className="max-w-2xl mx-auto">
        <Link href="/community?tab=guides" className="inline-flex items-center gap-1.5 text-sm text-white/80 hover:text-white mb-4">
          <ArrowLeft size={14} /> Community
        </Link>
        <div className="bg-white rounded-2xl shadow-sm px-5 py-4 mb-3">
          <h1 className="text-xl font-bold text-gray-900">Adopter guides</h1>
          <p className="text-sm text-gray-500 mt-1">Short, practical reads for the first weeks with your new pet.</p>
        </div>
        <GuideList />
      </div>
    </div>
  )
}
