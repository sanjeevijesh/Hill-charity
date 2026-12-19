// Read-only production HTTP checks. Run with FAQ_BASE_URL pointing at a running app.
import assert from 'node:assert/strict';
const base=process.env.FAQ_BASE_URL||'http://127.0.0.1:3000';
const response=await fetch(base+'/faq');assert.equal(response.status,200);
const html=await response.text();
assert.ok(html.includes('<title>HillCharity</title>'));
const canonical=html.match(/<link rel="canonical" href="([^"]+)"/)[1];assert.ok(canonical.endsWith('/faq'));
const scripts=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
const graph=scripts.flatMap(s=>s['@graph']||[s]);const faq=graph.find(s=>s['@type']==='FAQPage');
assert.equal(faq.url,canonical);assert.ok(faq.mainEntity.length>=80);
const text=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#x27;');
for(const entry of faq.mainEntity){assert.ok(text.includes(escape(entry.name)),entry.name);const answer=entry.acceptedAnswer.text.split(' Contact Hill Charity:')[0];assert.ok(text.includes(escape(answer.slice(0,70))),entry.name);}
assert.ok(text.includes('id="faq-search"'));assert.ok(text.includes('id="faq-category"'));
assert.ok(!text.includes('class="faq-category" hidden='));
const sitemap=await(await fetch(base+'/sitemap.xml')).text();assert.equal(sitemap.split('<loc>'+canonical+'</loc>').length-1,1);
const links=[...text.matchAll(/href="(\/[a-z][a-z0-9/-]*)(?:#[^"]*)?"/g)].map(m=>m[1]);
for(const path of new Set(links)){const r=await fetch(base+path);assert.ok(r.ok,`${path}: ${r.status}`);}
console.log(`PASS /faq: ${faq.mainEntity.length} server-rendered answers, metadata, JSON-LD, sitemap and ${new Set(links).size} internal links`);
