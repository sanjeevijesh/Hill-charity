import type { Metadata } from 'next';
import type { Page } from './model.ts';
import { FAQ_DESCRIPTION } from './faq.ts';

export const GLOBAL_SEO_KEYWORDS: string[] = [
  'Hill Charity',
  'Hill Organisation for Peoples Education',
  'NGO in Tuticorin',
  'NGO in Thoothukudi',
  'charitable trust in Tuticorin',
  'childrens home in Tuticorin',
  'orphanage in Tuticorin',
  'old age home in Tuticorin',
  'donate to charity Tamil Nadu',
  'child sponsorship India',
  'elderly shelter South India',
  'non profit organization Tamil Nadu'
];

export const ROUTE_SPECIFIC_KEYWORDS: Record<string, string[]> = {
  '/': [
    'Hill Charity',
    'best NGO in Tuticorin',
    'charitable trust in Thoothukudi',
    'children home Tamil Nadu',
    'elderly home South India',
    'donate online NGO India'
  ],
  '/donate': [
    'donate to orphanage Tuticorin',
    'sponsor a meal Tamil Nadu',
    'one day lunch donation charity',
    'birthday donation for orphans',
    'memorial charity donation India',
    'UPI and bank transfer donations',
    'child education fund donate'
  ],
  '/abandoned': [
    'abandoned girl children home',
    'childrens home Tuticorin',
    'orphan girls shelter Tamil Nadu',
    'residential child care Thoothukudi',
    'girl child protection NGO'
  ],
  '/aged': [
    'old age home Tuticorin',
    'home for the aged Thoothukudi',
    'destitute elderly women shelter',
    'senior citizen care home Tamil Nadu',
    'free old age home South India'
  ],
  '/child': [
    'child development centres Tamil Nadu',
    'rural evening tuition centres',
    'after school tutoring for poor students',
    'village child education Thoothukudi',
    'child welfare schemes'
  ],
  '/women': [
    'women empowerment NGO Tamil Nadu',
    'tailoring training for rural women',
    'self reliance programmes women',
    'skill development rural Tamil Nadu',
    'women rights awareness'
  ],
  '/feed': [
    'feed the hungry Tuticorin',
    'food surplus redistribution Tirunelveli',
    'free meal distribution poor',
    'hunger relief NGO Tamil Nadu',
    'annadhanam donation charity'
  ],
  '/disaster': [
    'disaster relief NGO Tamil Nadu',
    'flood relief Tuticorin',
    'emergency relief distribution',
    'cyclone aid South India',
    'community relief volunteers'
  ],
  '/awareness': [
    'child rights awareness programmes',
    'prevention of child marriage workshops',
    'menstrual hygiene awareness Tamil Nadu',
    'school health awareness Thoothukudi'
  ],
  '/volunteer': [
    'volunteer in NGO Tuticorin',
    'social work volunteering Tamil Nadu',
    'teach rural students volunteer',
    'elder care volunteer South India',
    'college student internship NGO'
  ],
  '/corporate': [
    'CSR partnerships Tamil Nadu',
    'corporate social responsibility NGO Tuticorin',
    'company charity donation 80G',
    'CSR child education project',
    'corporate elder care support'
  ],
  '/alumni': [
    'Hill Charity alumni stories',
    'orphanage success stories Tamil Nadu',
    'charity education impact',
    'BSc nursing scholarship beneficiary',
    'engineering diploma sponsorship success'
  ],
  '/contact': [
    'Hill Charity contact number',
    'Hill Charity Bryant Nagar Thoothukudi address',
    'Hill Charity Tirunelveli office',
    'NGO phone number Tuticorin'
  ],
  '/faq': [
    'Hill Charity FAQ',
    'how to donate to Hill Charity',
    'is Hill Charity registered',
    'online donation receipt download',
    'child sponsorship enquiry'
  ]
};

export function getPageKeywords(path: string): string[] {
  const specific = ROUTE_SPECIFIC_KEYWORDS[path] || [];
  return Array.from(new Set([...specific, ...GLOBAL_SEO_KEYWORDS.slice(0, 6)]));
}

export function buildPageMetadata(page: Page, siteUrl?: string): Metadata {
  const base = (siteUrl || process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
  const url = `${base}${page.path === '/' ? '' : page.path}`;
  const isFaq = page.path === '/faq';
  const pageDesc = isFaq ? FAQ_DESCRIPTION : page.description;
  const keywords = getPageKeywords(page.path);
  const heroImage = page.heroImage || '/media/legacy/img-img-slider2.png';
  const absoluteImageUrl = heroImage.startsWith('http') ? heroImage : `${base}${heroImage}`;

  const socialTitle = page.path === '/'
    ? 'Hill Charity | Supporting Children, Women & Elders in Tamil Nadu'
    : isFaq
    ? 'Frequently Asked Questions | Hill Charity'
    : `${page.title} | Hill Charity`;

  return {
    title: socialTitle,
    description: pageDesc,
    keywords,
    alternates: {
      canonical: page.path
    },
    openGraph: {
      title: socialTitle,
      description: pageDesc,
      url,
      siteName: 'Hill Charity',
      locale: 'en_IN',
      type: 'website',
      images: [
        {
          url: absoluteImageUrl,
          alt: page.heroAlt || socialTitle,
          width: 1200,
          height: 630
        }
      ]
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description: pageDesc,
      images: [absoluteImageUrl]
    },
    robots: {
      index: !page.hidden,
      follow: !page.hidden,
      googleBot: {
        index: !page.hidden,
        follow: !page.hidden,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1
      }
    }
  };
}
