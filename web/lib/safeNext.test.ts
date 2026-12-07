import { describe, it, expect } from 'vitest'
import { safeNext } from './safeNext'

describe('safeNext', () => {
  it.each(['/', '/sos', '/update-password', '/pets/abc-123', '/rescue/setup?ein=12-3456789&x=1#top'])(
    'keeps the site path %s', path => expect(safeNext(path)).toBe(path))

  it.each([
    null, undefined, '', 'sos', '@evil.com', '.evil.com', ':80@evil.com', 'https://evil.com', 'javascript:alert(1)',
    '//evil.com', '/\\evil.com', '\\\\evil.com', '/\t/evil.com', '/.//evil.com', '/a/..//evil.com',
  ])('sends %j home', bad => expect(safeNext(bad)).toBe('/'))
})
