import { describe, it, expect } from 'vitest'
import {
  topicMeta, eventMeta, timeAgo, distanceMiles, isNear, weeklyPrompt, WEEKLY_PROMPTS,
  eventEnd, eventToIcs, googleCalendarUrl, eventWhere, whenGroup,
  isCommunityImagePath, communityImagePath, friendlyWriteError,
} from './community'

const UID = '0f8e7d6c-5b4a-4321-9876-abcdefabcdef'

describe('topic and event metadata', () => {
  it('labels stories as Happy Tails and falls back to General', () => {
    expect(topicMeta('stories').label).toBe('Happy Tails')
    expect(topicMeta('nope').value).toBe('general')
  })
  it('falls back to the generic event type', () => {
    expect(eventMeta('fundraiser').label).toBe('Fundraiser')
    expect(eventMeta('???').label).toBe('Event')
  })
})

describe('timeAgo', () => {
  const now = Date.UTC(2027, 0, 10, 12)
  it('formats recent times', () => {
    expect(timeAgo(new Date(now - 20_000).toISOString(), now)).toBe('just now')
    expect(timeAgo(new Date(now - 5 * 60_000).toISOString(), now)).toBe('5m ago')
    expect(timeAgo(new Date(now - 3 * 3_600_000).toISOString(), now)).toBe('3h ago')
    expect(timeAgo(new Date(now - 2 * 86_400_000).toISOString(), now)).toBe('2d ago')
  })
  it('uses a date after a week', () => {
    expect(timeAgo(new Date(now - 30 * 86_400_000).toISOString(), now)).toMatch(/Dec \d+/)
  })
})

describe('distance', () => {
  it('measures San Diego to Los Angeles at roughly 110 miles', () => {
    const d = distanceMiles(32.7157, -117.1611, 34.0522, -118.2437)
    expect(d).toBeGreaterThan(105)
    expect(d).toBeLessThan(115)
  })
  it('isNear needs both an origin and coordinates', () => {
    const sd = { lat: 32.7157, lon: -117.1611 }
    expect(isNear({ lat: 32.8, lon: -117.2 }, sd)).toBe(true)
    expect(isNear({ lat: 34.0522, lon: -118.2437 }, sd)).toBe(false)
    expect(isNear({ lat: null, lon: null }, sd)).toBe(false)
    expect(isNear({ lat: 32.8, lon: -117.2 }, null)).toBe(false)
  })
})

describe('weeklyPrompt', () => {
  it('is stable within a week and changes on Monday (UTC)', () => {
    const sun = Date.UTC(2027, 0, 10, 23, 59) // Sunday
    const mon = Date.UTC(2027, 0, 11, 0, 1)   // Monday
    const wed = Date.UTC(2027, 0, 13, 12)
    expect(weeklyPrompt(mon)).toEqual(weeklyPrompt(wed))
    expect(weeklyPrompt(sun)).not.toEqual(weeklyPrompt(mon))
  })
  it('cycles through every prompt', () => {
    const seen = new Set<string>()
    for (let w = 0; w < WEEKLY_PROMPTS.length; w++) {
      seen.add(weeklyPrompt(Date.UTC(2027, 0, 11) + w * 7 * 86_400_000).text)
    }
    expect(seen.size).toBe(WEEKLY_PROMPTS.length)
  })
})

describe('calendar export', () => {
  const ev = {
    id: 'abc', title: 'Adoption day, Saturday; bring treats',
    description: 'Meet adoptable dogs.\nFree entry.',
    location: 'Liberty Station', city: 'San Diego, CA',
    starts_at: '2027-02-06T18:00:00.000Z', ends_at: null,
  }
  it('defaults to a two-hour event', () => {
    expect(eventEnd(ev).toISOString()).toBe('2027-02-06T20:00:00.000Z')
    expect(eventEnd({ ...ev, ends_at: '2027-02-06T23:00:00.000Z' }).toISOString()).toBe('2027-02-06T23:00:00.000Z')
  })
  it('builds a valid, escaped ics file', () => {
    const ics = eventToIcs(ev, 'https://pawfectmatch.app/events/abc', new Date('2027-01-01T00:00:00Z'))
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain('DTSTART:20270206T180000Z')
    expect(ics).toContain('DTEND:20270206T200000Z')
    expect(ics).toContain('SUMMARY:Adoption day\\, Saturday\\; bring treats')
    expect(ics).toContain('LOCATION:Liberty Station\\, San Diego\\, CA')
    expect(ics).toContain('DESCRIPTION:Meet adoptable dogs.\\nFree entry.\\n\\nhttps://pawfectmatch.app/events/abc')
    expect(ics.split('\r\n').length).toBeGreaterThan(10)
  })
  it('builds a Google Calendar link', () => {
    const url = new URL(googleCalendarUrl(ev, 'https://pawfectmatch.app/events/abc'))
    expect(url.hostname).toBe('calendar.google.com')
    expect(url.searchParams.get('dates')).toBe('20270206T180000Z/20270206T200000Z')
    expect(url.searchParams.get('location')).toBe('Liberty Station, San Diego, CA')
  })
  it('does not repeat the city when the address already has it', () => {
    expect(eventWhere({ location: '123 Main St, San Diego, CA', city: 'San Diego, CA' })).toBe('123 Main St, San Diego, CA')
    expect(eventWhere({ location: null, city: 'Wichita, KS' })).toBe('Wichita, KS')
    expect(eventWhere({ location: null, city: null })).toBe('')
  })
})

describe('whenGroup', () => {
  const wed = new Date(2027, 0, 13, 10) // local Wednesday
  it('groups by Monday-start weeks', () => {
    expect(whenGroup(new Date(2027, 0, 17, 18).toISOString(), wed)).toBe('This week') // Sunday
    expect(whenGroup(new Date(2027, 0, 18, 9).toISOString(), wed)).toBe('Next week')  // Monday
    expect(whenGroup(new Date(2027, 0, 25, 9).toISOString(), wed)).toBe('Later')
  })
})

describe('photo paths', () => {
  it('generates paths the database accepts', () => {
    const p = communityImagePath(UID, 1798800000000, 'a1b2c3')
    expect(p).toBe(`community/${UID}/1798800000000-a1b2c3.jpg`)
    expect(isCommunityImagePath(p)).toBe(true)
  })
  it('rejects other folders and traversal', () => {
    expect(isCommunityImagePath(`rehome/${UID}/x.jpg`)).toBe(false)
    expect(isCommunityImagePath(`community/${UID}/../x.jpg`)).toBe(false)
    expect(isCommunityImagePath('community/not-a-uuid/x.jpg')).toBe(false)
  })
})

describe('friendlyWriteError', () => {
  it('surfaces the rate-limit message', () => {
    expect(friendlyWriteError("rate_limited: You've posted a lot in the last hour. Please try again later.", 'x'))
      .toBe("You've posted a lot in the last hour. Please try again later.")
  })
  it('hides raw database errors', () => {
    expect(friendlyWriteError('new row violates row-level security policy', 'x')).toBe('Please sign in again and retry.')
    expect(friendlyWriteError('duplicate key value', 'Could not post.')).toBe('Could not post.')
    expect(friendlyWriteError(undefined, 'Could not post.')).toBe('Could not post.')
  })
})
