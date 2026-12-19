import {test} from 'node:test';
import assert from 'node:assert/strict';
import seed from '../data/seed.json' with {type:'json'};
import {siteSchema} from '../lib/model.ts';
import {publication,forView} from '../lib/editorial.ts';
import {prepareSite} from '../lib/site-content.ts';
import {generatePageStructuredData} from '../lib/structured-data.ts';

const fresh=()=>prepareSite(siteSchema.parse(structuredClone(seed)));
test('defaults and unrelated profile photos stay out of the public version without changing storage',()=>{
  const input=fresh();
  const before=JSON.stringify(input);
  const result=publication(input);
  assert.equal(JSON.stringify(input),before);
  assert.equal(result.settings.alumni.length,0);
  assert.equal(result.pages.filter(p=>p.kind==='programme').length,7);
  assert(result.settings.registration);
  assert(!result.settings.regionalAddress.includes('628008'));
  assert.equal(result.pages[0].heroTitle,'Every life deserves a chance to flourish.');
  assert.equal(new Set(result.pages.map(p=>p.description)).size,result.pages.length);
});
test('published changes override the redesign defaults',()=>{
  const site=fresh(),home=site.pages[0];
  home.heroTitle='Edited headline';
  home.heroSlides=[{image:'/media/uploads/test.webp',title:'Local',summary:'New copy',video:'',alt:'Description'}];
  home.sections.find(b=>b.id==='home-story')!.title='Edited story';
  site.settings.packages[0].name='Custom scheme';
  site.settings.alumni=[{id:'fixture',name:'Test only',role:'',achievement:'Test entry',year:'',image:'',imageAlt:''}];
  const published=publication(site);
  assert.equal(published.pages[0].heroTitle,home.heroTitle);
  assert.deepEqual(published.pages[0].heroSlides,home.heroSlides);
  assert.equal(published.pages[0].sections.find(b=>b.id==='home-story')?.title,'Edited story');
  assert.deepEqual(published.settings.alumni,site.settings.alumni);
  assert.equal(published.settings.packages[0].name,'Custom scheme');
  const view=forView(published,published.pages[0]);
  assert(!view.media.length);
  assert.equal(view.pages.find(p=>p.path==='/gallery')?.sections[0]?.images.length,4);
});
test('undated archive items do not appear as events scheduled for today',()=>{
  const site=fresh();
  const page={...site.pages[0],path:'/archive',kind:'event' as const,eventDate:''};
  const result=generatePageStructuredData(page,site,'https://www.hillcharity.com');
  assert(!JSON.stringify(result).includes('startDate'));
});
