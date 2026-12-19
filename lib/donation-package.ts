import type { Site } from './model';

export const DEFAULT_PACKAGES: NonNullable<Site['settings']['packages']> = [
  {
    id: 'memorial',
    name: 'Memorial Donation',
    type: 'Loving Tribute',
    description: 'Honor departed loved ones with a blessing of meals, education, and elder care.',
    amount: 500000,
    active: true
  },
  {
    id: 'birthday',
    name: 'Birthday Celebration',
    type: 'Celebration & Joy',
    description: 'Celebrate special birthdays with resident children and elders with treats & gifts.',
    amount: 300000,
    active: true
  },
  {
    id: 'prayer',
    name: 'Prayer Donation',
    type: 'Blessings & Peace',
    description: 'Offer heartfelt prayers of gratitude, healing, protection, and family wellness.',
    amount: 150000,
    active: true
  },
  {
    id: 'christmas-appeal',
    name: 'Christmas gifts and meals',
    type: 'Christmas Appeal',
    description: 'Help provide new clothes, sweets and a Christmas meal for children and elders.',
    amount: 250000,
    active: true
  },
  {
    id: 'festival',
    name: 'Festival Donation',
    type: 'Festive Joy',
    description: 'Bring festive cheer for Pongal, Christmas and New Year with sweets and clothes.',
    amount: 250000,
    active: true
  },
  {
    id: 'full-child-care',
    name: 'Full Children Take Caring',
    type: 'Comprehensive Care',
    description: 'Provide complete 24/7 residential shelter, food, clothing, education, and healthcare for a child.',
    amount: 1200000,
    active: true
  },
  {
    id: 'education',
    name: 'Education Donation',
    type: 'Education & Future',
    description: 'Support school fees, notebooks, stationery, uniforms, and evening tutoring for bright students.',
    amount: 400000,
    active: true
  },
  {
    id: 'welfare',
    name: 'Welfare Donation',
    type: 'Community Relief',
    description: 'Support elderly residents, women in need, and emergency community relief.',
    amount: 200000,
    active: true
  },
  {
    id: 'health-support',
    name: 'Health Support',
    type: 'Medical & Healthcare Aid',
    description: 'Cover doctor checkups, prescription medicines, emergency healthcare, and nutritional care.',
    amount: 350000,
    active: true
  },
  {
    id: 'one-day-lunch',
    name: 'For One Day Lunch',
    type: 'Daily Midday Feast',
    description: 'Sponsor a wholesome midday lunch for all resident children and elders for an entire day.',
    amount: 500000,
    active: true
  }
];

export interface PackageCustomConfig {
  presets: string[];
  noteLabel: string;
  notePlaceholder: string;
  badge: string;
}

export const PACKAGE_BACKGROUND_IMAGES: Record<string, string> = {
  'memorial': '/media/legacy/img-img-about.png',
  'birthday': '/media/legacy/img-banner-10.jpg',
  'prayer': '/media/legacy/img-banner-9.jpg',
  'christmas-appeal': '/media/legacy/img-img-event2.jpg',
  'festival': '/media/legacy/img-banner-12.jpg',
  'full-child-care': '/media/legacy/img-img-home.png',
  'education': '/media/legacy/img-banner-4.jpg',
  'welfare': '/media/legacy/img-gallery-g43.jpg',
  'health-support': '/media/legacy/img-gallery-g20.jpg',
  'one-day-lunch': '/media/legacy/img-gallery-g2.jpg'
};

export const PACKAGE_CUSTOM_CONFIG: Record<string, PackageCustomConfig> = {
  'memorial': {
    presets: ['2500', '5000', '10000'],
    noteLabel: 'In Loving Memory of (Name of Departed Soul)',
    notePlaceholder: 'e.g. Late Shri S. Ramasamy',
    badge: 'Loving Tribute'
  },
  'birthday': {
    presets: ['1500', '3000', '5000'],
    noteLabel: 'Birthday Celebrant Name & Date (Optional)',
    notePlaceholder: 'e.g. Aarav, 15th November',
    badge: 'Birthday Celebration'
  },
  'prayer': {
    presets: ['1000', '1500', '2500'],
    noteLabel: 'Prayer Intention / Family Name (Optional)',
    notePlaceholder: 'e.g. Good health and peace for our family',
    badge: 'Prayers & Blessings'
  },
  'christmas-appeal': {
    presets: ['1500', '2500', '5000'],
    noteLabel: 'Christmas greeting / Family Note (Optional)',
    notePlaceholder: 'e.g. Merry Christmas from our family',
    badge: 'Christmas Appeal'
  },
  'festival': {
    presets: ['1500', '2500', '5000'],
    noteLabel: 'Festival Occasion / Greetings (Optional)',
    notePlaceholder: 'e.g. Deepavali / Pongal festive sweets',
    badge: 'Festive Joy'
  },
  'full-child-care': {
    presets: ['6000', '12000', '25000'],
    noteLabel: 'Child Care Sponsorship Note (Optional)',
    notePlaceholder: 'e.g. Sponsoring a resident child term care',
    badge: 'Full Child Care'
  },
  'education': {
    presets: ['2000', '4000', '8000'],
    noteLabel: 'Student Education Note (Optional)',
    notePlaceholder: 'e.g. School books, uniforms and tuition fund',
    badge: 'Education Support'
  },
  'welfare': {
    presets: ['1000', '2000', '5000'],
    noteLabel: 'Welfare / Community Outreach Note (Optional)',
    notePlaceholder: 'e.g. Senior citizen welfare and essential care',
    badge: 'Community Welfare'
  },
  'health-support': {
    presets: ['1500', '3500', '7000'],
    noteLabel: 'Medical Aid Note (Optional)',
    notePlaceholder: 'e.g. Medicines and monthly medical checkups',
    badge: 'Health Support'
  },
  'one-day-lunch': {
    presets: ['3000', '5000', '10000'],
    noteLabel: 'Preferred Meal Date & Occasion (Optional)',
    notePlaceholder: 'e.g. 25th October, Family celebration meals',
    badge: 'One Day Midday Feast'
  }
};

export function resolveDonationPackage(packages: Site['settings']['packages'], id: string | undefined, amount: number) {
  if (!id) return null;
  const pack = packages.find(item => item.id === id && item.active);
  if (!pack || pack.amount !== amount) throw new Error('This package has changed. Refresh the page and select it again.');
  return { id: pack.id, name: pack.name, type: pack.type, amount: pack.amount };
}
