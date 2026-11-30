import type { Metadata } from 'next'
import { SITE_HOST, SITE_URL } from '@/lib/site'
import PrintButton from './PrintButton'

// Printable one-page sponsor pitch — print it, or "Save as PDF", and hand it
// to local vets, groomers, and trainers. Reads the site address from
// NEXT_PUBLIC_APP_URL, so it updates itself when the custom domain goes live.
// No invented audience numbers: real ones come from sponsors' report links.

export const metadata: Metadata = {
  title: 'Sponsor pitch sheet',
  robots: { index: false, follow: false },
}

const OFFERS = [
  {
    icon: '📍',
    title: 'Local partner',
    body: 'Your business on the “It’s a match!” screen and on pet pages — shown only to people searching for pets near you.',
  },
  {
    icon: '🧡',
    title: 'Sponsored adoptions',
    body: 'Cover a local rescue pet’s adoption fee. That pet shows “Adoption fee sponsored by your business” until they go home.',
  },
  {
    icon: '⭐',
    title: 'Presenting sponsor',
    body: 'One brand featured across the app as the presenting sponsor for your area.',
  },
]

const WHY = [
  'You reach new pet owners at the exact moment they need a vet, groomer, trainer, and supplies',
  'Only shown to adopters within the distance you choose — you don’t pay for people who can’t visit',
  'Always labeled “Sponsored,” next to real adoptable pets from real rescues',
  'A private report link with your views, clicks, and click rate by day',
  'Supports local rescues — the app is free for adopters and shelters',
]

export default function SponsorKitPage() {
  return (
    <div className="min-h-screen py-6 px-4 print:p-0 print:bg-white">
      <div className="max-w-[720px] mx-auto">
        <div className="flex justify-end mb-3 print:hidden">
          <PrintButton />
        </div>

        <article className="bg-white rounded-2xl shadow-lg p-8 print:shadow-none print:rounded-none print:p-0 text-gray-800">
          <header className="flex items-start justify-between gap-4 border-b border-gray-100 pb-5">
            <div>
              <p className="text-2xl font-bold">
                <span style={{ color: '#e05a4e' }}>Pawfect</span> Match
              </p>
              <p className="text-sm text-gray-500">Find your perfect rescue pet</p>
            </div>
            <p className="text-4xl" aria-hidden="true">🐾</p>
          </header>

          <h1 className="text-3xl font-bold leading-tight mt-6">
            Meet new pet families <span style={{ color: '#e05a4e' }}>the day they adopt.</span>
          </h1>
          <p className="text-sm text-gray-600 mt-3 leading-relaxed">
            Pawfect Match helps people near you find adoptable dogs, cats, and more from real rescues and
            shelters. When someone matches with a pet, they suddenly need a vet, a groomer, a trainer,
            supplies, and insurance. Sponsors are right there at that moment — in their neighborhood.
          </p>

          <h2 className="text-lg font-bold mt-7 mb-3">Ways to sponsor</h2>
          <div className="grid gap-3 sm:grid-cols-3 print:grid-cols-3">
            {OFFERS.map(o => (
              <div key={o.title} className="border border-gray-200 rounded-xl p-4 break-inside-avoid">
                <p className="text-2xl" aria-hidden="true">{o.icon}</p>
                <p className="text-sm font-bold mt-1">{o.title}</p>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">{o.body}</p>
              </div>
            ))}
          </div>

          <h2 className="text-lg font-bold mt-7 mb-2">Why it works</h2>
          <ul className="space-y-1.5">
            {WHY.map(w => (
              <li key={w} className="text-sm text-gray-700 flex gap-2">
                <span className="text-green-600 font-bold" aria-hidden="true">✓</span>{w}
              </li>
            ))}
          </ul>

          <div className="mt-8 rounded-2xl p-5 text-white break-inside-avoid" style={{ backgroundColor: '#e05a4e' }}>
            <p className="text-lg font-bold">Simple flat monthly pricing — ask for your area’s rate.</p>
            <p className="text-sm mt-1 text-white/90">Get started in two minutes:</p>
            <p className="text-2xl font-bold mt-2 break-all">{SITE_HOST}/sponsors</p>
          </div>

          <p className="text-[11px] text-gray-400 mt-4">
            Every sponsor is reviewed by hand; pet-related businesses only. No personal information about
            adopters is ever shared with sponsors. {SITE_URL}
          </p>
        </article>
      </div>
    </div>
  )
}
