import { robotsRules } from '@/lib/indexing';

/**
 * robots.txt (issue #146): public pages allowed, private areas excluded, address of the sitemap.
 *
 * @returns {import('next').MetadataRoute.Robots}
 */
export default function robots() {
  return robotsRules(process.env.SITE_URL ?? 'http://localhost:3000');
}
