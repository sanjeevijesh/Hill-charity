'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, ArrowUpRight, Check, ChevronDown, Eye, EyeOff, FileText, Globe, GraduationCap, History, ImagePlus, Inbox, LayoutTemplate, LoaderCircle, LogOut, Monitor, PanelRightClose, Pencil, Plus, Save, Settings, Smartphone, Trash2, Undo2, X } from 'lucide-react';
import type { Page, Section, Site, SiteEnvelope } from '@/lib/model';
import { DEFAULT_COPY, REQUIRED_PATHS, internalPath } from '@/lib/model';
import { SiteView } from './site-view';
import { homeSlides } from '@/lib/site-content';
import { SiteCatalogueEditor } from './site-catalogue-editor';
import { ReceiptDownload } from './receipt-download';

const types:Section['type'][]=['text','split','highlights','programmes','gallery','donation','sponsorship','contact','volunteer','corporate','updates','reports','links'];
const labels:Record<string,string>={text:'Text & links',split:'Image & text',highlights:'Highlights',programmes:'Programme grid',gallery:'Photo gallery',donation:'Donation form',sponsorship:'Child sponsorship',contact:'Contact form',volunteer:'Volunteer form',corporate:'Corporate enquiry',updates:'Events & updates',reports:'Reports & documents',links:'Resource links'};
const makeSection=(type:Section['type']='text'):Section=>({id:crypto.randomUUID(),type,eyebrow:'',title:'New section',text:'',image:'',imageAlt:'',buttonLabel:'',buttonHref:'',images:[],links:[]});
type Inquiry={id:string;kind:string;created_at:string;status:string;payload:Record<string,string|number|undefined>};
type Donation={id:string;amount:number;created_at:string;status:string;donor:{name:string;email:string;phone?:string;programme?:string;package?:{name:string}|null;paymentMode?:string};payment_id:string|null};

interface DiffItem {
  key: string;
  category: 'Settings' | 'Page' | 'Causes' | 'Locations' | 'Alumni';
  title: string;
  detail: string;
}

function computeSiteDiffs(current: Site, target: Site): DiffItem[] {
  const diffs: DiffItem[] = [];

  if (current.settings.theme !== target.settings.theme) {
    diffs.push({
      key: 'settings.theme',
      category: 'Settings',
      title: 'Colour Theme',
      detail: `Current: "${current.settings.theme || 'blue'}" -> Version: "${target.settings.theme || 'blue'}"`
    });
  }

  const orgFields = [
    { key: 'name', label: 'Organisation name' },
    { key: 'legalName', label: 'Legal name' },
    { key: 'tagline', label: 'Tagline' },
    { key: 'email', label: 'Email address' },
    { key: 'registration', label: 'Registration' },
    { key: 'address', label: 'Head office address' },
    { key: 'regionalAddress', label: 'Regional office address' },
    { key: 'footerText', label: 'Footer description' }
  ] as const;

  for (const { key, label } of orgFields) {
    if (current.settings[key] !== target.settings[key]) {
      const currVal = (current.settings[key] || '').slice(0, 60);
      const targetVal = (target.settings[key] || '').slice(0, 60);
      diffs.push({
        key: `settings.${key}`,
        category: 'Settings',
        title: label,
        detail: `Current: "${currVal}" -> Version: "${targetVal}"`
      });
    }
  }

  if (JSON.stringify(current.settings.packages || []) !== JSON.stringify(target.settings.packages || [])) {
    diffs.push({
      key: 'settings.packages',
      category: 'Causes',
      title: 'Donation Causes & Schemes',
      detail: `Current: ${(current.settings.packages || []).length} causes -> Version: ${(target.settings.packages || []).length} causes`
    });
  }

  if (JSON.stringify(current.settings.locations || []) !== JSON.stringify(target.settings.locations || [])) {
    diffs.push({
      key: 'settings.locations',
      category: 'Locations',
      title: 'Office Locations List',
      detail: `Current: ${(current.settings.locations || []).length} locations -> Version: ${(target.settings.locations || []).length} locations`
    });
  }

  if (JSON.stringify(current.settings.alumni || []) !== JSON.stringify(target.settings.alumni || [])) {
    diffs.push({
      key: 'settings.alumni',
      category: 'Alumni',
      title: 'Alumni Success Stories',
      detail: `Current: ${(current.settings.alumni || []).length} stories -> Version: ${(target.settings.alumni || []).length} stories`
    });
  }

  for (const targetPage of target.pages) {
    const currPage = current.pages.find(p => p.path === targetPage.path);
    if (!currPage) {
      diffs.push({
        key: `page.add.${targetPage.path}`,
        category: 'Page',
        title: `Restore Page: ${targetPage.title} (${targetPage.path})`,
        detail: `Restores missing page with ${targetPage.sections.length} sections`
      });
    } else if (JSON.stringify(currPage) !== JSON.stringify(targetPage)) {
      diffs.push({
        key: `page.update.${targetPage.path}`,
        category: 'Page',
        title: `Page: ${targetPage.title} (${targetPage.path})`,
        detail: `Reverts modifications across hero, text, or ${targetPage.sections.length} sections`
      });
    }
  }

  for (const currPage of current.pages) {
    if (!target.pages.some(p => p.path === currPage.path)) {
      diffs.push({
        key: `page.remove.${currPage.path}`,
        category: 'Page',
        title: `Remove Newer Page: ${currPage.title} (${currPage.path})`,
        detail: `Removes page created after this version snapshot`
      });
    }
  }

  return diffs;
}

export function AdminWorkspace({initial}:{initial:SiteEnvelope}) {
  const router=useRouter();const [site,setSite]=useState(initial.site);const [version,setVersion]=useState(initial.version);
  const [pagePath,setPagePath]=useState('/');const [tab,setTab]=useState('content');const [panel,setPanel]=useState(false);const [selected,setSelected]=useState('hero');
  const [dirty,setDirty]=useState(false);const [busy,setBusy]=useState(false);const lock=useRef(false);const [notice,setNotice]=useState('');const [error,setError]=useState(false);
  const revision=useRef(0);
  const currentSite=useRef(initial.site);
  const savedSite=useRef(JSON.stringify(initial.site));
  const undoStack=useRef<Site[]>([]);
  const [undoCount,setUndoCount]=useState(0);
  const [viewport,setViewport]=useState('desktop');const [newPage,setNewPage]=useState(false);const [search,setSearch]=useState('');
  const [dialog,setDialog]=useState<{title:string;action:()=>void}|null>(null);
  const [insertAfter,setInsertAfter]=useState<string|null|undefined>(undefined);
  const [history,setHistory]=useState<{id:number;action:string;created_at:string;actor?:string|null}[]>([]);
  const [nextOffset,setNextOffset]=useState<number|null>(null);
  const [inquiries,setInquiries]=useState<Inquiry[]>([]);const [donations,setDonations]=useState<Donation[]>([]);
  const [restorePreview, setRestorePreview] = useState<{
    historyItem: { id: number; action: string; created_at: string; actor?: string | null };
    targetSite: Site;
    diffs: DiffItem[];
    selectedKeys: Set<string>;
  } | null>(null);

  const page=site.pages.find(p=>p.path===pagePath)||site.pages[0];
  function change(fn:(s:Site)=>Site){
    const previous=currentSite.current;
    const next=fn(previous);
    if(JSON.stringify(next)===JSON.stringify(previous))return;
    undoStack.current=[...undoStack.current.slice(-49),previous];
    setUndoCount(undoStack.current.length);
    currentSite.current=next;revision.current++;setSite(next);
    setDirty(JSON.stringify(next)!==savedSite.current);setNotice('');
  }
  function undoChange(){
    if(lock.current)return;
    const previous=undoStack.current.pop();
    if(!previous)return;
    currentSite.current=previous;revision.current++;setSite(previous);
    setUndoCount(undoStack.current.length);
    setDirty(JSON.stringify(previous)!==savedSite.current);
    if(!previous.pages.some(p=>p.path===pagePath)){setPagePath('/');setSelected('hero');}
    flash('Change undone.');
  }
  function updatePage(patch:Partial<Page>){change(s=>({...s,pages:s.pages.map(p=>p.path===page.path?{...p,...patch}:p)}));}
  function updateSection(id:string,patch:Partial<Section>){change(s=>({...s,pages:s.pages.map(p=>p.path===page.path?{...p,sections:p.sections.map(section=>section.id===id?{...section,...patch}:section)}:p)}));}
  function updateSettings(patch:Partial<Site['settings']>){change(s=>({...s,settings:{...s.settings,...patch}}));}
  function flash(message:string,isError=false){setNotice(message);setError(isError);}
  async function save(publish:boolean){
    if(lock.current)return;lock.current=true;setBusy(true);setNotice('');const savedRevision=revision.current;
    try{const r=await fetch('/api/admin/content',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({site,version,publish})});const d=await r.json();if(!r.ok)throw new Error(d.error);setVersion(d.version);savedSite.current=JSON.stringify(site);setDirty(revision.current!==savedRevision && JSON.stringify(currentSite.current)!==savedSite.current);flash(d.message);router.refresh();}
    catch(e){flash(e instanceof Error?e.message:'Unable to save.',true);}finally{lock.current=false;setBusy(false);}
  }
  async function loadTab(next:string){setTab(next);setPanel(true);try{if(next==='history'){const r=await fetch('/api/admin/history');if(!r.ok)throw new Error('Please sign in again.');setHistory(await r.json());}if(next==='inbox'){const r=await fetch('/api/admin/inquiries');if(!r.ok)throw new Error('Please sign in again.');const d=await r.json();setInquiries(d.inquiries);setDonations(d.donations);setNextOffset(d.nextOffset);}}catch(e){flash(e instanceof Error?e.message:'Unable to load.',true);}}
  async function upload(file:File){const body=new FormData();body.set('file',file);const r=await fetch('/api/admin/upload',{method:'POST',body});const d=await r.json();if(!r.ok)throw new Error(d.error);change(s=>({...s,media:[d,...s.media]}));flash('File uploaded.');return d.src as string;}
  useEffect(()=>{const fn=(e:BeforeUnloadEvent)=>{if(dirty){e.preventDefault();}};window.addEventListener('beforeunload',fn);return()=>window.removeEventListener('beforeunload',fn);},[dirty]);
  useEffect(()=>{if(!dialog&&insertAfter===undefined&&!restorePreview)return;const previous=document.activeElement as HTMLElement;const fn=(e:KeyboardEvent)=>{if(e.key==='Escape'){setDialog(null);setInsertAfter(undefined);setRestorePreview(null);}if(e.key==='Tab'){const buttons=Array.from(document.querySelectorAll<HTMLButtonElement>('.admin-modal button'));const current=buttons.indexOf(document.activeElement as HTMLButtonElement);e.preventDefault();buttons[(current+(e.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus();}};document.addEventListener('keydown',fn);return()=>{document.removeEventListener('keydown',fn);previous?.focus();};},[dialog,insertAfter,restorePreview]);
  function previewLink(e:React.MouseEvent<HTMLDivElement>){const a=(e.target as HTMLElement).closest('a');if(!a)return;const href=a.getAttribute('href')||'';if(href.startsWith('/')&&!href.startsWith('/media')){const path=href.split('?')[0];if(site.pages.some(p=>p.path===path)){e.preventDefault();e.stopPropagation();setPagePath(path);setSelected('hero');window.scrollTo({top:0,behavior:'smooth'});}}}
  function addSection(type:Section['type'],after:string|null|undefined=undefined){
    if(page.sections.length>=100){setInsertAfter(undefined);flash('This page has reached its section limit.',true);return;}
    const added=makeSection(type);added.title=labels[type];
    change(s=>({...s,pages:s.pages.map(p=>{if(p.path!==page.path)return p;const sections=[...p.sections];const index=after===undefined?sections.length:after===null?0:sections.findIndex(x=>x.id===after)+1;sections.splice(index,0,added);return {...p,sections};})}));
    setSelected(added.id);setTab('content');setPanel(true);setInsertAfter(undefined);
  }

  function applyGranularRestore(selectedKeys: Set<string>, targetSite: Site) {
    change(current => {
      const next = structuredClone(current);
      if (selectedKeys.has('settings.theme')) next.settings.theme = targetSite.settings.theme;
      for (const field of ['address', 'regionalAddress', 'email', 'name', 'legalName', 'tagline', 'footerText'] as const) {
        if (selectedKeys.has('settings.' + field)) {
          next.settings[field] = targetSite.settings[field];
        }
      }
      if (selectedKeys.has('settings.packages')) next.settings.packages = structuredClone(targetSite.settings.packages);
      if (selectedKeys.has('settings.locations')) next.settings.locations = structuredClone(targetSite.settings.locations);
      if (selectedKeys.has('settings.alumni')) next.settings.alumni = structuredClone(targetSite.settings.alumni);

      for (const key of selectedKeys) {
        if (key.startsWith('page.update.') || key.startsWith('page.add.')) {
          const path = key.replace(/^page\.(update|add)\./, '');
          const targetPage = targetSite.pages.find(p => p.path === path);
          if (targetPage) {
            const existingIdx = next.pages.findIndex(p => p.path === path);
            if (existingIdx >= 0) {
              next.pages[existingIdx] = structuredClone(targetPage);
            } else {
              next.pages.push(structuredClone(targetPage));
            }
          }
        } else if (key.startsWith('page.remove.')) {
          const path = key.replace('page.remove.', '');
          next.pages = next.pages.filter(p => p.path !== path);
        }
      }
      return next;
    });
    setRestorePreview(null);
    flash('Selected changes restored to your draft. Review before publishing.');
  }

  function applyFullRestore(targetSite: Site) {
    change(() => targetSite);
    setRestorePreview(null);
    setPagePath('/');
    flash('Entire version restored to your draft. Review before publishing.');
  }

  const section=page.sections.find(s=>s.id===selected);
  return <div className={`admin-workspace ${panel?'with-panel':''}`} data-theme={site.settings.theme || 'blue'}>
    <div className="admin-toolbar"><a href="/" target="_blank" rel="noopener noreferrer" className="admin-brand"><span className="admin-brand-mark">H</span><span>Hill Charity<small>Website editor</small></span></a><div className="admin-page-select"><select aria-label="Preview page" value={page.path} onChange={e=>{setPagePath(e.target.value);setSelected('hero');}}>{site.pages.map(p=><option key={p.path} value={p.path}>{p.hidden ? `[Hidden] ${p.title}` : p.title}</option>)}</select><ChevronDown size={14}/></div><div className="viewport-toggle"><button aria-label="Desktop preview" className={viewport==='desktop'?'selected':''} onClick={()=>setViewport('desktop')}><Monitor size={17}/></button><button aria-label="Mobile preview" className={viewport==='mobile'?'selected':''} onClick={()=>setViewport('mobile')}><Smartphone size={17}/></button></div><button type="button" className="admin-button theme-switch" disabled={busy} aria-label={site.settings.theme === 'blue' ? 'Switch to warm colours' : 'Switch to blue colours'} onClick={() => updateSettings({theme: site.settings.theme === 'blue' ? 'warm' : 'blue'})}><span className="theme-swatch" aria-hidden="true"/>{site.settings.theme === 'blue' ? 'Try warm' : 'Try blue'}</button><a className="admin-button" href="/edit/admin/reports" target="_blank" rel="noopener noreferrer"><FileText size={15}/>Reports</a><button type="button" className={`admin-button inbox-btn ${panel && tab === 'inbox' ? 'is-active' : ''}`} onClick={() => { setPanel(true); loadTab('inbox'); }} title="View enquiries and donations"><Inbox size={15}/><span>Inbox</span></button><span className="draft-status">{dirty?'Unsaved changes':'Draft saved'}</span><button aria-label="Edit page" className="admin-button" onClick={()=>{setPanel(!panel);setTab('content');}}><Pencil size={15}/><span>Edit page</span></button><button type="button" className="admin-button" aria-label="Undo changes" title="Undo last change" disabled={busy||undoCount===0} onClick={undoChange}><Undo2 size={15}/><span>Undo changes</span></button><button aria-label="Save draft" className="admin-button" disabled={busy||!dirty} onClick={()=>save(false)}><Save size={15}/><span>Save draft</span></button><button className="admin-button primary" disabled={busy} onClick={()=>setDialog({title:'Publish your website changes?',action:()=>save(true)})}>{busy?<LoaderCircle className="spin" size={15}/>:<Globe size={15}/>}Publish</button><button className="admin-icon" title="Sign out" aria-label="Sign out" onClick={()=>{const action=async()=>{await fetch('/api/admin/logout',{method:'POST'});router.refresh();};if(dirty)setDialog({title:'Sign out with unsaved changes?',action});else void action();}}><LogOut size={17}/></button></div>
    {notice&&<div className={`admin-notice ${error?'error':''}`} role={error?'alert':'status'}>{error?<X size={16}/>:<Check size={16}/>}<span>{notice}</span><button aria-label="Dismiss message" onClick={()=>setNotice('')}><X size={15}/></button></div>}
    <div className={`admin-preview ${viewport==='mobile'?'mobile-preview':''}`} onClickCapture={previewLink} onSubmitCapture={e=>{e.preventDefault();e.stopPropagation();}}><SiteView site={site} page={page} onAdd={after=>setInsertAfter(after)} onEdit={id=>{setSelected(id);setTab(id==='settings'?'settings':id==='alumni'?'content':'content');if(id==='alumni')setSelected('alumni');setPanel(true);}}/></div>
    {panel&&<aside className="editor-panel" aria-label="Website editing panel"><div className="editor-panel-header"><div><span>YOUR WEBSITE</span><h2>{tab==='content'?'Edit page':tab==='pages'?'Pages':tab==='media'?'Media library':tab==='settings'?'Site settings':tab==='inbox'?'Enquiries & donations':'Version history'}</h2></div><button className="admin-icon" aria-label="Close editor" onClick={()=>setPanel(false)}><PanelRightClose size={19}/></button></div><div className="editor-tabs">{[{id:'content',icon:Pencil,label:'Content'},{id:'pages',icon:LayoutTemplate,label:'Pages'},{id:'media',icon:ImagePlus,label:'Media'},{id:'settings',icon:Settings,label:'Settings'},{id:'inbox',icon:Inbox,label:'Inbox'},{id:'history',icon:History,label:'History'}].map(t=><button key={t.id} className={`${tab===t.id?'active':''} ${t.id==='inbox'?'inbox-tab':''}`} title={t.label} onClick={()=>loadTab(t.id)}><t.icon size={17}/><span>{t.label}</span></button>)}</div><fieldset disabled={busy} className="editor-body">
      {tab==='content'&&<><div className="editor-breadcrumb">{page.path} <span>· {page.kind}</span></div><label>Section<select aria-label="Section" value={selected} onChange={e=>setSelected(e.target.value)}><option value="hero">Page introduction</option>{page.path==='/alumni'&&<option value="alumni">Alumni success stories</option>}{page.sections.map(s=><option key={s.id} value={s.id}>{s.title||labels[s.type]}</option>)}</select></label>{selected==='hero'?<>
        <Field label="Page title" value={page.title} onChange={title=>updatePage({title})}/><Field label="Navigation label" value={page.navLabel} onChange={navLabel=>updatePage({navLabel})}/><Field label="Small heading" value={page.eyebrow} onChange={eyebrow=>updatePage({eyebrow})}/><Field label="Headline" area value={page.heroTitle} onChange={heroTitle=>updatePage({heroTitle})}/><Field label="Introduction" area value={page.heroSummary} onChange={heroSummary=>updatePage({heroSummary})}/><ImageField label="Cover image" src={page.heroImage} media={site.media} upload={upload} onChange={heroImage=>updatePage({heroImage})}/><Field label="Image description" value={page.heroAlt} onChange={heroAlt=>updatePage({heroAlt})}/>{page.path==='/'&&<><div className="editor-group-heading"><h3>Homepage slides</h3><button className="admin-button" disabled={homeSlides(page).length>=12} onClick={()=>updatePage({heroSlides:[...homeSlides(page),{image:'',alt:'',title:'',summary:'',video:''}]})}><Plus size={14}/>Add slide</button></div>{homeSlides(page).map((slide,i)=><div className="editor-item" key={i}><h3>Slide {i+1}</h3><ImageField label={`Slide ${i+1} image`} src={slide.image} media={site.media} upload={upload} onChange={image=>updatePage({heroSlides:homeSlides(page).map((x,j)=>j===i?{...x,image}:x)})}/><Field label={`Slide ${i+1} image description`} value={slide.alt} onChange={alt=>updatePage({heroSlides:homeSlides(page).map((x,j)=>j===i?{...x,alt}:x)})}/><Field label={`Slide ${i+1} headline (optional)`} value={slide.title} area onChange={title=>updatePage({heroSlides:homeSlides(page).map((x,j)=>j===i?{...x,title}:x)})}/><Field label={`Slide ${i+1} summary (optional)`} value={slide.summary} area onChange={summary=>updatePage({heroSlides:homeSlides(page).map((x,j)=>j===i?{...x,summary}:x)})}/><Field label={`Slide ${i+1} video URL (optional)`} value={slide.video} onChange={video=>updatePage({heroSlides:homeSlides(page).map((x,j)=>j===i?{...x,video}:x)})}/><small className="editor-muted">YouTube or Vimeo</small><div className="section-controls"><button className="admin-button" disabled={i===0} onClick={()=>{const slides=[...homeSlides(page)];[slides[i-1],slides[i]]=[slides[i],slides[i-1]];updatePage({heroSlides:slides});}}><ArrowUp size={14}/>Move up</button><button className="admin-button" disabled={i===homeSlides(page).length-1} onClick={()=>{const slides=[...homeSlides(page)];[slides[i+1],slides[i]]=[slides[i],slides[i+1]];updatePage({heroSlides:slides});}}><ArrowDown size={14}/>Move down</button><button className="admin-button danger" onClick={()=>updatePage({heroSlides:homeSlides(page).filter((_,j)=>j!==i)})}><Trash2 size={14}/>Remove slide</button></div></div>)}</>}<Field label="Search description" area value={page.description} onChange={description=>updatePage({description})}/>{page.path!=='/'&&<div className="visibility-toggle-group"><div className="visibility-toggle-header"><strong>Page visibility</strong><button type="button" className={`visibility-btn ${page.hidden?'is-hidden':'is-visible'}`} onClick={()=>updatePage({hidden:!page.hidden})}>{page.hidden?<EyeOff size={14}/>:<Eye size={14}/>}<span>{page.hidden?'Hidden from public':'Visible to public'}</span></button></div></div>}<label>Page type<select value={page.kind} onChange={e=>updatePage({kind:e.target.value as Page['kind']})}>{['home','programme','page','gallery','donate','contact','event'].map(k=><option key={k}>{k}</option>)}</select></label>{page.kind==='event'&&<label>Event date<input type="date" value={page.eventDate} onChange={e=>updatePage({eventDate:e.target.value})}/></label>}
      </>:selected==='alumni'?<><div className="editor-group-heading"><h3>Alumni stories ({(site.settings.alumni||[]).length})</h3><button type="button" className="admin-button" onClick={()=>updateSettings({alumni:[...(site.settings.alumni||[]),{id:crypto.randomUUID(),name:'New Alumnus',role:'Degree / Career',achievement:'Describe what this student achieved after Hill Charity.',year:'Class of '+new Date().getFullYear(),image:'',imageAlt:'Student portrait'}]})}><Plus size={14}/>Add story</button></div>{(!site.settings.alumni||!site.settings.alumni.length)&&<p className="editor-muted">No alumni stories yet. Click &quot;Add story&quot; above to create one.</p>}{(site.settings.alumni||[]).map((story,i)=><div className="editor-item" key={story.id}><h3>Story {i+1}: {story.name}</h3><Field label="Student name" value={story.name} onChange={name=>updateSettings({alumni:site.settings.alumni!.map((x,j)=>j===i?{...x,name}:x)})}/><Field label="Role / Profession" value={story.role} onChange={role=>updateSettings({alumni:site.settings.alumni!.map((x,j)=>j===i?{...x,role}:x)})}/><Field label="Batch / Year" value={story.year} onChange={year=>updateSettings({alumni:site.settings.alumni!.map((x,j)=>j===i?{...x,year}:x)})}/><Field label="Achievement story" area rows={4} value={story.achievement} onChange={achievement=>updateSettings({alumni:site.settings.alumni!.map((x,j)=>j===i?{...x,achievement}:x)})}/><ImageField label="Photograph" src={story.image} media={site.media} upload={upload} onChange={image=>updateSettings({alumni:site.settings.alumni!.map((x,j)=>j===i?{...x,image}:x)})}/><Field label="Photo description" value={story.imageAlt} onChange={imageAlt=>updateSettings({alumni:site.settings.alumni!.map((x,j)=>j===i?{...x,imageAlt}:x)})}/><div className="section-controls"><button type="button" className="admin-button" disabled={i===0} onClick={()=>{const a=[...site.settings.alumni!];[a[i-1],a[i]]=[a[i],a[i-1]];updateSettings({alumni:a});}}><ArrowUp size={14}/>Move up</button><button type="button" className="admin-button" disabled={i===site.settings.alumni!.length-1} onClick={()=>{const a=[...site.settings.alumni!];[a[i+1],a[i]]=[a[i],a[i+1]];updateSettings({alumni:a});}}><ArrowDown size={14}/>Move down</button><button type="button" className="admin-button danger" onClick={()=>setDialog({title:`Remove story for “${story.name}”?`,action:()=>updateSettings({alumni:site.settings.alumni!.filter((_,j)=>j!==i)})})}><Trash2 size={14}/>Remove</button></div></div>)}</>:section&&<>
        <div className="section-controls"><button className="admin-button" disabled={page.sections.length>=100} onClick={()=>{const copied=structuredClone(section);copied.id=crypto.randomUUID();copied.title=section.title.slice(0,242)+" (copy)";const sections=[...page.sections];sections.splice(sections.findIndex(x=>x.id===section.id)+1,0,copied);updatePage({sections});setSelected(copied.id);}}><Plus size={15}/>Duplicate</button><button className="admin-button" disabled={page.sections[0]?.id===selected} onClick={()=>{const a=[...page.sections],i=a.findIndex(s=>s.id===selected);if(i>0){[a[i-1],a[i]]=[a[i],a[i-1]];updatePage({sections:a});}}}><ArrowUp size={15}/>Move up</button><button className="admin-button" disabled={page.sections.at(-1)?.id===selected} onClick={()=>{const a=[...page.sections],i=a.findIndex(s=>s.id===selected);if(i<a.length-1){[a[i+1],a[i]]=[a[i],a[i+1]];updatePage({sections:a});}}}><ArrowDown size={15}/>Move down</button></div>
        <label>Layout<select value={section.type} onChange={e=>updateSection(section.id,{type:e.target.value as Section['type']})}>{types.map(t=><option key={t} value={t}>{labels[t]}</option>)}</select></label><Field label="Small heading" value={section.eyebrow} onChange={eyebrow=>updateSection(section.id,{eyebrow})}/><Field label="Heading" area value={section.title} onChange={title=>updateSection(section.id,{title})}/><Field label="Content" area rows={8} value={section.text} onChange={text=>updateSection(section.id,{text})}/>
        <ImageField label="Section image" src={section.image} media={site.media} upload={upload} onChange={image=>updateSection(section.id,{image})}/><Field label="Image description" value={section.imageAlt} onChange={imageAlt=>updateSection(section.id,{imageAlt})}/><Field label="Button label" value={section.buttonLabel} onChange={buttonLabel=>updateSection(section.id,{buttonLabel})}/><Field label="Button link" value={section.buttonHref} onChange={buttonHref=>updateSection(section.id,{buttonHref})}/>
        <div className="editor-group-heading"><h3>Photos</h3><button className="admin-button" onClick={()=>updateSection(section.id,{images:[...section.images,{src:'',alt:'',caption:''}]})}><Plus size={14}/>Add photo</button></div>{section.images.map((im,i)=><div className="editor-item" key={i}><ImageField label={`Photo ${i+1}`} src={im.src} media={site.media} upload={upload} onChange={src=>updateSection(section.id,{images:section.images.map((x,j)=>j===i?{...x,src}:x)})}/><Field label="Description" value={im.alt} onChange={alt=>updateSection(section.id,{images:section.images.map((x,j)=>j===i?{...x,alt}:x)})}/><Field label="Caption" value={im.caption} onChange={caption=>updateSection(section.id,{images:section.images.map((x,j)=>j===i?{...x,caption}:x)})}/><button className="admin-button danger" onClick={()=>updateSection(section.id,{images:section.images.filter((_,j)=>j!==i)})}><Trash2 size={14}/>Remove photo</button></div>)}
        <div className="editor-group-heading"><h3>Links & documents</h3><button className="admin-button" onClick={()=>updateSection(section.id,{links:[...section.links,{label:'New link',href:'/contact'}]})}><Plus size={14}/>Add link</button></div><DocumentUpload upload={upload} onUploaded={(href,label)=>change(s=>({...s,pages:s.pages.map(p=>p.path===page.path?{...p,sections:p.sections.map(x=>x.id===section.id?{...x,links:[...x.links,{href,label}]}:x)}:p)}))}/>{section.links.map((l,i)=><div className="editor-item" key={i}><Field label="Link label" value={l.label} onChange={label=>updateSection(section.id,{links:section.links.map((x,j)=>j===i?{...x,label}:x)})}/><Field label="URL" value={l.href} onChange={href=>updateSection(section.id,{links:section.links.map((x,j)=>j===i?{...x,href}:x)})}/><button className="admin-button danger" onClick={()=>updateSection(section.id,{links:section.links.filter((_,j)=>j!==i)})}>Remove link</button></div>)}<button className="admin-button danger full" onClick={()=>setDialog({title:`Remove “${section.title}”?`,action:()=>{updatePage({sections:page.sections.filter(s=>s.id!==selected)});setSelected('hero');}})}><Trash2 size={15}/>Remove section</button>
      </>}<div className="add-section"><h3>Add a section</h3><div className="section-type-grid">{types.map(type=><button key={type} onClick={()=>{addSection(type);}}><Plus size={14}/>{labels[type]}</button>)}</div></div></>}
      {tab==='pages'&&<><button className="admin-button primary full" onClick={()=>setNewPage(!newPage)}><Plus size={16}/>Add page</button>{newPage&&<form className="new-page-form" onSubmit={e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));let path=String(d.path).trim();if(!path.startsWith('/'))path='/'+path;if(!internalPath.safeParse(path).success||site.pages.some(p=>p.path===path)){flash('Choose a unique lowercase page URL.',true);return;}const p:Page={path,title:String(d.title),navLabel:String(d.title),kind:'page',description:'',heroTitle:String(d.title),heroSummary:'',heroImage:'',heroAlt:'',eyebrow:'HILL CHARITY',eventDate:'',sourceUrl:'',sections:[makeSection()],hidden:false};change(s=>({...s,pages:[...s.pages,p]}));setPagePath(path);setSelected('hero');setTab('content');setNewPage(false);}}><label>Page title<input name="title" required maxLength={250}/></label><label>Page URL<input name="path" required placeholder="/new-page" maxLength={160}/></label><button className="admin-button primary">Create page</button></form>}<label>Find a page<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search pages"/></label>{site.pages.filter(p=>(p.title+p.path).toLowerCase().includes(search.toLowerCase())).map(p=><div className={`page-list-item ${p.path===page.path?'selected':''}`} key={p.path}><button onClick={()=>{setPagePath(p.path);setTab('content');setSelected('hero');}}><FileText size={16}/><span>{p.title}{p.hidden&&<span className="hidden-badge">Hidden</span>}<small>{p.path}</small></span><Pencil size={14}/></button>{!REQUIRED_PATHS.includes(p.path)&&<button className="admin-icon danger" aria-label={`Delete ${p.title}`} onClick={()=>setDialog({title:`Delete “${p.title}”?`,action:()=>{change(s=>({...s,pages:s.pages.filter(x=>x.path!==p.path),settings:{...s.settings,navigation:s.settings.navigation.filter(n=>n.href!==p.path).map(n=>({...n,children:n.children.filter(c=>c.href!==p.path)}))}}));if(page.path===p.path)setPagePath('/');}})}><Trash2 size={14}/></button>}</div>)}</>}
      {tab==='settings'&&<><SiteCatalogueEditor settings={site.settings} update={updateSettings}/>
        <h3>Appearance</h3><label>Colour theme<select value={site.settings.theme || 'blue'} onChange={e => updateSettings({theme: e.target.value as 'warm' | 'blue'})}><option value="warm">Warm</option><option value="blue">Blue</option></select></label><h3>Organisation</h3>{([['name','Organisation name'],['legalName','Legal name'],['tagline','Tagline'],['email','Email address'],['registration','Registration number'],['address','Head office address'],['regionalAddress','Regional office address'],['footerText','Footer description']] as const).map(([key,label])=><Field key={key} label={label} area={['address','regionalAddress','footerText'].includes(key)} value={site.settings[key]} onChange={value=>updateSettings({[key]:value})}/>)}<Field label="Phone numbers (one per line)" area value={site.settings.phones.join('\n')} onChange={v=>updateSettings({phones:v.split('\n')})}/><ImageField label="Logo" src={site.settings.logo} media={site.media} upload={upload} onChange={logo=>updateSettings({logo})}/>
        <h3>Buttons & homepage</h3>{([['donateLabel','Donation button'],['volunteerLabel','Volunteer button'],['homePrimaryLabel','Homepage primary button'],['homePrimaryHref','Primary button link'],['homeSecondaryLabel','Homepage secondary button'],['homeSecondaryHref','Secondary button link'],['programmeLabel','Programme card link'],['supportTitle','Volunteer banner heading'],['supportText','Volunteer banner text']] as const).map(([key,label])=><Field key={key} label={label} area={key==='supportTitle'||key==='supportText'} value={site.settings[key]} onChange={value=>updateSettings({[key]:value})}/>)}
        <h3>Additional website text</h3>{(Object.keys(DEFAULT_COPY) as (keyof typeof DEFAULT_COPY)[]).map(key=><Field key={key} label={key.replace(/([A-Z])/g, " $1").replace(/^./, c=>c.toUpperCase())} area value={site.settings.copy?.[key] ?? DEFAULT_COPY[key]} onChange={value=>updateSettings({copy:{...site.settings.copy,[key]:value}})}/>)}
        <div className="editor-group-heading"><h3>Navigation</h3><button className="admin-button" onClick={()=>updateSettings({navigation:[...site.settings.navigation,{label:'New link',href:'/',children:[]}]})}><Plus size={14}/>Add</button></div>{site.settings.navigation.map((nav,i)=><div className="editor-item" key={i}><Field label="Label" value={nav.label} onChange={label=>updateSettings({navigation:site.settings.navigation.map((n,j)=>j===i?{...n,label}:n)})}/><Field label="Link" value={nav.href} onChange={href=>updateSettings({navigation:site.settings.navigation.map((n,j)=>j===i?{...n,href}:n)})}/>{nav.children.map((child,k)=><div className="nested-nav" key={k}><Field label="Dropdown label" value={child.label} onChange={label=>updateSettings({navigation:site.settings.navigation.map((n,j)=>j===i?{...n,children:n.children.map((c,l)=>l===k?{...c,label}:c)}:n)})}/><Field label="Dropdown link" value={child.href} onChange={href=>updateSettings({navigation:site.settings.navigation.map((n,j)=>j===i?{...n,children:n.children.map((c,l)=>l===k?{...c,href}:c)}:n)})}/><button className="admin-button danger" onClick={()=>updateSettings({navigation:site.settings.navigation.map((n,j)=>j===i?{...n,children:n.children.filter((_,l)=>l!==k)}:n)})}>Remove</button></div>)}<div className="section-controls"><button className="admin-button" onClick={()=>updateSettings({navigation:site.settings.navigation.map((n,j)=>j===i?{...n,children:[...n.children,{label:'New link',href:'/'}]}:n)})}><Plus size={14}/>Dropdown link</button><button className="admin-button danger" onClick={()=>updateSettings({navigation:site.settings.navigation.filter((_,j)=>j!==i)})}><Trash2 size={14}/></button></div></div>)}
        <div className="editor-group-heading"><h3>Social links</h3><button className="admin-button" onClick={()=>updateSettings({social:[...site.settings.social,{label:'',href:''}]})}><Plus size={14}/>Add</button></div>{site.settings.social.map((link,i)=><div className="editor-item" key={i}><Field label="Platform" value={link.label} onChange={label=>updateSettings({social:site.settings.social.map((l,j)=>j===i?{...l,label}:l)})}/><Field label="Profile URL" value={link.href} onChange={href=>updateSettings({social:site.settings.social.map((l,j)=>j===i?{...l,href}:l)})}/><button className="admin-button danger" onClick={()=>updateSettings({social:site.settings.social.filter((_,j)=>j!==i)})}>Remove</button></div>)}
      </>}
      {tab==='media'&&<><label className="upload-drop"><ImagePlus size={25}/><span>Upload photos or PDFs</span><small>JPG, PNG, WebP, PDF · up to 8 MB</small><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={async e=>{const f=e.target.files?.[0];if(f)try{await upload(f);}catch(e){flash(e instanceof Error?e.message:'Upload failed.',true);}}}/></label><label>Find a file<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search library"/></label><div className="media-library">{site.media.filter(m=>(m.name+m.alt).toLowerCase().includes(search.toLowerCase())).map((m,i)=><div className="media-item" key={m.src}>{m.src.endsWith('.pdf')?<FileText size={40}/>:<img src={m.src} alt={m.alt} loading="lazy"/>}<span>{m.name}</span><button className="admin-button" onClick={()=>{navigator.clipboard.writeText(m.src).then(()=>flash('File URL copied.'),()=>flash('Could not copy URL.',true));}}>Copy URL</button><button className="admin-icon danger" aria-label={`Remove ${m.name}`} onClick={()=>{if(JSON.stringify({pages:site.pages,settings:site.settings}).includes(m.src)){flash('This file is used on a page. Remove it from the page first.',true);return;}setDialog({title:`Remove “${m.name}” from the library?`,action:()=>change(s=>({...s,media:s.media.filter(x=>x.src!==m.src)}))});}}><Trash2 size={13}/></button></div>)}</div></>}
      {tab==='inbox'&&<><h3>Enquiries <span className="count">{inquiries.length}</span></h3>{!inquiries.length&&<p className="editor-muted">No enquiries yet.</p>}{inquiries.map(q=><div className="inquiry-card" key={q.id}><div className="inquiry-meta">{q.kind}<time>{new Date(q.created_at).toLocaleDateString('en-IN')}</time></div><h3>{q.payload.name}</h3><a href={`mailto:${q.payload.email}`}>{q.payload.email}</a><p>{q.payload.phone}</p>{['organisation','city','interest','availability'].map(k=>q.payload[k]&&<p key={k}>{q.payload[k]}</p>)}<p className="inquiry-message">{q.payload.message}</p>{q.kind==='sponsorship'&&<p><strong>Monthly sponsorship:</strong> {q.payload.children} {q.payload.children===1?'child':'children'}</p>}<label>Status<select value={q.status} onChange={async e=>{const status=e.target.value;const r=await fetch('/api/admin/inquiries',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:q.id,status})});if(r.ok)setInquiries(a=>a.map(x=>x.id===q.id?{...x,status}:x));else flash('Unable to update status.',true);}}>{['new','reviewed','contacted','closed'].map(s=><option key={s}>{s}</option>)}</select></label></div>)}<div className="editor-group-heading"><h3>Donations <span className="count">{donations.length}</span></h3><button className="admin-button" disabled={busy} onClick={async()=>{if(lock.current)return;lock.current=true;setBusy(true);try{const r=await fetch("/api/admin/reconcile",{method:"POST"});const d=await r.json();if(!r.ok)throw new Error(d.error);flash(`Checked ${d.checked} orders. ${d.errors} need another attempt.`);await loadTab("inbox");}catch(e){flash(e instanceof Error?e.message:"Unable to check payments.",true);}finally{lock.current=false;setBusy(false);}}}>Check payments</button></div>{!donations.length&&<p className="editor-muted">No donation records yet.</p>}{donations.map(d=><div className="inquiry-card" key={d.id}><div className="inquiry-meta">{d.status}<time>{new Date(d.created_at).toLocaleDateString('en-IN')}</time></div><h3>₹{(d.amount/100).toLocaleString('en-IN')} · {d.donor.name}</h3><p>{d.donor.email}{d.donor.phone ? ` · ${d.donor.phone}` : ''}</p><p><strong>Cause:</strong> {d.donor.programme || d.donor.package?.name || 'General support'}</p><small>{d.payment_id||d.id}{d.donor.paymentMode === 'test' ? ' · Test mode' : ''}</small>{d.status==='paid'&&<ReceiptDownload donationId={d.id} className="admin-button"/>}</div>)}{nextOffset!==null&&<button className="admin-button full" disabled={busy} onClick={async()=>{setBusy(true);try{const r=await fetch(`/api/admin/inquiries?offset=${nextOffset}`);const d=await r.json();if(!r.ok)throw new Error(d.error);setInquiries(a=>Array.from(new Map([...a,...d.inquiries].map(x=>[x.id,x])).values()));setDonations(a=>Array.from(new Map([...a,...d.donations].map(x=>[x.id,x])).values()));setNextOffset(d.nextOffset);}catch(e){flash(e instanceof Error?e.message:'Unable to load records.',true);}finally{setBusy(false);}}}>Load earlier records</button>}</>}
      {tab==='history'&&<>{!history.length&&<p className="editor-muted">Saved versions will appear here.</p>}{history.map(h=><div className="history-item" key={h.id}><div><strong>{h.action}</strong>{h.actor&&<small>By {h.actor}</small>}<small>{new Date(h.created_at).toLocaleString('en-IN')}</small></div><button className="admin-button" disabled={busy} onClick={async()=>{setBusy(true);try{const r=await fetch(`/api/admin/history?id=${h.id}`);const d=await r.json();if(!d.payload)throw new Error('Unable to load version snapshot.');const targetSite:Site=d.payload;const diffs=computeSiteDiffs(site,targetSite);if(diffs.length===0){flash('This saved version has identical content to your current draft.');return;}setRestorePreview({historyItem:h,targetSite,diffs,selectedKeys:new Set(diffs.map(item=>item.key))});}catch(e){flash(e instanceof Error?e.message:'Unable to inspect version.',true);}finally{setBusy(false);}}}>Inspect & Restore</button></div>)}</>}
    </fieldset><div className="editor-bottom"><span>{dirty?'Changes are not published':'You are editing a draft'}</span><button className="admin-button primary" disabled={busy||!dirty} onClick={()=>save(false)}><Save size={14}/>Save draft</button></div></aside>}
    {insertAfter!==undefined&&<div className="admin-modal-backdrop" onClick={()=>setInsertAfter(undefined)}><div className="admin-modal section-chooser" role="dialog" aria-modal="true" aria-labelledby="section-chooser-title" onClick={e=>e.stopPropagation()}><div className="section-chooser-heading"><h2 id="section-chooser-title">Add section</h2><button className="admin-icon" aria-label="Close section chooser" onClick={()=>setInsertAfter(undefined)}><X size={18}/></button></div><div className="section-type-grid">{types.map(type=><button key={type} autoFocus={type==='text'} onClick={()=>addSection(type,insertAfter)}><Plus size={15}/>{labels[type]}</button>)}</div></div></div>}
    {dialog&&<div className="admin-modal-backdrop" onClick={()=>setDialog(null)}><div className="admin-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" onClick={e=>e.stopPropagation()}><h2 id="confirm-title">{dialog.title}</h2><div><button className="admin-button" autoFocus onClick={()=>setDialog(null)}>Cancel</button><button className="admin-button primary" onClick={()=>{dialog.action();setDialog(null);}}>Confirm</button></div></div></div>}
    {restorePreview&&(
      <div className="admin-modal-backdrop" onClick={()=>setRestorePreview(null)}>
        <div className="admin-modal restore-modal" role="dialog" aria-modal="true" aria-labelledby="restore-preview-title" onClick={e=>e.stopPropagation()}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
            <div>
              <h2 id="restore-preview-title" style={{margin:0,fontSize:'20px'}}>Version Diff & Restore Preview</h2>
              <small style={{color:'var(--muted)',fontSize:'12px'}}>{restorePreview.historyItem.action} · {new Date(restorePreview.historyItem.created_at).toLocaleString('en-IN')}</small>
            </div>
            <button className="admin-icon" aria-label="Close restore preview" onClick={()=>setRestorePreview(null)}><X size={18}/></button>
          </div>
          <div style={{margin:'14px 0 6px',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
            <span style={{fontSize:'12.5px',fontWeight:'600'}}>{restorePreview.diffs.length} difference{restorePreview.diffs.length===1?'':'s'} detected. Select items to restore:</span>
            <button type="button" className="admin-button" onClick={()=>{const allSelected=restorePreview.selectedKeys.size===restorePreview.diffs.length;setRestorePreview(prev=>prev?({...prev,selectedKeys:allSelected?new Set():new Set(prev.diffs.map(d=>d.key))}):null);}}>{restorePreview.selectedKeys.size===restorePreview.diffs.length?'Deselect all':'Select all'}</button>
          </div>
          <div className="restore-diff-container">
            {restorePreview.diffs.map(diff=>(
              <label key={diff.key} className="restore-diff-item">
                <input type="checkbox" checked={restorePreview.selectedKeys.has(diff.key)} onChange={e=>{const nextKeys=new Set(restorePreview.selectedKeys);if(e.target.checked)nextKeys.add(diff.key);else nextKeys.delete(diff.key);setRestorePreview(prev=>prev?({...prev,selectedKeys:nextKeys}):null);}}/>
                <div className="restore-diff-label">
                  <strong>[{diff.category}] {diff.title}</strong>
                  <span>{diff.detail}</span>
                </div>
              </label>
            ))}
          </div>
          <div className="restore-actions">
            <button type="button" className="admin-button" onClick={()=>setRestorePreview(null)}>Cancel</button>
            <div className="restore-actions-right">
              <button type="button" className="admin-button" onClick={()=>applyFullRestore(restorePreview.targetSite)}>Restore entire version</button>
              <button type="button" className="admin-button primary" disabled={restorePreview.selectedKeys.size===0} onClick={()=>applyGranularRestore(restorePreview.selectedKeys,restorePreview.targetSite)}>Restore selected ({restorePreview.selectedKeys.size})</button>
            </div>
          </div>
        </div>
      </div>
    )}
  </div>;
}
function Field({label,value,onChange,area=false,rows=3}:{label:string;value:string;onChange:(v:string)=>void;area?:boolean;rows?:number}){return <label>{label}{area?<textarea aria-label={label} value={value} rows={rows} onChange={e=>onChange(e.target.value)}/>:<input aria-label={label} value={value} onChange={e=>onChange(e.target.value)}/>}</label>;}
function ImageField({label,src,media,onChange,upload}:{label:string;src:string;media:Site['media'];onChange:(src:string)=>void;upload:(file:File)=>Promise<string>}) {
  const [open,setOpen]=useState(false);const [search,setSearch]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  return <div className="image-field"><span className="field-label">{label}</span>{src&&<img src={src} alt="Selected image" className="image-preview"/>}<div className="section-controls"><button className="admin-button" onClick={()=>setOpen(!open)}><ImagePlus size={14}/>{src?'Change image':'Choose image'}</button>{src&&<button className="admin-button danger" aria-label={`Remove ${label.toLowerCase()}`} onClick={()=>onChange('')}><Trash2 size={14}/></button>}</div>{open&&<div className="image-picker"><input placeholder="Search images" aria-label="Search images" value={search} onChange={e=>setSearch(e.target.value)}/><label className="picker-upload">{busy?'Uploading…':'Upload a photo'}<input disabled={busy} type="file" accept="image/jpeg,image/png,image/webp" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;setBusy(true);setError('');try{const url=await upload(f);onChange(url);setOpen(false);}catch(e){setError(e instanceof Error?e.message:'Upload failed.');}finally{setBusy(false);}}}/></label>{error&&<p role="alert" className="form-error">{error}</p>}<div>{media.filter(m=>!m.src.endsWith('.pdf')&&(m.name+m.alt).toLowerCase().includes(search.toLowerCase())).map(m=><button key={m.src} title={m.name} onClick={()=>{onChange(m.src);setOpen(false);}}><img src={m.src} alt={m.alt||m.name} loading="lazy"/></button>)}</div></div>}</div>;
}

function DocumentUpload({upload,onUploaded}:{upload:(file:File)=>Promise<string>;onUploaded:(href:string,label:string)=>void}) {
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');const lock=useRef(false);
  return <div className="document-upload"><label className="admin-button"><FileText size={15}/>{busy?'Uploading...':'Upload PDF'}<input aria-label="Upload PDF" type="file" accept="application/pdf" disabled={busy} onChange={async e=>{const file=e.target.files?.[0];if(!file||lock.current)return;const input=e.currentTarget;lock.current=true;setBusy(true);setError('');try{const href=await upload(file);onUploaded(href,file.name.replace(/\.pdf$/i,'').slice(0,250));input.value='';}catch(error){setError(error instanceof Error?error.message:'Upload failed.');}finally{lock.current=false;setBusy(false);}}}/></label>{error&&<p role="alert" className="form-error">{error}</p>}</div>;
}
