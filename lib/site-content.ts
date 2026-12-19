import type { Page, Site } from './model';
import { DEFAULT_PACKAGES } from './donation-package.ts';
import { removeBrandedMedia } from './removed-media.ts';
import { diversifyHeroPhotos } from './hero-photos.ts';
import { withOfficeMap } from './location-maps.ts';

export function homeSlides(page: Page): NonNullable<Page['heroSlides']> {
  if (page.heroSlides !== undefined) return page.heroSlides;
  const photos = [{ image: page.heroImage, alt: page.heroAlt }, ...page.sections
    .filter(s => s.type === 'split' && s.image)
    .map(s => ({ image: s.image, alt: s.imageAlt }))];
  return photos.filter((p, i) => p.image && photos.findIndex(x => x.image === p.image) === i)
    .slice(0, 3).map(photo => ({ ...photo, title: '', summary: '', video: '' }));
}

// Apply to existing database content as well as new installs, without destroying
// historical content. Empty report pages return once documents are published.
export function prepareSite(site: Site, draft = false): Site {
  site = diversifyHeroPhotos(removeBrandedMedia(site));
  // Older publications still store the page under the source of the permanent redirect.
  const tuticorinPath = '/hill-charity-in-tuticorn';
  const useLegacyPage = !draft && !site.pages.some(page => page.path === tuticorinPath);
  // Adapt stored campaigns without changing past orders or published records.
  const packages = site.settings.packages?.length ? site.settings.packages : DEFAULT_PACKAGES;
  const christmas = DEFAULT_PACKAGES.find(pack => pack.id === 'christmas-appeal')!;
  const hasChristmas = packages.some(pack => pack.id === christmas.id);
  const hidden = new Set(site.pages.filter(p => p.path === '/press' ||
    (!draft && p.hidden) ||
    (!draft && ['/news', '/annual'].includes(p.path) && !p.sections.some(s => s.links.length || s.images.length)))
    .map(p => p.path));
  const visibleLink = (href: string) => !hidden.has(href.split(/[?#]/)[0]) && !/instamojo/i.test(href);
  return { ...site, settings: { ...site.settings,
    theme: site.settings.theme || 'blue',
    packages: packages.filter(pack => !hasChristmas || pack.id !== 'diwali-appeal').map(pack => {
      if (pack.id === 'diwali-appeal') return { ...pack, id: christmas.id, name: christmas.name, type: christmas.type, description: christmas.description };
      if (pack.id === 'festival') return { ...pack, description: pack.description.replace(/Diwali, /gi, '') };
      return pack;
    }),
    alumni: site.settings.alumni || [],
    locations: (site.settings.locations ?? [
      {id:'head-office', name:'Thoothukudi (Head office)', description:'Our head office in Thoothukudi.', address:site.settings.address},
      {id:'regional-office', name:'Tirunelveli (Regional office)', description:'Our regional office in Tirunelveli.', address:site.settings.regionalAddress}
    ].filter(location => location.address)).map(withOfficeMap),
    logo: site.settings.logo === '/media/legacy/hill-charity-logo.svg' ? '/media/legacy/img-logo-logo.png' : site.settings.logo,
    navigation: site.settings.navigation.filter(n => visibleLink(n.href)).map(n => ({ ...n, children: n.children.filter(c => visibleLink(c.href)) }))
  }, pages: site.pages.filter(p => !hidden.has(p.path)).map(p => ({ ...p,
    ...(useLegacyPage && p.path === '/nesakarangal-charity-in-tuticorin' ? { path: tuticorinPath } : {}),
    ...(p.path === '/donate' ? { description: p.description.replace(/via secure Razorpay checkout/gi, 'by UPI or bank transfer') } : {}),
    ...(p.path === '/' ? { heroSlides: homeSlides(p) } : {}),
    sections: p.sections.map(section => {
      const s = p.path === '/donate' && section.id === 'sponsorship' && section.type === 'text' ? {
        ...section, type: 'sponsorship' as const, eyebrow: 'CHILD SPONSORSHIP',
        title: 'Be part of a child’s everyday care.',
        text: 'Help a child grow up with regular meals, a place to live, and the chance to learn. Choose how many children you would like to support.',
        image: '/media/legacy/img-gallery-g18.jpg', imageAlt: 'Children together at Hill Charity'
      } : section;
      return { ...s, links: s.links.filter(l => visibleLink(l.href)),
      ...(!visibleLink(s.buttonHref) ? { buttonHref: '', buttonLabel: '' } : {})
    }; }).filter(s => !(s.type === 'links' && !s.text.trim() && !s.links.length && !s.images.length && !s.buttonLabel))
  })) };
}
