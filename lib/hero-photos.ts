import type { Site } from './model';

// Replace shared legacy placeholders only; an editor's custom selection wins.
const choices: Record<string,[string,string]> = {
  '/charitable-trust-in-tuticorin':['g9','Hill Charity founders together'],
  '/women':['g47','Women gathered together at Hill Charity'],
  '/child':['g63','Children attending a learning session'],
  '/abandoned':['g13','Children together at the children’s home'],
  '/aged':['g32','Elders and carers together at Hill Charity'],
  '/causes':['g21','Children, elders, and volunteers together'],
  '/gallery':['g14','A community celebration at Hill Charity'],
  '/events':['g37','Participants at a community event'],
  '/awareness':['g61','An awareness session with students'],
  '/disaster':['g43','Distribution of support in the community'],
  '/feed':['g20','Children smiling on the steps at Hill Charity'],
  '/volunteer':['g49','A circle of helping hands'],
  '/individual':['g8','A volunteer sharing food with a child'],
  '/corporate':['g55','Supporters meeting children at Hill Charity'],
  '/impact':['g36','Children and supporters at a community gathering'],
  '/contact':['g22','The Hill Charity community together'],
  '/alumni':['g28','Young people gathered at Hill Charity'],
  '/annual':['g51','Hill Charity community gathering'],
  '/news':['g27','A community programme at Hill Charity'],
};
const shared=new Set(['img-img-about.png','img-img-slider8.jpg','img-img-slider2.png','img-img-cause3.png','img-img-cause4.png','img-img-cause5.png','img-img-cause6.png','img-img-cause7.png','img-gallery-g9.jpg','img-gallery-g18.jpg'].map(name=>`/media/legacy/${name}`));
export function diversifyHeroPhotos(site:Site):Site {
  return {...site,pages:site.pages.map(page=>{
    const choice=choices[page.path];
    // Use the restored photo only for the original Contact Us hero.
    if (page.path === '/contact' && (shared.has(page.heroImage) || page.heroImage === '/media/legacy/img-gallery-g22.jpg')) {
      return { ...page, heroImage: '/media/legacy/contact-community.webp', heroAlt: choices['/contact'][1] };
    }
    if(!choice||!shared.has(page.heroImage))return page;
    return {...page,heroImage:`/media/legacy/img-gallery-${choice[0]}.jpg`,heroAlt:choice[1]};
  })};
}
