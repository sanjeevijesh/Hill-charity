'use client';
import {useEffect,useState} from 'react';
import {ArrowRight,MapPin,HandHeart,BookOpen,MoveRight,CalendarDays,Sprout,ArrowUpRight} from 'lucide-react';
import type {Site,Page,Section} from '@/lib/model';
import {videoEmbed} from '@/lib/hero-media';
import {Photo,Journal,useSwipe,url} from './journal';
import {Reveal} from './motion';

type Settings=Site['settings'];
type Pages={site:Site};
export const about='/charitable-trust-in-tuticorin';
export const find=(site:Site,path:string)=>site.pages.find(p=>p.path===path&&!p.hidden);
export const gallery=(page?:Page)=>page?.sections.find(b=>b.type==='gallery')?.images||[];
export function Go({href,children,solid=false}:{href:string,children:React.ReactNode,solid?:boolean}){
  return <a className={solid?'button':'line'} href={url(href)}>{children}<ArrowRight size={18}/></a>;
}
export function Copy({text}:{text:string}){
  return <>{text.split(/\n\n+/).filter(Boolean).map((para,i)=><p key={i}>{para}</p>)}</>;
}
export function Cover({page,s}:{page:Page,s:Settings}){
  const slides=page.heroSlides?.length?page.heroSlides:[{image:page.heroImage,alt:page.heroAlt,title:'',summary:'',video:''}];
  const [pos,setPos]=useState(0);
  const index=pos%slides.length;
  const slide=slides[index];
  const change=(d:number)=>setPos(n=>(n+d+slides.length)%slides.length);
  const swipe=useSwipe(change);
  useEffect(()=>{
    if(slides.length<=1)return;
    if(typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const id=window.setInterval(()=>setPos(n=>(n+1)%slides.length),5000);
    return ()=>window.clearInterval(id);
  },[slides.length]);
  const title=slide.title||page.heroTitle;
  const embed=videoEmbed(slide.video);
  const captions:Record<string,string>={'img-gallery-g2.jpg':'Home for the Aged, Thoothukudi','img-img-gal3.png':'School supplies, Tamil Nadu','img-img-gal13.jpg':'Home for the Aged, Thoothukudi'};
  return <section className="cover">
    <div className="intro">
      <div className="tamil" lang="ta">அன்பால் வாழ்வை மாற்றுவோம்.</div>
      <h1>{title==='Every life deserves a chance to flourish.'?
        <>Every life<br/>deserves a chance<br/>to <em>flourish.</em></>:title}</h1>
      <p>{slide.summary||page.heroSummary}</p>
      <div className="actions"><a className="button" href={url(s.homePrimaryHref)}>{s.homePrimaryLabel}</a>
        <Go href={s.homeSecondaryHref}>{s.homeSecondaryLabel}</Go></div>
    </div>
    <figure className="lead" {...swipe}>
      {embed ? <iframe src={embed} title={slide.alt||'Hill Charity video'} allowFullScreen/>:<Photo key={slide.image} src={slide.image} alt={slide.alt} priority/>}
      <figcaption>
        <span aria-live="polite"><MapPin size={17}/>{captions[slide.image.split('/').pop()!] || slide.alt}</span>
      </figcaption>
    </figure>
  </section>;
}

export function Roots({text}:{text:string}){
  const facts:Record<string,string[]>={
    'Supporting lives since 2014':['Since 2014','Caring for children and elders'],
    'Rooted in Thoothukudi':['Thoothukudi','Our roots in Tamil Nadu'],
    'Seven areas of care':['7 areas of care','One community of support']
  };
  return <div className="roots"><div className="wrap">{text.split('\n').filter(Boolean).map((t,i)=>{
    const Icon=[CalendarDays,MapPin,HandHeart][i%3];
    const [heading,caption]=facts[t]||[t];
    return <div key={i}><Icon size={40} strokeWidth={1.35}/><div><strong>{heading}</strong>{caption && <span>{caption}</span>}</div></div>;
  })}</div></div>;
}

export function Programmes({site,section}:{site:Site,section:Section}){
  const programmes=site.pages.filter(p=>p.kind==='programme'&&!p.hidden);
  const [selected,set]=useState(0);
  const active=programmes[selected] || programmes[0];
  if(!active)return null;
  return <section className="work band"><div className="wrap">
    <Reveal className="heading"><h2>{section.title}</h2><p>{section.text}</p></Reveal>
    <div className="pair">
      <div className="worklist">{programmes.map((p,i)=>
        <button aria-expanded={p===active} aria-controls="work-feature" key={p.path} onClick={()=>set(i)}>
          <small>{String(i+1).padStart(2,'0')}</small>{p.navLabel}<ArrowUpRight size={20}/></button>)}</div>
      <article id="work-feature" aria-live="polite">
        <Photo key={active.path} src={active.heroImage} alt={active.heroAlt}/>
        <h3>{active.heroTitle}</h3><p>{active.heroSummary}</p>
        <Go href={active.path}>{site.settings.programmeLabel}</Go>
      </article>
    </div>
  </div></section>;
}

export function Stories({site,all=false}:Pages & {all?:boolean}){
  const people=site.settings.alumni;
  return <section className="stories wrap band">
    {people.length?people.slice(0,all?undefined:1).map(p=><article className="pair" key={p.id} id={p.id}>
      {p.image && <Photo src={p.image} alt={p.imageAlt}/>}<div><small>{p.year}</small><h2>{p.name}</h2><h3>{p.role}</h3><p>{p.achievement}</p>
      {!all && <Go href={'/alumni#'+p.id}>Read their story</Go>}</div></article>):
      <article className="pair">
        <Photo src="/media/legacy/img-img-gal14.jpg" alt="Students in uniform together"/>
        <div><span className="kicker">Continuing education</span><h2>What comes after the last day of school?</h2>
          <p>For some girls in rural Tamil Nadu, the cost of college and a place to stay can put further study out of reach.</p>
          <p>Hill Charity helps with scholarships and hostel care. Young women who might have left education after school have gone on to finish college and begin careers.</p>
          {all?<><p>Our village centres start earlier, with evening lessons, spoken English and a meal after school. Tutors continue to support students as they move through school and college.</p><Go href="/child">Visit our development centres</Go></>:<Go href={find(site,'/alumni')?'/alumni':'/individual'}>Follow the journey</Go>}
        </div>
      </article>}
  </section>;
}

export function Giving({site}:Pages){
  const active=site.settings.packages.filter(p=>p.active);
  const groups=[['birthday','memorial','prayer','festival','christmas-appeal'],['one-day-lunch','health-support','welfare']];
  const [tab,set]=useState(0);
  const lists=[...groups.map(ids=>active.filter(p=>ids.includes(p.id))),active.filter(p=>!groups.flat().includes(p.id))];
  const chosen=lists[tab].length?tab:lists.findIndex(l=>l.length);
  if(chosen<0)return null;
  return <section className="giving band" id="giving"><div className="wrap">
    <h2>Ways to give and celebrate</h2>
    <div className="catalogue">
      <div>{['Special occasions','Everyday needs','Education and care'].map((label,i)=>lists[i].length>0 &&
        <button key={i} aria-pressed={chosen===i} onClick={()=>set(i)}>{label}<MoveRight/></button>)}</div>
      <div aria-live="polite">{lists[chosen].map(p=><article key={p.id}>
        <div><h3>{p.name}</h3><p>{p.description}</p></div>
        <a href={url('/donate?package='+encodeURIComponent(p.id))} aria-label={'Give towards '+p.name}>₹{(p.amount/100).toLocaleString('en-IN')} <ArrowUpRight size={18}/></a>
      </article>)}</div>
    </div>
  </div></section>;
}

export function Day({site}:Pages){
  const images=gallery(find(site,'/gallery'));
  if(!images.length)return null;
  return <section className="wrap band day"><h2>A day at Hill Charity</h2><Journal compact images={images}/></section>;
}
export function Impact({site,overview=false}:Pages & {overview?:boolean}){
  return <section className="account band"><div className="wrap pair">
    <div><BookOpen size={36} strokeWidth={1.3}/><h2>Where your support goes</h2>
      <p>Evening tuition ends with a meal. A place at college comes with help finding somewhere to stay. At the elders’ home, care includes medicine and time for conversation.</p>
      {!overview && find(site,'/impact') && <Go href="/impact">Explore our impact</Go>}</div>
    <div><h3>{site.settings.legalName}</h3>
      {site.settings.registration && <p>Registration no. {site.settings.registration}</p>}
      {find(site,'/hill-charity-in-tuticorn') && <Go href="/hill-charity-in-tuticorn">Registration details</Go>}
      <Go href={find(site,'/annual')?'/annual':'/contact'}>{find(site,'/annual')?'Annual reports':'Request an annual report'}</Go>
    </div></div></section>;
}
export function Involve({site}:Pages){
  return <section id="involved" className="wrap band involved"><Reveal><h2>There’s more than one way to help.</h2></Reveal><div>
    {['/volunteer','/individual','/corporate'].map((path,i)=>{
      const p=find(site,path);
      return p && <Reveal key={path} delay={i*80}><a href={url(path)}><div><Photo src={p.heroImage} alt={p.heroAlt}/></div>
        <h3>{['Give your time','Give as an individual','Partner with us'][i]} <ArrowUpRight size={19}/></h3>
        <p>{p.heroSummary}</p></a></Reveal>;
    })}
  </div></section>;
}
export function Updates({site}:Pages){
  const images=gallery(find(site,'/events'));
  const events=site.pages.filter(p=>p.kind==='event').sort((a,b)=>b.eventDate.localeCompare(a.eventDate));
  if(!images.length&&!events.length)return null;
  return <section className="wrap band">
    <div className="heading"><h2>From our community</h2><Go href="/events">All updates</Go></div>
    <Journal events compact images={images} stories={events.slice(0,1)}/>
  </section>;
}
export function Questions({site}:Pages){
  const entries=[
    ['How can I donate?','Choose a cause and amount, then pay by UPI or bank transfer. Submit your transaction ID or UTR so the team can check the transfer.','/donate'],
    ['Can I sponsor a child?','Yes. Tell us how many children you would like to support. The team will contact you to discuss monthly arrangements.','/donate#sponsorship'],
    ['Can I give on a birthday or anniversary?','You can share a meal or mark a family occasion with a gift. Please contact the team in advance to arrange a visit.','/individual'],
    ['How do I volunteer?','Share your city, availability and interests in the volunteer form. The team will discuss suitable opportunities with you.','/volunteer'],
    ['Can my company partner with Hill Charity?','Yes. Send a proposal for employee volunteering, programme funding or another form of support.','/corporate'],
    ['How do I contact the team?','Call '+site.settings.phones.join(' or ')+', or write to '+site.settings.email+'.','/contact'],
    ['Can I get a donation receipt?','After verification, contact us with the transfer reference, date and amount to request a receipt. Keep your bank confirmation.','/refund-policy']];
  return <section className="questions wrap band pair"><div><h2>Questions about helping?</h2><Go href="/faq">Browse all answers</Go></div>
    <div>{entries.map(([q,a,path])=><details key={q}><summary>{q}</summary><p>{a}</p><Go href={path}>{find(site,path.split('#')[0])?.navLabel||'Learn more'}</Go></details>)}</div>
  </section>;
}
export function Closing({site}:Pages){
  return <section className="closing pair"><Photo src="/media/legacy/img-gallery-g20.jpg" alt="The children together on the steps of the home"/>
    <div><Sprout size={34}/><h2>{site.settings.supportTitle==='Good things begin\nwith people like you.'?'A little kindness can become a lifetime of hope.':site.settings.supportTitle}</h2>
      <div className="actions"><Go solid href="/donate">Support Hill Charity</Go><Go href="#involved">Get involved</Go></div>
    </div></section>;
}

