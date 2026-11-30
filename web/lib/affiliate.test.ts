import { describe, it, expect } from 'vitest'
import { affiliateUrl, shopLinksAreAffiliate, insuranceReferral } from './affiliate'

const PRODUCT = 'https://www.chewy.com/s?query=kong+classic'

describe('affiliateUrl', () => {
  it('leaves links alone when no affiliate prefix is configured', () => {
    expect(affiliateUrl(PRODUCT, '')).toBe(PRODUCT)
    expect(shopLinksAreAffiliate('')).toBe(false)
  })

  it('appends ?u= to a bare tracking link', () => {
    expect(affiliateUrl(PRODUCT, 'https://chewy.sjv.io/c/1/2/3'))
      .toBe(`https://chewy.sjv.io/c/1/2/3?u=${encodeURIComponent(PRODUCT)}`)
  })

  it('fills a {url} placeholder', () => {
    expect(affiliateUrl(PRODUCT, 'https://chewy.sjv.io/c/1/2/3?subId1=shop&u={url}'))
      .toBe(`https://chewy.sjv.io/c/1/2/3?subId1=shop&u=${encodeURIComponent(PRODUCT)}`)
  })

  it('only wraps chewy.com links, and ignores non-https prefixes', () => {
    expect(affiliateUrl('https://example.com/x', 'https://chewy.sjv.io/c/1/2/3')).toBe('https://example.com/x')
    expect(affiliateUrl('https://notchewy.com.evil.io/x', 'https://chewy.sjv.io/c/1/2/3')).toBe('https://notchewy.com.evil.io/x')
    expect(affiliateUrl(PRODUCT, 'javascript:alert(1)')).toBe(PRODUCT)
    expect(shopLinksAreAffiliate('http://chewy.sjv.io/c/1')).toBe(false)
  })
})

describe('insuranceReferral', () => {
  it('is off until an https link is set', () => {
    expect(insuranceReferral('', '')).toBeNull()
    expect(insuranceReferral('http://x.example', 'X')).toBeNull()
  })
  it('returns the link and partner name', () => {
    expect(insuranceReferral('https://ins.example/r/abc', ' Acme Pet ')).toEqual({ url: 'https://ins.example/r/abc', partner: 'Acme Pet' })
    expect(insuranceReferral('https://ins.example/r/abc', '')?.partner).toBe('our insurance partner')
  })
})
