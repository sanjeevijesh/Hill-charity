'use client';
import {useEffect,useState,useRef} from 'react';
import {ArrowUpRight,ChevronDown,Menu,X,Pencil,Plus} from 'lucide-react';
import type {Site,Page,Section} from '@/lib/model';
import {locationMaps} from '@/lib/location-maps';
import {DonationForm,EnquiryForm} from './forms';
import {SponsorshipForm} from './sponsorship-form';
import {whatsappNumber} from './giving-contact';
import {Journal,Photo,url} from './journal';
import {Reveal,ScrollProgress} from './motion';
import {about,find,Go,Copy,Cover,Roots,Programmes,Stories,Day,Impact,Involve,Giving,Updates,Questions,Closing} from './front-page';
import {AboutDocumentary,AlumniEditorialBand,ContactOfficesBand,DonationProcessBand,OurWorkShowcase,ParticipationGuideBand,ProgrammeDossierView,QuoteBand,ResourceContextBand,ValuesBand} from './editorial-sections';

type Context={site:Site,page:Page};
function Logo({site}:{site:Site}){
  return <a className="mark" href={url('/')}><img src={url(site.settings.logo)} width="626" height="150" alt={site.settings.name+' home'}/></a>;
}
function Header({site,page}:Context){
  const [menu,setMenu]=useState(false);
  const [open,setOpen]=useState(-1);
  const ref=useRef<HTMLElement>(null);
  const toggle=useRef<HTMLButtonElement>(null);
  useEffect(()=>{setMenu(false);setOpen(-1);},[page.path]);
  useEffect(()=>{
    document.body.classList.toggle('nav-open',menu);
    return ()=>{document.body.classList.remove('nav-open');};
  },[menu]);
  useEffect(()=>{
    const close=(e:Event)=>{if(!ref.current?.contains(e.target as Node)){setOpen(-1);setMenu(false)}};
    document.addEventListener('pointerdown',close);document.addEventListener('focusin',close);
    return ()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('focusin',close)};
  },[]);
  const s=site.settings;
  return <header className="mast" ref={ref} onKeyDown={e=>{
    if(e.key==='Escape'){
      if(open!==-1){ref.current?.querySelector<HTMLButtonElement>('nav button[aria-expanded=true]')?.focus();setOpen(-1)}
      else if(menu){toggle.current?.focus();setMenu(false)}
    }
  }}>
    <div className="mast-top">
      <div>
        <span className="mast-note">{s.legalName}{s.registration?` · Reg. ${s.registration}`:''}</span>
        <span className="mast-links">
          {s.phones[0] && <a href={'tel:'+s.phones[0].replace(/\s/g,'')}>{s.phones[0]}</a>}
          <a href={'mailto:'+s.email}>{s.email}</a>
        </span>
      </div>
    </div>
    <div className="mast-main">
      <Logo site={site}/>
      <a className="button clay donate" href={url('/donate')}>{s.donateLabel}</a>
      <button className="menu" ref={toggle} aria-controls="navigation" aria-expanded={menu} aria-label={menu?'Close navigation':'Open navigation'} onClick={()=>{setMenu(!menu);setOpen(-1)}}>{menu?<X size={20}/>:<Menu size={20}/>}</button>
      <nav id="navigation" aria-label="Main navigation" className={menu?'expanded':''}>
        <a href={url('/')} aria-current={page.path==='/'?'page':undefined}>Home</a>
        {s.navigation.filter(n=>n.href!=='/').map((n,i)=>{
          const children=n.children.filter(c=>c.href!==n.href);
          const label=n.href==='/contact'?'Contact us':n.label;
          return children.length?<div className="drop" key={i}
            onMouseEnter={()=>{if(window.innerWidth>=1024)setOpen(i)}}
            onMouseLeave={()=>{if(window.innerWidth>=1024)setOpen(-1)}}
            onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(-1)}}>
            <button aria-expanded={open===i} aria-controls={'drop'+i} className={[n,...children].some(c=>c.href===page.path)?'current':''}
              onClick={()=>setOpen(open===i?-1:i)}>{label}<ChevronDown size={14}/></button>
            <div id={'drop'+i} hidden={open!==i}>{[n,...children].map((c,j)=><a key={j} href={url(c.href)} aria-current={page.path===c.href?'page':undefined}>{j===0 && c.href==='/volunteer'?'Volunteer':c.label}<ArrowUpRight size={14}/></a>)}</div>
          </div>:<a key={i} href={url(n.href)} aria-current={n.href===page.path?'page':undefined}>{label}</a>;
        })}
      </nav>
    </div>
  </header>;
}
function Contact({site}:{site:Site}){
  const s=site.settings;
  const phone=whatsappNumber(s.social);
  return <div className="contacts"><a href={'mailto:'+s.email}>{s.email}</a>
    {s.phones.map(n=><a key={n} href={'tel:'+n.replace(/\s/g,'')}>{n}</a>)}
    {s.social.map(c=><a key={c.href} href={phone && c.label.toLowerCase()==='whatsapp'?'https://wa.me/'+phone:c.href}>{c.label} ↗</a>)}
  </div>;
}
function Footer({site}:{site:Site}){
  const s=site.settings;
  const links=(paths:string[])=>paths.map(path=>{
    const p=find(site,path);
    return p && <a key={path} href={url(path)}>{p.navLabel}</a>;
  });
  return <footer className="foot"><div className="wrap">
    <div className="directory">
      <div><Logo site={site}/><p>{s.footerText}</p>{s.registration && <p>Reg. no. {s.registration}</p>}<Contact site={site}/></div>
      <div><h3>Our work</h3>{links(site.pages.filter(p=>p.kind==='programme').map(p=>p.path))}</div>
      <div><h3>Explore</h3>{links([about,'/impact','/alumni','/events','/gallery','/news','/annual','/press'])}<a href={url('/faq')}>FAQs</a></div>
      <div><h3>Get involved</h3>{links(['/volunteer','/individual','/corporate','/contact'])}<a href={url('/donate')}>Donate now</a><a href={url('/donate#sponsorship')}>Sponsor a child</a></div>
    </div>
    <div className="offices">{s.locations?.map(l=><address key={l.id}><strong>{l.name}</strong><a href={locationMaps(l).openUrl}>{l.address} ↗</a></address>)}</div>
    <div className="legal"><span>© {new Date().getFullYear()} {s.legalName}</span><a href={url('/privacy')}>Privacy policy</a><a href={url('/terms')}>Terms and conditions</a><a href={url('/refund-policy')}>Donation enquiries</a><a href="#main">Back to top ↑</a></div>
  </div></footer>;
}
function Locations({site}:{site:Site}){
  const [active,set]=useState(0);
  const locations=site.settings.locations||[];
  const l=locations[active];
  if(!l)return null;
  const maps=locationMaps(l);
  return <section className="wrap band pair offices-map">
    <div><h2>Visit our offices</h2>{locations.map((item,i)=><button key={item.id} onClick={()=>set(i)} aria-pressed={i===active}>{item.name}</button>)}
      <address>{l.address}</address><Go href={maps.openUrl}>Open in Google Maps</Go></div>
    <iframe src={maps.embedUrl} title={l.name+' map'} loading="lazy" referrerPolicy="no-referrer-when-downgrade"/>
  </section>;
}
function Inner({page}:{page:Page}){
  const plain=['/privacy','/refund-policy','/terms','/faq'].includes(page.path)||!page.heroImage;
  return <section className={'opening '+(plain?'plain':'')}><div className="wrap">
    <div><nav className="crumbs" aria-label="Breadcrumb"><a href={url('/')}>Home</a> / {page.kind==='programme'&&<><a href={url('/causes')}>Our work</a> / </>}{page.navLabel}</nav>
      <h1>{page.heroTitle}</h1><p>{page.heroSummary}</p>
      {page.eventDate && <time dateTime={page.eventDate}>{page.eventDate}</time>}
      {page.path==='/volunteer' && <Go href="#involved">Ways to get involved</Go>}
      {page.kind==='programme' && <Go solid href={page.sections.find(b=>b.buttonHref)?.buttonHref||'/donate'}>Support this programme</Go>}
    </div>
    {!plain && <Photo src={page.heroImage} alt={page.heroAlt} priority/>}
  </div></section>;
}
function Contribution({site,page,block:b}:Context & {block:Section}){
  const compact=page.kind!=='donate';
  return <section className="contribution band"><div className="wrap pair">
    <div>
      {!compact && <nav aria-label="Breadcrumb" className="crumbs"><a href={url('/')}>Home</a> / Donate</nav>}
      <Photo src={b.image|| (compact?'/media/legacy/img-img-gal18.jpg':page.heroImage)} alt={b.imageAlt||(compact?'Serving lunch at the home':page.heroAlt)} priority={!compact}/>
      {compact?<><h2>{b.title}</h2><Copy text={b.text}/></>:<><h1>{page.heroTitle}</h1><p>{page.heroSummary}</p></>}
      <p>Give once by UPI or bank transfer. After you submit the transaction reference, our team checks the transfer. You can then request a receipt.</p>
      {page.sections.some(b=>b.type==='sponsorship') && <Go href="#sponsorship">Sponsor a child</Go>}
    </div>
    <DonationForm compact={compact} packages={site.settings.packages}/>
  </div></section>;
}
function Block({site,page,block:b}:Context & {block:Section}){
  const home=page.path==='/';
  const intro=<>{b.eyebrow && <span className="kicker">{b.eyebrow}</span>}<h2>{b.title}</h2><Copy text={b.text}/></>;
  const link=b.buttonHref && <Go href={b.buttonHref}>{b.buttonLabel||'Learn more'}</Go>;
  switch(b.type){
    case 'highlights':return <Roots text={b.text}/>;
    case 'programmes':return <Programmes site={site} section={b}/>;
    case 'donation':return <Contribution site={site} page={page} block={b}/>;
    case 'sponsorship':return <section className="wrap band pair"><div>{intro}{b.image && <Photo src={b.image} alt={b.imageAlt}/>}</div><SponsorshipForm/></section>;
    case 'contact':case 'volunteer':case 'corporate':return <>
      <section className="wrap band pair enquire"><div>{intro}<Contact site={site}/><Go href="/faq">Frequently asked questions</Go></div>
        <EnquiryForm kind={b.type}/></section>{b.type==='contact'&&<Locations site={site}/>}</>;
    case 'split':return <section className={b.id==='elder-care'?'aged pair':'wrap band pair story'}>
      <Photo src={b.image} alt={b.imageAlt}/><div>{intro}{link}</div></section>;
    case 'gallery':case 'updates':return <section className={'band '+(home?'sand':'')}><div className="wrap">
      <div className="heading"><div>{intro}</div>{link}</div>
      <Journal images={b.images} compact={home} events={page.path==='/events'||b.type==='updates'} stories={page.path==='/events'||b.type==='updates'?site.pages.filter(p=>p.kind==='event').sort((a,b)=>b.eventDate.localeCompare(a.eventDate)):[]}/>
    </div></section>;
    default:return <section className="wrap band prose">{intro}
      {b.image && <Photo src={b.image} alt={b.imageAlt}/>}
      {b.images.length>0 && <Journal images={b.images} compact/>}
      {b.links.map((item,i)=><Go href={item.href} key={i}>{item.label}</Go>)}{link}
    </section>;
  }
}

function MobileStickyDonate({site,page}:Context){
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    if(page.kind==='donate')return;
    const onScroll=()=>{
      const y=window.scrollY;
      const doc=document.documentElement;
      const nearBottom=y+window.innerHeight>doc.scrollHeight-260;
      setVisible(y>360&&!nearBottom);
    };
    onScroll();
    window.addEventListener('scroll',onScroll,{passive:true});
    return ()=>window.removeEventListener('scroll',onScroll);
  },[page.kind]);
  if(page.kind==='donate')return null;
  return <div className={'mobile-sticky-donate'+(visible?'':' is-hidden')} aria-hidden={!visible}>
    <span>Support care in Tamil Nadu</span>
    <a href={url('/donate')} tabIndex={visible?0:-1}>{site.settings.donateLabel}</a>
  </div>;
}

export function SiteView({site,page,children,onEdit,onAdd,isDecember}:Context & {children?:React.ReactNode,isDecember?:boolean,onEdit?:(id:string)=>void,onAdd?:(afterId:string|null)=>void}){
  const home=page.path==='/';
  const mark=(id:string)=>onEdit&&<button className="edit-marker" onClick={()=>onEdit(id)}><Pencil size={14}/> Edit</button>;
  const add=(id:string|null)=>onAdd&&<button className="insert-section" onClick={()=>onAdd(id)}><Plus size={14}/> Add section</button>;
  const sections=page.sections;
  const first=sections.find(s=>s.type==='donation');
  const campaign=site.settings.packages.find(p=>p.active&&p.id==='christmas-appeal');
  const programmePages=site.pages.filter(p=>p.kind==='programme');
  const start=programmePages.findIndex(p=>p.path===page.path);
  return <div className="hill">
    <ScrollProgress/>
    <a className="skip" href="#main">Skip to content</a>
    <Header site={site} page={page}/>
    <main id="main">
      <div className="editable">{home?<Cover page={page} s={site.settings}/>:page.kind==='donate'&&first?null:<Inner page={page}/>}{mark('hero')}</div>
      {add(null)}
      {page.path==='/alumni'&&<div className="editable"><Stories site={site} all/><AlumniEditorialBand site={site}/>{mark('alumni')}</div>}
      {sections.map(b=><div key={b.id}>
        {home && b===first && <><Impact site={site}/><Involve site={site}/></>}
        <div className="editable" id={b.id}><Block site={site} page={page} block={b}/>{mark(b.id)}</div>
        {add(b.id)}
        {home && b.id==='home-story' && <ValuesBand/>}
        {home && b.type==='programmes' && b===sections.find(s=>s.type==='programmes') && <>
          {find(site,'/alumni') && <Stories site={site}/>}
          {isDecember&&campaign&&<a className="season" href={url('/donate?package=christmas-appeal')}>{campaign.name}<ArrowUpRight size={18}/></a>}
          <Giving site={site}/><Day site={site}/>
        </>}
        {home && b===first && <Updates site={site}/>}
      </div>)}
      {children}
      {home && <>{!first&&<Involve site={site}/>}<QuoteBand quote="அறம் செய விரும்பு: Desire to do good." author="Avvaiyar · Tamil Classical Tradition"/><Questions site={site}/><Closing site={site}/></>}
      {page.path===about && <><section className="mission band"><div className="wrap pair"><Reveal><h2>Our purpose</h2><p>To give children a safe home and a chance to learn, help women earn a living, and care for elders who have no family support.</p></Reveal><Reveal delay={90}><h3>Sprout, Blossom and Yield</h3><p>Our motto reflects the time it takes to grow. We want girls in rural communities to have the choice to stay in school, go to college and choose their own work.</p><Go href="/causes">See our programmes</Go></Reveal></div></section><AboutDocumentary site={site}/><Impact site={site}/><Day site={site}/></>}
      {page.path==='/causes' && <OurWorkShowcase site={site}/>}
      {page.kind==='programme' && <ProgrammeDossierView site={site} page={page}/>}
      {page.path==='/donate' && <DonationProcessBand site={site}/>}
      {page.path==='/contact' && <ContactOfficesBand site={site}/>}
      {['/annual','/news','/press'].includes(page.path) && <ResourceContextBand page={page}/>}
      {page.path==='/impact' && <><Impact site={site} overview/><ValuesBand title="How we measure care" eyebrow="Our commitment"/><Stories site={site}/><Day site={site}/></>}
      {page.path==='/individual'&&<><Giving site={site}/><section className="wrap band pair"><h2>Talk to us about giving</h2><EnquiryForm/></section></>}
      {['/volunteer','/corporate','/individual'].includes(page.path)&&<><ParticipationGuideBand page={page}/><Involve site={site}/></>}
      {page.kind==='programme' && programmePages.length>1 && <section className="related wrap band"><h2>Related programmes</h2>
        {[...programmePages.slice(start+1),...programmePages.slice(0,start)].slice(0,2).map(p=><Go key={p.path} href={p.path}>{p.heroTitle}</Go>)}<Go href="/volunteer">Volunteer with us</Go></section>}
    </main>
    <MobileStickyDonate site={site} page={page}/>
    <Footer site={site}/>
  </div>;
}

