import names from '../data/removed-branded-images.json' with { type: 'json' };
import type { Site } from './model';

const removed = new Set(names.map(name => `/media/legacy/${name}`));
export function removeBrandedMedia(site: Site): Site {
  const replacement = '/media/legacy/img-img-about.png';
  return {
    ...site,
    settings: { ...site.settings, alumni: site.settings.alumni?.map(person => ({
      ...person, image: removed.has(person.image) ? replacement : person.image
    })) },
    media: site.media.filter(image => !removed.has(image.src)),
    pages: site.pages.map(page => ({
      ...page,
      heroImage: removed.has(page.heroImage) ? replacement : page.heroImage,
      heroSlides: page.heroSlides?.filter(slide => !removed.has(slide.image)),
      sections: page.sections.map(section => ({
        ...section,
        image: removed.has(section.image) ? replacement : section.image,
        images: section.images.filter(image => !removed.has(image.src))
      }))
    }))
  };
}
