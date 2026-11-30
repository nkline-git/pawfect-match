import type { MetadataRoute } from 'next'
import { SITE_URL as BASE } from '@/lib/site'

const PAGES: { path: string; changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']; priority: number }[] = [
  { path: '',                 changeFrequency: 'daily',   priority: 1 },
  { path: '/shop',            changeFrequency: 'weekly',  priority: 0.8 },
  { path: '/community',       changeFrequency: 'daily',   priority: 0.7 },
  { path: '/login',           changeFrequency: 'monthly', priority: 0.5 },
  { path: '/rescue/verify',   changeFrequency: 'monthly', priority: 0.4 },
  { path: '/stores/register', changeFrequency: 'monthly', priority: 0.4 },
  { path: '/sponsors',        changeFrequency: 'monthly', priority: 0.5 },
  { path: '/contact',         changeFrequency: 'yearly',  priority: 0.3 },
  { path: '/terms',           changeFrequency: 'yearly',  priority: 0.3 },
  { path: '/privacy',         changeFrequency: 'yearly',  priority: 0.3 },
]

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()
  return PAGES.map(p => ({ url: `${BASE}${p.path}`, lastModified, changeFrequency: p.changeFrequency, priority: p.priority }))
}
