import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Auth/private routes
      disallow: [
        '/api/', '/admin', '/rescue/dashboard', '/stores/dashboard', '/onboarding',
        '/profile', '/saved', '/update-password', '/sponsor/report/', '/sponsors/kit',
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
