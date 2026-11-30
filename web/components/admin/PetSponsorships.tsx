'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { HeartHandshake, Loader2, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { sponsorshipLine } from '@/lib/sponsorships'
import { safeUrl } from '@/lib/rescuegroups'

// /admin → Ads: sponsored adoptions — credit a business that covers a
// partner-rescue pet's adoption fee (migration 017). The money itself is
// arranged between the sponsor and the rescue; this only shows the credit.

type Sponsorship = {
  id: string; pet_id: string; sponsor_name: string; sponsor_url: string | null
  amount_cents: number | null; message: string | null; active: boolean
  ends_at: string | null; created_at: string
}
type PetOption = { id: string; name: string; fee: number | null; rescueName: string }

export default function PetSponsorships() {
  const [supabase] = useState(createClient)
  const [rows, setRows]   = useState<Sponsorship[] | null | undefined>(undefined)   // undefined = loading, null = table missing
  const [pets, setPets]   = useState<PetOption[]>([])
  const [petId, setPetId] = useState('')
  const [sponsor, setSponsor] = useState('')
  const [url, setUrl]       = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote]     = useState('')
  const [ends, setEnds]     = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState<string | null>(null)

  const load = useCallback(async () => {
    const [{ data, error: e1 }, { data: petData }] = await Promise.all([
      supabase.from('pet_sponsorships').select('*').order('created_at', { ascending: false }).limit(200),
      // Available pets of published (verified) partner rescues
      supabase.from('pets')
        .select('id, name, fee, rescue:rescues!inner(name, published)')
        .eq('status', 'available').eq('rescue.published', true)
        .order('name').limit(500),
    ])
    return {
      rows: e1 ? null : (data ?? []) as Sponsorship[],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      pets: ((petData ?? []) as any[]).map(p => ({
        id: p.id, name: p.name, fee: p.fee ?? null,
        rescueName: (Array.isArray(p.rescue) ? p.rescue[0]?.name : p.rescue?.name) ?? 'Rescue',
      })) as PetOption[],
    }
  }, [supabase])

  useEffect(() => {
    let live = true
    load().then(r => { if (live) { setRows(r.rows); setPets(r.pets) } })
    return () => { live = false }
  }, [load])

  const refresh = async () => { const r = await load(); setRows(r.rows); setPets(r.pets) }

  const petName = useMemo(() => Object.fromEntries(pets.map(p => [p.id, `${p.name} · ${p.rescueName}`])), [pets])
  const sponsoredNow = new Set((rows ?? []).filter(r => r.active).map(r => r.pet_id))

  const choosePet = (id: string) => {
    setPetId(id)
    const p = pets.find(x => x.id === id)
    if (p?.fee && !amount) setAmount(String(Math.round(p.fee / 100)))
  }

  const save = async () => {
    setError(null)
    if (!petId) { setError('Choose a pet.'); return }
    if (!sponsor.trim()) { setError('Add the sponsor’s name.'); return }
    const link = url.trim() ? safeUrl(url.trim()) : null
    if (url.trim() && !link?.startsWith('https://')) { setError('Sponsor link must be a valid https:// address.'); return }
    const dollars = amount.trim() ? Number(amount) : null
    if (dollars != null && (!Number.isFinite(dollars) || dollars < 0)) { setError('Amount must be a number of dollars.'); return }
    setSaving(true)
    const { error: e } = await supabase.from('pet_sponsorships').insert({
      pet_id: petId,
      sponsor_name: sponsor.trim(),
      sponsor_url: link,
      amount_cents: dollars != null ? Math.round(dollars * 100) : null,
      message: note.trim() || null,
      ends_at: ends ? new Date(`${ends}T23:59:59`).toISOString() : null,
    })
    setSaving(false)
    if (e) {
      setError(e.code === '23505' ? 'That pet already has an active sponsorship — end it first.' : e.message)
      return
    }
    setPetId(''); setSponsor(''); setUrl(''); setAmount(''); setNote(''); setEnds('')
    refresh()
  }

  const end = async (id: string) => {
    await supabase.from('pet_sponsorships').update({ active: false }).eq('id', id)
    refresh()
  }
  const remove = async (id: string) => {
    if (!confirm('Delete this sponsorship record?')) return
    await supabase.from('pet_sponsorships').delete().eq('id', id)
    refresh()
  }

  if (rows === undefined) return null

  const input = 'w-full border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#e05a4e]'

  return (
    <div className="bg-white rounded-2xl shadow-sm px-4 py-3">
      <p className="text-sm font-bold text-gray-800 flex items-center gap-1.5 mb-1">
        <HeartHandshake size={14} /> Sponsored adoptions
      </p>
      {rows === null ? (
        <p className="text-xs text-gray-500">Run migration 017 in Supabase to turn on sponsored adoptions.</p>
      ) : (
        <>
          <p className="text-[11px] text-gray-500 mb-2 leading-relaxed">
            A business covers a pet’s adoption fee and gets credited on that pet. Arrange the payment with the
            rescue first, then add the credit here.
          </p>
          <div className="space-y-2">
            <select value={petId} onChange={e => choosePet(e.target.value)} aria-label="Pet" className={`${input} bg-white`}>
              <option value="">{pets.length ? 'Choose a pet…' : 'No available partner-rescue pets yet'}</option>
              {pets.map(p => (
                <option key={p.id} value={p.id} disabled={sponsoredNow.has(p.id)}>
                  {p.name} · {p.rescueName}{sponsoredNow.has(p.id) ? ' (sponsored)' : ''}
                </option>
              ))}
            </select>
            <input value={sponsor} onChange={e => setSponsor(e.target.value)} placeholder="Sponsor name, e.g. Smith Family Vet" aria-label="Sponsor name" maxLength={120} className={input} />
            <input value={url} onChange={e => setUrl(e.target.value)} placeholder="Sponsor website (optional)" aria-label="Sponsor website" className={input} />
            <div className="grid grid-cols-2 gap-2">
              <input value={amount} onChange={e => setAmount(e.target.value)} inputMode="decimal" placeholder="Fee covered ($)" aria-label="Fee covered in dollars" className={input} />
              <input type="date" value={ends} onChange={e => setEnds(e.target.value)} aria-label="End date (optional)" className={input} />
            </div>
            <input value={note} onChange={e => setNote(e.target.value)} placeholder="Short note (optional), e.g. Free first exam too!" aria-label="Note" maxLength={160} className={input} />
            {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
            <button onClick={save} disabled={saving}
              className="w-full py-2 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
              style={{ backgroundColor: '#e05a4e' }}>
              {saving && <Loader2 size={14} className="animate-spin" />} Add sponsorship
            </button>
          </div>

          {rows.length > 0 && (
            <ul className="divide-y divide-gray-100 mt-3">
              {rows.map(r => {
                const expired = r.ends_at && new Date(r.ends_at) < new Date()
                return (
                  <li key={r.id} className="py-2 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">
                        <a href={`/pets/${r.pet_id}`} target="_blank" rel="noopener noreferrer" className="hover:underline">
                          {petName[r.pet_id] ?? 'Pet (adopted or hidden)'}
                        </a>
                      </p>
                      <p className="text-xs text-gray-600">{sponsorshipLine(r)}</p>
                      <p className="text-[11px] text-gray-500">
                        {!r.active ? 'Ended' : expired ? 'Expired' : 'Showing now'}
                        {r.ends_at && ` · until ${new Date(r.ends_at).toLocaleDateString()}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {r.active && (
                        <button onClick={() => end(r.id)} className="text-[11px] font-semibold px-2 py-1 rounded-lg border border-gray-200 text-gray-600">
                          End
                        </button>
                      )}
                      <button onClick={() => remove(r.id)} aria-label="Delete sponsorship" className="p-1.5 rounded-lg text-gray-400 hover:text-red-500">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
