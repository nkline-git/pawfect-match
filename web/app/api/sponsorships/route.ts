import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// GET /api/sponsorships — running "adoption fee sponsored by …" credits
// (pet_sponsorships, migration 017). Served from here rather than queried
// in the browser so it can be CDN-cached, and so a missing table (before
// 017 is applied) is just an empty list instead of a console error.
// Uses the anon key with no session, so the result is the same public view
// for everyone and is safe to cache.

type PublicSponsorship = {
  pet_id: string
  sponsor_name: string
  sponsor_url: string | null
  amount_cents: number | null
  message: string | null
}

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  let sponsorships: PublicSponsorship[] = []
  if (url && key) {
    const supabase = createClient(url, key, { auth: { persistSession: false } })
    const nowIso = new Date().toISOString()
    const { data, error } = await supabase
      .from('pet_sponsorships')
      .select('pet_id, sponsor_name, sponsor_url, amount_cents, message')
      .eq('active', true)
      .lte('starts_at', nowIso)
      .or(`ends_at.is.null,ends_at.gt.${nowIso}`)
      .limit(500)
    if (!error) sponsorships = (data ?? []) as PublicSponsorship[]
  }
  return NextResponse.json(
    { sponsorships },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } },
  )
}
