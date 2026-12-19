import Root from './root';
import {renderToString} from 'react-dom/server';
import {publication,forView} from '../../lib/editorial';
import {prepareSite} from '../../lib/site-content';
import {buildFaq,faqPage} from '../../lib/faq';
import {generatePageStructuredData,serializeJsonLd} from '../../lib/structured-data';
import {buildPageMetadata} from '../../lib/seo-metadata';
import seed from '../../data/seed.json';
import fs from 'node:fs';
const site=publication(prepareSite(seed));
const origin='https://www.hillcharity.com';
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
// Retain legacy HTML entries for the offline review without exposing
// unpublished reports or press pages in the production navigation.
const extras=seed.pages.filter(p=>['/news','/annual','/press'].includes(p.path) && !p.hidden && !site.pages.some(x=>x.path===p.path));
const pages=[...site.pages,...extras,faqPage()];
for(const page of pages){
  const props={site:forView(site,page),page,faq:page.path==='/faq'?buildFaq(site):undefined,isDecember:new Intl.DateTimeFormat('en-IN',{month:'numeric',timeZone:'Asia/Kolkata'}).format()==='12'};
  const meta=buildPageMetadata(page,origin);
  const html=renderToString(<Root {...props}/>);
  const ld=generatePageStructuredData(page,site,origin);
  fs.writeFileSync((page.path.slice(1)||'index')+'.html',`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(meta.title)}</title><meta name="description" content="${esc(meta.description)}">
<link rel="canonical" href="${origin+page.path}"><link rel="icon" href="public/media/legacy/original-favicon.ico">
<meta property="og:type" content="website"><meta property="og:url" content="${origin+page.path}">
<meta property="og:title" content="${esc(meta.title)}"><meta property="og:description" content="${esc(meta.description)}"><meta property="og:image" content="${esc(meta.openGraph.images[0].url)}">
<link rel="stylesheet" href="css/styles.css"><script type="application/ld+json">${serializeJsonLd(ld)}</script></head>
<body><div id="app">${html}</div><script type="application/json" id="data">${JSON.stringify(props).replaceAll('<','\\u003c')}</script><script defer src="js/site.js"></script></body></html>`);
}
fs.writeFileSync('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+pages.filter(p=>!extras.includes(p)).map(p=>'<url><loc>'+origin+p.path+'</loc></url>').join('\n')+'</urlset>');
fs.writeFileSync('robots.txt','User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /edit/\nSitemap: '+origin+'/sitemap.xml\n');
console.log('Rendered',pages.length,'pages');
