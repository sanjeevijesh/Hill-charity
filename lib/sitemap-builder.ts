import type { Site } from './model.ts';

export type SitemapFrequency = 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';

export interface SitemapEntry {
  url: string;
  lastModified?: string | Date;
  changeFrequency?: SitemapFrequency;
  priority?: number;
}

export function getRoutePriority(path: string, kind: string): { priority: number; changeFrequency: SitemapFrequency } {
  if (path === '/') {
    return { priority: 1.0, changeFrequency: 'daily' };
  }
  if (['/donate', '/volunteer', '/contact'].includes(path)) {
    return { priority: 0.9, changeFrequency: 'weekly' };
  }
  if (['/causes', '/abandoned', '/aged', '/alumni', '/child', '/women', '/charitable-trust-in-tuticorin'].includes(path)) {
    return { priority: 0.8, changeFrequency: 'weekly' };
  }
  if (['/feed', '/disaster', '/awareness', '/impact', '/events', '/gallery', '/faq'].includes(path)) {
    return { priority: 0.7, changeFrequency: 'weekly' };
  }
  if (['/privacy', '/terms', '/refund-policy', '/annual', '/news', '/press'].includes(path)) {
    return { priority: 0.4, changeFrequency: 'monthly' };
  }
  if (kind === 'event') {
    return { priority: 0.7, changeFrequency: 'weekly' };
  }
  return { priority: 0.6, changeFrequency: 'monthly' };
}

export function buildSitemapEntries(site: Site, origin: string, publishedAt: string | null = null): SitemapEntry[] {
  const base = origin.replace(/\/$/, '');
  const publicPages = [
    ...site.pages.filter(p => !p.hidden && p.path !== '/faq'),
    { path: '/faq', kind: 'page' as const }
  ];

  return publicPages.map(page => {
    const { priority, changeFrequency } = getRoutePriority(page.path, page.kind);
    return {
      url: `${base}${page.path === '/' ? '' : page.path}`,
      lastModified: publishedAt ? new Date(publishedAt) : new Date(),
      changeFrequency,
      priority
    };
  });
}
