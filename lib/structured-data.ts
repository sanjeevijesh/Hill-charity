import type { Page, Site } from './model.ts';
import { buildFaq, FAQ_DESCRIPTION, FAQ_TITLE } from './faq.ts';

export function generatePageStructuredData(page: Page, site: Site, origin: string) {
  const base = origin.replace(/\/$/, '');
  const url = `${base}${page.path === '/' ? '' : page.path}`;
  const s = site.settings;

  const organization = {
    '@type': ['Organization', 'NGO', 'NonprofitOrganization'],
    '@id': `${base}/#organization`,
    name: s.name || 'Hill Charity',
    legalName: s.legalName || "Hill Organisation for People's Education",
    url: `${base}/`,
    logo: {
      '@type': 'ImageObject',
      url: new URL(s.logo,base).href,
      caption: s.name || 'Hill Charity'
    },
    image: new URL(s.logo,base).href,
    email: s.email,
    telephone: s.phones,
    address: [
      {
        '@type': 'PostalAddress',
        streetAddress: '42N, Bryant Nagar 1st Street (East)',
        addressLocality: 'Thoothukudi',
        postalCode: '628008',
        addressRegion: 'Tamil Nadu',
        addressCountry: 'IN'
      },
      {
        '@type': 'PostalAddress',
        streetAddress: '11/62, Perumalpuram 5th Street',
        addressLocality: 'Tirunelveli',
        addressRegion: 'Tamil Nadu',
        addressCountry: 'IN'
      }
    ],
    areaServed: [
      { '@type': 'AdministrativeArea', name: 'Thoothukudi' },
      { '@type': 'AdministrativeArea', name: 'Tirunelveli' },
      { '@type': 'AdministrativeArea', name: 'Tamil Nadu' },
      { '@type': 'Country', name: 'India' }
    ],
    knowsAbout: [
      'Child Residential Care',
      'Abandoned Girl Child Education',
      'Elderly Destitute Shelter',
      'Rural Child Development Centres',
      'Women Skill Development & Empowerment',
      'Hunger Relief & Surplus Food Redistribution',
      'Disaster Relief Operations'
    ],
    sameAs: s.social.map(soc => soc.href).filter(Boolean)
  };

  const website = {
    '@type': 'WebSite',
    '@id': `${base}/#website`,
    url: `${base}/`,
    name: s.name || 'Hill Charity',
    description: s.footerText || 'Supporting children, women, and elderly people through education, shelter, and care in Tamil Nadu.',
    publisher: { '@id': `${base}/#organization` }
  };

  const breadcrumbs = page.path === '/' ? null : {
    '@type': 'BreadcrumbList',
    '@id': `${url}#breadcrumb`,
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: `${base}/`
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: page.navLabel || page.title,
        item: url
      }
    ]
  };

  const graph: Record<string, unknown>[] = [organization, website];
  if (breadcrumbs) graph.push(breadcrumbs);

  // Route-specific schemas
  if (page.path === '/faq') {
    const faqEntries = buildFaq(site);
    graph.push({
      '@type': 'FAQPage',
      '@id': `${url}#faqpage`,
      url,
      name: FAQ_TITLE,
      description: FAQ_DESCRIPTION,
      isPartOf: { '@id': `${base}/#website` },
      breadcrumb: { '@id': `${url}#breadcrumb` },
      mainEntity: faqEntries.map(e => ({
        '@type': 'Question',
        name: e.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `${e.answer} ${e.relatedLinks.map(l => `${l.label}: ${base}${l.href}`).join(' ')}`
        }
      }))
    });
  } else if (page.path === '/contact') {
    graph.push({
      '@type': 'ContactPage',
      '@id': `${url}#contactpage`,
      url,
      name: page.title,
      description: page.description,
      mainEntity: { '@id': `${base}/#organization` }
    });
  } else if (page.path === '/donate') {
    graph.push({
      '@type': 'DonateAction',
      '@id': `${url}#donateaction`,
      agent: { '@id': `${base}/#organization` },
      recipient: { '@id': `${base}/#organization` },
      name: 'Donate to Hill Charity',
      description: 'Online donation support for children, elders, and welfare in Tamil Nadu',
      priceCurrency: 'INR',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${url}?amount={amount}`,
        inLanguage: 'en-IN',
        actionPlatform: [
          'http://schema.org/DesktopWebPlatform',
          'http://schema.org/MobileWebPlatform'
        ]
      }
    });
  } else if (page.path === '/charitable-trust-in-tuticorin') {
    graph.push({
      '@type': 'AboutPage',
      '@id': `${url}#aboutpage`,
      url,
      name: page.title,
      description: page.description,
      mainEntity: { '@id': `${base}/#organization` }
    });
  } else if (page.path === '/alumni' && s.alumni && s.alumni.length > 0) {
    graph.push({
      '@type': 'ItemList',
      '@id': `${url}#alumnilist`,
      name: 'Hill Charity Alumni and Success Stories',
      description: 'Stories of students and individuals supported by Hill Charity',
      itemListElement: s.alumni.map((story, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'Person',
          name: story.name,
          jobTitle: story.role,
          description: story.achievement,
          alumniOf: { '@id': `${base}/#organization` },
          image: story.image ? new URL(story.image,base).href : undefined
        }
      }))
    });
  } else if (page.kind === 'event' && page.eventDate) {
    graph.push({
      '@type': 'Event',
      '@id': `${url}#event`,
      name: page.title,
      description: page.heroSummary || page.description,
      startDate: page.eventDate,
      organizer: { '@id': `${base}/#organization` },
      image: page.heroImage ? new URL(page.heroImage,base).href : undefined
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph
  };
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}
