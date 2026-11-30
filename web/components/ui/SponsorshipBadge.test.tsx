import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

const h = vi.hoisted(() => ({ map: new Map<string, unknown>() }))
vi.mock('@/lib/sponsorships', async (orig) => {
  const real = await orig<typeof import('@/lib/sponsorships')>()
  return { ...real, useSponsorship: (id: string | null) => (id ? h.map.get(id) ?? null : null) }
})

import SponsorshipBadge from './SponsorshipBadge'

beforeEach(() => { h.map = new Map() })

describe('SponsorshipBadge', () => {
  it('renders nothing for pets without a sponsorship (and for non-local pets)', () => {
    const { container } = render(<><SponsorshipBadge petId="p1" /><SponsorshipBadge petId={null} /></>)
    expect(container).toBeEmptyDOMElement()
  })

  it('credits the sponsor with a safe outbound link', () => {
    h.map.set('p1', { pet_id: 'p1', sponsor_name: 'Smith Vet', sponsor_url: 'https://vet.example', amount_cents: 9500, message: 'First exam free' })
    render(<SponsorshipBadge petId="p1" />)
    expect(screen.getByText(/\$95 adoption fee sponsored by Smith Vet/)).toBeInTheDocument()
    expect(screen.getByText('First exam free')).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'Visit Smith Vet' })
    expect(link.getAttribute('href')).toMatch(/^https:\/\/vet\.example\/?$/)
    expect(link.getAttribute('rel')).toContain('sponsored')
  })

  it('drops unsafe sponsor links', () => {
    h.map.set('p1', { pet_id: 'p1', sponsor_name: 'Bad', sponsor_url: 'javascript:alert(1)', amount_cents: null, message: null })
    render(<SponsorshipBadge petId="p1" />)
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('chip variant is a short label', () => {
    h.map.set('p1', { pet_id: 'p1', sponsor_name: 'Smith Vet', sponsor_url: null, amount_cents: null, message: null })
    render(<SponsorshipBadge petId="p1" variant="chip" />)
    expect(screen.getByText(/Fee sponsored/)).toBeInTheDocument()
  })
})
