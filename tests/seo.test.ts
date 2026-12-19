import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildRobotsConfig } from '../lib/robots-builder.ts';
import { buildSitemapEntries, getRoutePriority } from '../lib/sitemap-builder.ts';
import { buildPageMetadata, getPageKeywords } from '../lib/seo-metadata.ts';
import { generatePageStructuredData, serializeJsonLd } from '../lib/structured-data.ts';
import type { Page, Site } from '../lib/model.ts';
import { siteSchema } from '../lib/model.ts';
import { faqPage } from '../lib/faq.ts';

const seed = siteSchema.parse(JSON.parse(readFileSync('data/seed.json', 'utf8')));

test('robots.txt disallows admin, API, and private uploads while exposing sitemap', () => {
  const result = buildRobotsConfig('https://hillcharity.com');
  assert.ok(Array.isArray(result.rules));
  const mainRule = result.rules[0];
  assert.equal(mainRule.userAgent, '*');
  assert.equal(mainRule.allow, '/');
  assert.ok(Array.isArray(mainRule.disallow));
  assert.ok(mainRule.disallow.includes('/edit/'));
  assert.ok(mainRule.disallow.includes('/api/'));
  assert.ok(mainRule.disallow.includes('/media/uploads/'));
  assert.ok(result.sitemap);
  assert.equal(result.sitemap, 'https://hillcharity.com/sitemap.xml');
  assert.equal(result.host, 'https://hillcharity.com');
});

test('sitemap.xml covers all public pages with correct priorities and change frequencies', () => {
  const entries = buildSitemapEntries(seed, 'https://hillcharity.com');
  assert.ok(entries.length >= 31, `Expected at least 31 entries, got ${entries.length}`);

  const home = entries.find(e => e.url === 'https://hillcharity.com');
  assert.ok(home, 'Home page must be present in sitemap');
  assert.equal(home.priority, 1.0);
  assert.equal(home.changeFrequency, 'daily');

  const donate = entries.find(e => e.url === 'https://hillcharity.com/donate');
  assert.ok(donate, 'Donate page must be in sitemap');
  assert.equal(donate.priority, 0.9);
  assert.equal(donate.changeFrequency, 'weekly');

  const faq = entries.find(e => e.url === 'https://hillcharity.com/faq');
  assert.ok(faq, 'FAQ page must be in sitemap');
  assert.equal(faq.priority, 0.7);

  const privacy = entries.find(e => e.url === 'https://hillcharity.com/privacy');
  assert.ok(privacy, 'Privacy policy must be in sitemap');
  assert.equal(privacy.priority, 0.4);
  assert.equal(privacy.changeFrequency, 'monthly');

  // Ensure no duplicate URLs in sitemap
  const urls = entries.map(e => e.url);
  const uniqueUrls = new Set(urls);
  assert.equal(uniqueUrls.size, urls.length, 'Sitemap should contain no duplicate URLs');
});

test('page metadata conforms to unique page titles and includes complete social tags', () => {
  const homePage = seed.pages.find(p => p.path === '/')!;
  const homeMeta = buildPageMetadata(homePage, 'https://hillcharity.com');
  assert.equal(homeMeta.title, 'Hill Charity | Supporting Children, Women & Elders in Tamil Nadu');
  assert.equal(homeMeta.openGraph?.title, 'Hill Charity | Supporting Children, Women & Elders in Tamil Nadu');
  assert.equal(homeMeta.alternates?.canonical, '/');
  assert.ok(homeMeta.keywords && homeMeta.keywords.length >= 5);
  assert.equal(homeMeta.openGraph?.locale, 'en_IN');
  assert.equal(homeMeta.twitter?.card, 'summary_large_image');

  const faq = faqPage();
  const faqMeta = buildPageMetadata(faq, 'https://hillcharity.com');
  assert.equal(faqMeta.title, 'Frequently Asked Questions | Hill Charity');
  assert.equal(faqMeta.alternates?.canonical, '/faq');

  const donatePage = seed.pages.find(p => p.path === '/donate')!;
  const donateMeta = buildPageMetadata(donatePage, 'https://hillcharity.com');
  assert.equal(donateMeta.title, 'Make a difference | Hill Charity');
  assert.equal(donateMeta.openGraph?.title, 'Make a difference | Hill Charity');
  assert.ok(donateMeta.keywords?.includes('sponsor a meal Tamil Nadu'));
});

test('structured data generates valid Schema.org graph for organisation and specific entities', () => {
  const homePage = seed.pages.find(p => p.path === '/')!;
  const homeLd = generatePageStructuredData(homePage, seed, 'https://hillcharity.com') as { '@context': string; '@graph': Record<string, unknown>[] };
  assert.equal(homeLd['@context'], 'https://schema.org');
  const org = homeLd['@graph'].find(g => (Array.isArray(g['@type']) ? g['@type'].includes('NonprofitOrganization') : g['@type'] === 'NonprofitOrganization'));
  assert.ok(org, 'NonprofitOrganization must exist in schema');
  const site = homeLd['@graph'].find(g => g['@type'] === 'WebSite');
  assert.ok(site, 'WebSite must exist in schema');

  // Donate action schema
  const donatePage = seed.pages.find(p => p.path === '/donate')!;
  const donateLd = generatePageStructuredData(donatePage, seed, 'https://hillcharity.com') as { '@context': string; '@graph': Record<string, unknown>[] };
  const action = donateLd['@graph'].find(g => g['@type'] === 'DonateAction');
  assert.ok(action, 'DonateAction must be present on donate page');

  // Contact schema
  const contactPage = seed.pages.find(p => p.path === '/contact')!;
  const contactLd = generatePageStructuredData(contactPage, seed, 'https://hillcharity.com') as { '@context': string; '@graph': Record<string, unknown>[] };
  const contact = contactLd['@graph'].find(g => g['@type'] === 'ContactPage');
  assert.ok(contact, 'ContactPage must be present on contact page');

  // Alumni schema
  const alumniPage = seed.pages.find(p => p.path === '/alumni')!;
  const alumniLd = generatePageStructuredData(alumniPage, seed, 'https://hillcharity.com') as { '@context': string; '@graph': Record<string, unknown>[] };
  const alumniList = alumniLd['@graph'].find(g => g['@type'] === 'ItemList');
  assert.ok(alumniList, 'ItemList must be present on alumni page');

  // Serializer escapes HTML dangerous characters
  const serialized = serializeJsonLd({ test: '<script>alert("xss")</script>' });
  assert.ok(!serialized.includes('<script>'), 'Dangerous characters must be unicode-escaped');
  assert.ok(serialized.includes('\\u003cscript\\u003e'));
});
