import { ShieldCheck, ExternalLink } from 'lucide-react'
import { insuranceReferral } from '@/lib/affiliate'

// "Protect your new pet" — a pet-insurance referral link. Renders nothing
// until NEXT_PUBLIC_INSURANCE_REFERRAL_URL is set, and is always labeled as a
// paid referral (FTC).
export default function InsuranceCard() {
  const ref = insuranceReferral()
  if (!ref) return null
  return (
    <a
      href={ref.url}
      target="_blank"
      rel="noopener noreferrer sponsored"
      className="flex items-center gap-3 bg-white rounded-2xl shadow-sm px-4 py-3 relative hover:shadow-md transition-shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e05a4e]"
    >
      <span className="absolute top-1.5 right-2 text-[9px] font-semibold text-gray-500 bg-gray-100 px-1.5 py-px rounded uppercase tracking-wide">
        Referral
      </span>
      <ShieldCheck size={26} className="text-emerald-600 flex-shrink-0" aria-hidden="true" />
      <div className="flex-1 min-w-0 pr-1">
        <p className="text-sm font-bold text-gray-800 pr-14">Protect your new pet</p>
        <p className="text-xs text-gray-500">
          Get a free pet-insurance quote from {ref.partner}. We may earn a referral fee — it never costs you more.
        </p>
      </div>
      <ExternalLink size={14} className="text-[#e05a4e] flex-shrink-0 self-end" aria-hidden="true" />
    </a>
  )
}
