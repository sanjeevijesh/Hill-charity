import { z } from 'zod';
import { videoEmbed } from './hero-media.ts';
import { validGoogleMapsUrl, validGoogleEmbedUrl } from './location-maps.ts';

export const internalPath = z.string().max(160).refine(v => v === '/' || /^\/(?!edit(?:\/|$)|api(?:\/|$)|media(?:\/|$)|_next(?:\/|$))[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*$/.test(v), 'Use a lowercase page URL, such as /our-story.');
function secureUrl(value:string){try{const url=new URL(value);return url.protocol==='https:'&&!!url.hostname&&!url.username&&!url.password&&!/[\s\\\u0000-\u001f\u007f]/.test(value);}catch{return false;}}
export const safeLink = z.string().max(2048).refine(v => v === '' || /^\/(?!\/)[^\s\\\u0000-\u001f\u007f]*$/.test(v) || secureUrl(v) || /^mailto:[^\s\u0000-\u001f\u007f]+$/.test(v) || /^tel:[+\d\s()-]+$/.test(v), 'Use a local URL or a secure https link.');
export const safeImage = z.string().max(2048).refine(v => v === '' || /^\/media\/(?:legacy|uploads)\/[a-zA-Z0-9_.-]+$/.test(v) || secureUrl(v), 'Select an image from the library.');
const short = z.string().max(250);
export const REQUIRED_PATHS = ['/', '/donate', '/contact', '/volunteer', '/causes', '/gallery', '/individual', '/corporate', '/privacy', '/terms', '/refund-policy'];
export const heroSlideSchema = z.object({
  image: safeImage.refine(Boolean, 'Choose a slide image.'), alt: short,
  title: short.default(''), summary: z.string().max(500).default(''),
  video: z.string().max(2048).refine(v => v === '' || videoEmbed(v) !== null, 'Use a YouTube or Vimeo video URL.').default('')
});
export const imageSchema = z.object({ src: safeImage, alt: short, caption: short.default('') });
export const sectionSchema = z.object({
  id: z.string().min(1).max(100),
  type: z.enum(['text', 'split', 'highlights', 'programmes', 'gallery', 'donation', 'sponsorship', 'contact', 'volunteer', 'corporate', 'updates', 'reports', 'links']),
  eyebrow: short.default(''), title: short, text: z.string().max(30000).default(''),
  image: safeImage.default(''), imageAlt: short.default(''),
  buttonLabel: short.default(''), buttonHref: safeLink.default(''),
  images: z.array(imageSchema).max(500).default([]),
  links: z.array(z.object({ label: short, href: safeLink })).max(300).default([])
});
export const alumniStorySchema = z.object({
  id: z.string().min(1).max(100).regex(/^[a-zA-Z0-9_-]+$/),
  name: z.string().min(1).max(250),
  role: z.string().max(250).default(''),
  achievement: z.string().max(1000).default(''),
  year: z.string().max(50).default(''),
  image: safeImage.default(''),
  imageAlt: z.string().max(250).default(''),
});
export const pageSchema = z.object({
  path: internalPath, title: short.min(1), navLabel: short,
  kind: z.enum(['home', 'programme', 'page', 'gallery', 'donate', 'contact', 'event']),
  description: z.string().max(500), heroTitle: short, heroSummary: z.string().max(1500),
  heroImage: safeImage, heroAlt: short, eyebrow: short,
  heroSlides: z.array(heroSlideSchema).max(12).optional(),
  eventDate: z.string().max(30).refine(v=>v===''||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v),'Choose a valid event date.').default(''),
  sourceUrl: safeLink.default(''), sections: z.array(sectionSchema).max(100),
  hidden: z.boolean().default(false)
});
export const locationSchema = z.object({
  id: z.string().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/), name: short.min(1), description: z.string().max(500),
  address: z.string().min(1).max(1000),
  googleMapsUrl: z.string().max(2048).refine(validGoogleMapsUrl,'Use a Google Maps place or share link.').optional(),
  googleMapsEmbedUrl: z.string().max(4096).refine(validGoogleEmbedUrl,'Use a Google Maps embed URL.').optional(),
  googlePlaceId: z.string().max(250).regex(/^[a-zA-Z0-9_-]*$/,'Use a valid Google Place ID.').optional()
});
export const donationPackageSchema = z.object({
  id: z.string().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/), name: short.min(1), type: z.string().min(1).max(100),
  description: z.string().max(500).default(''), amount: z.number().int().min(100).max(100000000), active: z.boolean()
});
const navItem = z.object({ label: short, href: safeLink, children: z.array(z.object({ label: short, href: safeLink })).max(40).default([]) });
export const siteSchema = z.object({
  settings: z.object({
    name: short, legalName: short, tagline: short, logo: safeImage,
    theme: z.enum(['warm', 'blue']).default('blue'),
    locations: z.array(locationSchema).max(30).optional(),
    packages: z.array(donationPackageSchema).max(100).default([]),
    alumni: z.array(alumniStorySchema).max(200).default([]),
    email: z.email(), phones: z.array(z.string().max(30)).min(1).max(5),
    address: z.string().max(1000), regionalAddress: z.string().max(1000), registration: short,
    footerText: z.string().max(1500), donateLabel: short, volunteerLabel: short,
    homePrimaryLabel: short, homePrimaryHref: safeLink, homeSecondaryLabel: short, homeSecondaryHref: safeLink,
    programmeLabel: short, supportTitle: short, supportText: z.string().max(1000),
    copy: z.record(z.string().max(100), z.string().max(1000)).optional(),
    social: z.array(z.object({ label: short, href: safeLink })).max(15),
    navigation: z.array(navItem).max(15)
  }),
  pages: z.array(pageSchema).min(1).max(200),
  media: z.array(imageSchema.extend({ name: short, source: safeLink.default('') })).max(1500)
}).superRefine((site, ctx) => {
  for (const key of ['locations', 'packages', 'alumni'] as const) {
    const ids = (site.settings[key] || []).map(item => item.id);
    if (new Set(ids).size !== ids.length) ctx.addIssue({code:'custom', message:`Duplicate ${key} identifiers.`, path:['settings',key]});
  }
  const paths = site.pages.map(p => p.path);
  for (const required of REQUIRED_PATHS) if (!paths.includes(required)) ctx.addIssue({ code: 'custom', message: `The ${required} page is required.`, path: ['pages'] });
  if (new Set(paths).size !== paths.length) ctx.addIssue({ code: 'custom', message: 'Page URLs must be unique.', path: ['pages'] });
  for (const page of site.pages) {
    if (new Set(page.sections.map(s => s.id)).size !== page.sections.length) ctx.addIssue({ code: 'custom', message: 'Section IDs must be unique.', path: ['pages'] });
  }
});
export type Site = z.infer<typeof siteSchema>;
export type Page = z.infer<typeof pageSchema>;
export type Section = z.infer<typeof sectionSchema>;
export type AlumniStory = z.infer<typeof alumniStorySchema>;
export type SiteEnvelope = { site: Site; version: number; publishedAt: string | null };
export const DEFAULT_COPY = {
  charityQuote: 'அறம் செய விரும்பு', charityQuoteAuthor: 'Avvaiyar',
  contactStrip: 'Care. Dignity. A brighter tomorrow.',
  heroImageLabel: 'HILL ORGANISATION', heroImageCaption: 'For people. For possibility.',
  heroSticker: 'Rooted in care.\nGrowing with hope.',
  donationEyebrow: 'A LITTLE GENEROSITY GOES A LONG WAY',
  donationNote: 'Food. Shelter. Education.\nCare that continues, with your support.',
  volunteerEyebrow: 'BE PART OF SOMETHING GOOD',
  footerWorkTitle: 'Our work', footerAboutTitle: 'Get to know us', footerContactTitle: 'Let’s stay connected',
  allProgrammes: 'View all programmes', galleryEyebrow: 'OUR PHOTO JOURNAL'
};
