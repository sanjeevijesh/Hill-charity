import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, scryptSync } from 'node:crypto';
import { hashToken, sameOrigin, sessionCookieOptions, SESSION_MAX_AGE_SECONDS, timingSafeEqualStrings, validSignature, verifyPassword } from '../lib/security.ts';
import { internalPath, safeLink, siteSchema } from '../lib/model.ts';
import { readFileSync } from 'node:fs';
import {readJson,readBytes,RequestError} from '../lib/request.ts';
import { videoEmbed } from '../lib/hero-media.ts';
import { homeSlides, prepareSite } from '../lib/site-content.ts';
import { inquirySchema, matchingInquiry, inquiryMailLines } from '../lib/inquiry-model.ts';

test('administrator password hashes reject wrong and malformed credentials',()=>{
  const salt='test-only-salt';const hash=`scrypt:${salt}:${scryptSync('correct-test-password',salt,64).toString('hex')}`;
  assert.equal(verifyPassword('correct-test-password',hash),true);
  assert.equal(verifyPassword('wrong',hash),false);
  assert.equal(verifyPassword('x','scrypt:bad:00'),false);
  assert.equal(verifyPassword('x'.repeat(300),hash),false);
});
test('mutations require an allowed browser origin',()=>{
  assert.equal(sameOrigin(new Request('http://localhost:3000/api/admin/content',{headers:{origin:'http://localhost:3000'}})),true);
  assert.equal(sameOrigin(new Request('http://localhost:3000/api/admin/content',{headers:{origin:'http://127.0.0.1:3000'}})),true);
  assert.equal(sameOrigin(new Request('http://localhost:3000/api/admin/content',{headers:{origin:'https://attacker.example'}})),false);
  assert.equal(sameOrigin(new Request('http://localhost:3000/api/admin/content')),false);
});
test('development permits the active loopback port while production keeps configured origins',()=>{
  const previousMode=process.env.NODE_ENV,previousUrl=process.env.SITE_URL;
  try {
    process.env.SITE_URL='http://localhost:3000';
    process.env.NODE_ENV='development';
    const request=(origin:string,url='http://localhost:3001/api/donations/order')=>new Request(url,{headers:{origin}});
    assert.equal(sameOrigin(request('http://localhost:3001')),true);
    assert.equal(sameOrigin(request('http://127.0.0.1:3001')),true);
    assert.equal(sameOrigin(request('http://[::1]:3001')),true);
    assert.equal(sameOrigin(request('http://localhost:3002')),false);
    assert.equal(sameOrigin(request('https://attacker.example')),false);
    assert.equal(sameOrigin(request('https://localhost:3001')),false);
    assert.equal(sameOrigin(request('http://localhost:3001','http://attacker.example:3001/api/donations/order')),false);
    process.env.SITE_URL='https://hillcharity.com';
    assert.equal(sameOrigin(request('http://localhost:3001')),false);
    process.env.SITE_URL='http://localhost:3000';
    process.env.NODE_ENV='production';
    assert.equal(sameOrigin(request('http://localhost:3001')),false);
    assert.equal(sameOrigin(request('http://localhost:3000')),true);
  } finally {
    if(previousMode===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=previousMode;
    if(previousUrl===undefined)delete process.env.SITE_URL;else process.env.SITE_URL=previousUrl;
  }
});
test('content cannot inject executable or protocol-relative links',()=>{
  for(const bad of ['javascript:alert(1)','data:text/html,test','//evil.example','http://insecure.example','/\\evil.example']) assert.equal(safeLink.safeParse(bad).success,false,bad);
  for(const good of ['/contact','/donate?amount=500','https://example.org/report.pdf','mailto:test@example.org','tel:+919944704699']) assert.equal(safeLink.safeParse(good).success,true,good);
});
test('custom pages cannot occupy private or infrastructure routes',()=>{
  for(const bad of ['/edit/admin','/api/admin/content','/media/uploads/file','/_next/static']) assert.equal(internalPath.safeParse(bad).success,false,bad);
  assert.equal(internalPath.safeParse('/community-story').success,true);
});
test('migration seed is valid and preserves every inventoried page',()=>{
  const site=siteSchema.parse(JSON.parse(readFileSync('data/seed.json','utf8')));
  const inventory=JSON.parse(readFileSync('data/legacy-inventory.json','utf8'));
  for(const page of inventory.pages) assert.ok(site.pages.some(p=>p.path===page.route),page.route);
  const available=new Set(inventory.assets.filter((a:{status:number})=>a.status===200).map((a:{local:string})=>a.local));
  for(const route of ['/gallery','/events']) {
    const migrated=site.pages.find(p=>p.path===route)!.sections[0].images.map(i=>i.src);
    for(const image of inventory.pages.find((p:{route:string})=>p.route===route).images) {
      if(available.has(image.local)&&!image.local.endsWith('img-logo-logo.png')&&!image.local.endsWith('img-whatsapp.png'))assert.ok(migrated.includes(image.local),image.local);
    }
  }
  const duplicate=structuredClone(site);duplicate.pages.push(duplicate.pages[0]);assert.equal(siteSchema.safeParse(duplicate).success,false);
  const noHome=structuredClone(site);noHome.pages=noHome.pages.filter(p=>p.path!=='/');assert.equal(siteSchema.safeParse(noHome).success,false);
});
test('session token fingerprints do not expose raw bearer tokens',()=>{
  assert.equal(hashToken('one').length,64);assert.notEqual(hashToken('one'),hashToken('two'));
});
test('payment signatures reject tampering, wrong secrets, and malformed input',()=>{
  const raw='{"event":"payment.captured","amount":50000}';
  const signature=createHmac('sha256','local-test-secret').update(raw).digest('hex');
  assert.equal(validSignature(raw,signature,'local-test-secret'),true);
  assert.equal(validSignature(raw.replace('50000','100'),' '+signature,'local-test-secret'),false);
  assert.equal(validSignature(raw+' ',signature,'local-test-secret'),false);
  assert.equal(validSignature(raw,signature,'wrong-secret'),false);
  assert.equal(validSignature(raw,'00','local-test-secret'),false);
});
test('chunked and understated request bodies cannot bypass byte limits',async()=>{
  for(const headers of [{},{'content-length':'1'}]){
    const stream=new ReadableStream({start(controller){controller.enqueue(new Uint8Array(6));controller.enqueue(new Uint8Array(6));controller.close();}});
    const request=new Request('http://localhost/api',{method:'POST',headers,body:stream,duplex:'half'} as RequestInit);
    await assert.rejects(()=>readBytes(request,10),(e:unknown)=>e instanceof RequestError&&e.status===413);
  }
});
test('JSON endpoints reject malformed and non-JSON requests',async()=>{
  await assert.rejects(()=>readJson(new Request('http://localhost/api',{method:'POST',headers:{'content-type':'application/json'},body:'{'})),(e:unknown)=>e instanceof RequestError&&e.status===400);
  await assert.rejects(()=>readJson(new Request('http://localhost/api',{method:'POST',body:'hello'})),(e:unknown)=>e instanceof RequestError&&e.status===415);
});
test('page dates and paths are canonical',()=>{
  for(const bad of ['/story/','/story//child','/edit/admin'])assert.equal(internalPath.safeParse(bad).success,false);
  const seed=JSON.parse(readFileSync('data/seed.json','utf8'));seed.pages[0].eventDate='2026-02-31';assert.equal(siteSchema.safeParse(seed).success,false);
});

test('story videos only embed recognised HTTPS providers', () => {
  assert.equal(videoEmbed('https://youtu.be/abcdefghijk'), 'https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=1&rel=0');
  assert.equal(videoEmbed('https://www.youtube.com/watch?v=abcdefghijk'), videoEmbed('https://youtu.be/abcdefghijk'));
  assert.equal(videoEmbed('https://vimeo.com/12345678'), 'https://player.vimeo.com/video/12345678?autoplay=1&dnt=1');
  for (const url of ['javascript:alert(1)', '//youtube.com/watch?v=abcdefghijk', 'http://youtu.be/abcdefghijk', 'https://youtube.com.attacker.test/watch?v=abcdefghijk', 'https://user:pass@youtube.com/watch?v=abcdefghijk', 'https://youtube.com/redirect?q=https://attacker.test', 'https://youtu.be/abcdefghijk/extra']) assert.equal(videoEmbed(url), null, url);
  const seed = JSON.parse(readFileSync('data/seed.json', 'utf8'));
  seed.pages[0].heroSlides = [{ image: '/media/legacy/img-img-slider2.png', alt: 'Children', video: 'https://attacker.test/embed' }];
  assert.equal(siteSchema.safeParse(seed).success, false);
  seed.pages[0].heroSlides[0].video = 'https://youtu.be/abcdefghijk';
  assert.equal(siteSchema.safeParse(seed).success, true);
});

test('legacy Tuticorin content resolves at the redirect destination without changing drafts', () => {
  const site = siteSchema.parse(JSON.parse(readFileSync('data/seed.json', 'utf8')));
  const current = '/hill-charity-in-tuticorn';
  const legacy = '/nesakarangal-charity-in-tuticorin';
  const page = site.pages.find(p => p.path === current)!;
  page.path = legacy;
  assert.ok(prepareSite(site).pages.some(p => p.path === current));
  assert.ok(prepareSite(site, true).pages.some(p => p.path === legacy));
  site.pages.push({ ...page, path: current, hidden: true });
  assert.ok(!prepareSite(site).pages.some(p => p.path === current));
});

test('empty resource pages and press links are absent publicly; draft reports stay editable', () => {
  const seed = siteSchema.parse(JSON.parse(readFileSync('data/seed.json', 'utf8')));
  const publicSite = prepareSite(seed);
  for (const path of ['/press', '/annual', '/news']) {
    assert.ok(!publicSite.pages.some(p => p.path === path));
    assert.ok(!publicSite.settings.navigation.some(n => n.href === path || n.children.some(c => c.href === path)));
  }
  assert.ok(prepareSite(seed, true).pages.some(p => p.path === '/annual'));
  assert.ok(!prepareSite(seed, true).pages.some(p => p.path === '/press'));
  assert.ok(seed.pages.some(p => p.path === '/press'), 'original content is not mutated');
  const annual = seed.pages.find(p => p.path === '/annual')!;
  annual.sections[0].links.push({ label: 'Annual report', href: '/media/uploads/report.pdf' });
  assert.ok(prepareSite(seed).pages.some(p => p.path === '/annual'), 'published reports are retained');
  assert.ok(siteSchema.safeParse(publicSite).success);
});

test('existing homepage photos become slides without replacing saved slide choices', () => {
  const seed = siteSchema.parse(JSON.parse(readFileSync('data/seed.json', 'utf8')));
  const home = seed.pages.find(p => p.path === '/')!;
  assert.equal(homeSlides(home).length, 3);
  assert.equal(homeSlides(home)[0].image, home.heroImage);
  home.heroSlides = [{ image: home.heroImage, alt: 'Chosen photograph', title: 'Custom title', summary: '', video: '' }];
  assert.equal(prepareSite(seed).pages[0].heroSlides?.[0].title, 'Custom title');
  home.heroSlides = [];
  assert.deepEqual(homeSlides(home), []);
});

test('sponsorship enquiries require a bounded whole number of children', () => {
  const request = { requestKey: '64680360-e172-4f38-9fd0-6d399a032ef9', kind: 'sponsorship', name: 'Test Supporter', email: 'supporter@example.test', consent: true };
  for (const children of [undefined, 0, -1, 1.5, 51, '2', NaN]) assert.equal(inquirySchema.safeParse({ ...request, children }).success, false);
  for (const children of [1, 2, 3, 50]) assert.equal(inquirySchema.safeParse({ ...request, children }).success, true);
  assert.equal(inquirySchema.safeParse({ ...request, kind: 'contact', children: 2, message: 'A valid enquiry message.' }).success, false);
  assert.equal(inquirySchema.safeParse({ ...request, kind: 'contact' }).success, false);
  assert.equal(inquirySchema.safeParse({ ...request, children: 1, consent: false }).success, false);
  const parsed = inquirySchema.parse({ ...request, children: 2, amount: 1000, payment: 'paid' });
  assert.ok(!('amount' in parsed) && !('payment' in parsed));
  assert.ok(inquiryMailLines(parsed, 'reference').some(line => line.includes('2 children')));
  assert.equal(matchingInquiry(parsed, { ...parsed }), true);
  assert.equal(matchingInquiry(parsed, { ...parsed, children: 1 }), false);
});

test('existing sponsorship section becomes editable structured support and custom logos are preserved', () => {
  const seed = siteSchema.parse(JSON.parse(readFileSync('data/seed.json', 'utf8')));
  const site = prepareSite(seed, true);
  const section = site.pages.find(p => p.path === '/donate')!.sections.find(s => s.id === 'sponsorship')!;
  assert.equal(section.type, 'sponsorship');
  assert.ok(siteSchema.safeParse(site).success);
  assert.equal(site.settings.logo, '/media/legacy/img-logo-logo.png');
  section.title = 'Our sponsorship programme';
  assert.equal(prepareSite(site, true).pages.find(p => p.path === '/donate')!.sections.find(s => s.id === 'sponsorship')!.title, section.title);
  seed.settings.logo = '/media/uploads/custom-logo.png';
  assert.equal(prepareSite(seed).settings.logo, seed.settings.logo);
  seed.settings.logo = '/media/legacy/hill-charity-logo.svg';
  assert.equal(prepareSite(seed).settings.logo, '/media/legacy/img-logo-logo.png');
  assert.equal(prepareSite(seed, true).settings.logo, '/media/legacy/img-logo-logo.png');
});


test('theme settings default safely and only accept supported palettes', () => {
  const seed = JSON.parse(readFileSync('data/seed.json', 'utf8'));
  delete seed.settings.theme;
  assert.equal(siteSchema.parse(seed).settings.theme, 'blue');
  for (const theme of ['warm', 'blue']) {
    seed.settings.theme = theme;
    assert.equal(prepareSite(siteSchema.parse(seed)).settings.theme, theme);
  }
  seed.settings.theme = 'url(javascript:alert(1))';
  assert.equal(siteSchema.safeParse(seed).success, false);
});

test('alumni stories validate structure, reject duplicates, and sanitize images', () => {
  const seed = JSON.parse(readFileSync('data/seed.json', 'utf8'));
  assert.ok(seed.settings.alumni && seed.settings.alumni.length > 0);
  assert.ok(siteSchema.safeParse(seed).success);

  // Duplicate ID rejection
  const dup = structuredClone(seed);
  dup.settings.alumni.push({ ...dup.settings.alumni[0] });
  assert.equal(siteSchema.safeParse(dup).success, false);

  // Invalid image URL
  const badImage = structuredClone(seed);
  badImage.settings.alumni[0].image = 'javascript:alert(1)';
  assert.equal(siteSchema.safeParse(badImage).success, false);

  // Invalid story ID
  const badId = structuredClone(seed);
  badId.settings.alumni[0].id = 'bad id with spaces';
  assert.equal(siteSchema.safeParse(badId).success, false);
});

test('hidden pages are excluded from public navigation and pages, but preserved in draft', () => {
  const seed = siteSchema.parse(JSON.parse(readFileSync('data/seed.json', 'utf8')));
  const alumni = seed.pages.find(p => p.path === '/alumni')!;
  alumni.hidden = true;

  const publicSite = prepareSite(seed, false);
  assert.ok(!publicSite.pages.some(p => p.path === '/alumni'));
  assert.ok(!publicSite.settings.navigation.some(n => n.href === '/alumni' || n.children.some(c => c.href === '/alumni')));

  const draftSite = prepareSite(seed, true);
  assert.ok(draftSite.pages.some(p => p.path === '/alumni'));
  assert.equal(draftSite.pages.find(p => p.path === '/alumni')?.hidden, true);
});

test('timing-safe string comparison rejects mismatches and accepts identical strings', () => {
  assert.equal(timingSafeEqualStrings('admin_user', 'admin_user'), true);
  assert.equal(timingSafeEqualStrings('admin_user', 'admin_other'), false);
  assert.equal(timingSafeEqualStrings('admin_user', 'admin'), false);
  assert.equal(timingSafeEqualStrings('', ''), true);
  assert.equal(timingSafeEqualStrings('a', ''), false);
});

test('session cookie options enforce secure attributes, strict same-site and 6-hour limit', () => {
  assert.equal(SESSION_MAX_AGE_SECONDS, 6 * 3600);
  const prevNodeEnv = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    const prodOpts = sessionCookieOptions();
    assert.equal(prodOpts.httpOnly, true);
    assert.equal(prodOpts.sameSite, 'strict');
    assert.equal(prodOpts.secure, true);
    assert.equal(prodOpts.path, '/');
    assert.equal(prodOpts.maxAge, 21600);

    const logoutOpts = sessionCookieOptions(0);
    assert.equal(logoutOpts.maxAge, 0);
    assert.equal(logoutOpts.path, '/');
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
  }
});
