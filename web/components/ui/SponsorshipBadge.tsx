'use client'

import { useSponsorship, sponsorshipLine } from '@/lib/sponsorships'
import { safeUrl } from '@/lib/rescuegroups'

// Credit for a business that covered this pet's adoption fee. Renders
// nothing unless a sponsorship is running for the pet.
//  - "chip":  small pill for photo overlays / cards
//  - "panel": full line with the sponsor's note and link (detail views)
export default function SponsorshipBadge({ petId, variant = 'panel' }: { petId: string | null; variant?: 'chip' | 'panel' }) {
  const s = useSponsorship(petId)
  if (!s) return null

  if (variant === 'chip') {
    return (
      <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 text-[10px] font-semibold px-2 py-0.5 rounded-full">
        🧡 Fee sponsored
      </span>
    )
  }

  const href = s.sponsor_url ? safeUrl(s.sponsor_url) : null
  return (
    <div className="mb-4 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5" data-testid="sponsorship">
      <p className="text-sm font-semibold text-amber-900">🧡 {sponsorshipLine(s)}</p>
      {s.message && <p className="text-xs text-amber-800 mt-0.5">{s.message}</p>}
      {href && (
        <a href={href} target="_blank" rel="noopener noreferrer sponsored" className="text-xs font-semibold text-amber-900 underline mt-1 inline-block">
          Visit {s.sponsor_name}
        </a>
      )}
    </div>
  )
}
