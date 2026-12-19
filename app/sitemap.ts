import type { MetadataRoute } from 'next';
import { getSite } from '@/lib/db';
import { buildSitemapEntries } from '@/lib/sitemap-builder';
import type { Site } from '@/lib/model';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.SITE_URL || 'https://www.hillcharity.com';
  try {
    const { site, publishedAt } = await getSite();
    return buildSitemapEntries(site, base, publishedAt) as MetadataRoute.Sitemap;
  } catch {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const seed = JSON.parse(readFileSync(resolve(process.cwd(), 'data/seed.json'), 'utf8')) as Site;
    return buildSitemapEntries(seed, base, null) as MetadataRoute.Sitemap;
  }
}
