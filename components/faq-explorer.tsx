'use client';
import {url} from './journal';
import { useState } from 'react';
import type { FaqEntry } from '@/lib/faq';
import { filterFaq } from '@/lib/faq';
export function FaqExplorer({entries}:{entries:FaqEntry[]}) {
  const [query,setQuery]=useState(''); const [category,setCategory]=useState('');
  const categories=[...new Set(entries.map(e=>e.category))];
  const visible=filterFaq(entries,query,category); const ids=new Set(visible.map(e=>e.id));
  return <div className="container faq-content">
    <div className="faq-controls"><label htmlFor="faq-search">Search questions and answers<input id="faq-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Try receipts, food or volunteering"/></label>
      <label htmlFor="faq-category">Browse by category<select id="faq-category" value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
      <button type="button" onClick={()=>{setQuery('');setCategory('');}}>Clear all filters</button>
    </div>
    <p role="status" aria-live="polite">{visible.length} of {entries.length} answers</p>
    <nav className="faq-category-links" aria-label="FAQ categories">{categories.map((c,i)=><a key={c} href={`#faq-category-${i}`} onClick={()=>setCategory('')}>{c}</a>)}</nav>
    {!visible.length&&<div className="faq-empty"><h2>No matching answers</h2><p>Try a broader search or clear all filters. You can also <a href={url("/contact")}>contact Hill Charity</a>.</p></div>}
    {categories.map((c,i)=><section className="faq-category" id={`faq-category-${i}`} key={c} hidden={!visible.some(e=>e.category===c)}><h2>{c}</h2>{entries.filter(e=>e.category===c).map(e=><article className="faq-answer" key={e.id} id={`faq-${e.id}`} hidden={!ids.has(e.id)}><h3>{e.question}</h3><p>{e.answer}</p><div className="faq-related">{e.relatedLinks.map(l=><a key={l.href} href={url(l.href)}>{l.label} →</a>)}</div></article>)}</section>)}
    <aside className="faq-contact"><h2>Still have a question?</h2><p>Ask our team about current programme arrangements, support or a payment enquiry.</p><a className="button" href={url("/contact")}>Contact Hill Charity</a></aside>
  </div>;
}
