'use client';
import {useState,useRef,useEffect} from 'react';
import {ArrowLeft, ArrowRight, X, ArrowUpRight, Maximize2} from 'lucide-react';
import type {Section,Page} from '@/lib/model';
import sizes from '@/data/photo-sizes.json';

export const local=process.env.NEXT_PUBLIC_HTML_PREVIEW==='1';
export const url=(s:string)=>!local || !s.startsWith('/') ? s :
  s.startsWith('/media/') ? 'public'+s : s.replace(/^\/([^?#]*)/,(_,path)=> (path || 'index')+'.html');

export function Photo({src,alt,priority=false,wide=false}:{src:string,alt:string,priority?:boolean,wide?:boolean}){
  if(!src) return null;
  const meta=(sizes as Record<string,typeof sizes[keyof typeof sizes]>)[src];
  const file=(w:number)=>url('/media/photos/'+meta.name+'-'+w+'.webp');
  return <img src={meta ? file(meta.widths.at(-1)!) : url(src)} alt={alt}
    width={meta?.width} height={meta?.height} decoding="async"
    srcSet={meta?.widths.map(w=>file(w)+' '+w+'w').join(', ')}
    sizes={meta ? wide ? '94vw' : '(max-width:760px) 100vw, 54vw' : undefined}
    loading={priority?'eager':'lazy'} fetchPriority={priority?'high':undefined}/>;
}
export function useSwipe(move:(delta:number)=>void){
  const start=useRef<[number,number]|null>(null);
  return {onTouchStart:(e:React.TouchEvent)=>{start.current=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null;},
    onTouchEnd:(e:React.TouchEvent)=>{
      if(!start.current)return;
      const x=e.changedTouches[0].clientX-start.current[0],y=e.changedTouches[0].clientY-start.current[1];
      if(Math.abs(x)>50 && Math.abs(x)>Math.abs(y)*1.5)move(x>0?-1:1);
      start.current=null;
    }};
}
const captions:Record<string,string>={
  g9:'The founders of Hill Charity',g1:'Sharing supplies in the neighbourhood',g2:'A gift in the garden',g3:'A doorstep visit',g4:'A presentation at the centre',g5:'Supplies for a student',g6:'A visit to the centre',g7:'Women at a community gathering',g8:'Sharing a meal',g10:'A group visit',g11:'A neighbourhood visit',g12:'A delivery by the roadside',g13:'A celebration in red',g14:'A gathering on stage',g18:'Together in school uniform',g20:'On the steps of the home',g21:'Dressed for a celebration',g22:'A group portrait at the home',g23:'Christmas at the home',g26:'On stage together',g27:'A community gathering',g28:'A group portrait',g29:'A stage performance',g30:'A visit after dark',g31:'A visit with supplies',g32:'Elders and carers together',g33:'A session at the centre',g36:'A visit from supporters',g37:'A presentation on stage',g38:'A visit from local officers',g39:'A family visit',g41:'A gathering with the children',g43:'Handing out supplies',g44:'A neighbourhood visit',g46:'A group portrait indoors',g47:'Women gathered at the home',g48:'An afternoon together',g49:'Hands joined in a circle',g50:'Children’s Day',g51:'A neighbourhood gathering',g52:'An outing by the sea',g53:'Christmas on the playing field',g54:'Making colourful kolam designs',g55:'A visit to the home',g60:'An awareness session',g61:'A school assembly',g62:'A gathering of students',g63:'A lesson at school',g64:'A school gathering',g65:'Lighting candles together',g66:'A presentation to students',
  gal1:'A school visit',gal2:'Supplies for the classroom',gal3:'New learning kits',gal4:'Together at the centre',gal5:'A turn on the seesaw',gal6:'A visit from supporters',gal7:'A performance on stage',gal8:'An afternoon at the centre',gal9:'Lighting candles',gal10:'Supporters and students',gal11:'A community meeting',gal12:'An afternoon with elders',gal13:'Time for conversation',gal14:'Students together',gal15:'An indoor gathering',gal16:'An outdoor gathering',gal17:'Preparing a shared meal',gal18:'Serving lunch',gal19:'A meal at the home',gal20:'Lunch together',gal21:'Serving a meal',gal22:'Preparing food',gal23:'In the kitchen',gal24:'A visit with students'
};
const eventNames=['','','Christmas celebration','Clean India','Independence Day','','Yoga Day','Trashion Fashion Show','Trashion Fashion Show','Trashion Fashion Show','Trashion Fashion Show'];
const notes:Record<string,string>={
  'Christmas celebration':'The children gathered in yellow and white for a Christmas photograph.',
  'Clean India':'A neighbourhood clean-up brought children and volunteers outdoors.',
  'Independence Day':'Children came together at the home to mark Independence Day.',
  'Yoga Day':'An outdoor yoga session on the playing field.',
  'Trashion Fashion Show':'A look at the costumes, performances and presentations from the 2019 show.'
};
type PhotoEntry=Section['images'][number];
function info(item:PhotoEntry,events:boolean){
  const filename=item.src.split('/').pop() || '';
  const id=filename.split('-').pop()!.split('.')[0];
  const legacyTitle=filename.startsWith('img-img-g') && /^g[0-9]+$/.test(id) ? (
    ['','Food and school supplies','Packing meals','Packed meals ready for distribution','A doorstep visit','Boxes of supplies','A visit to a classroom','A meeting with children','Preparing a meal','A session with students','A school gathering','Speaking at a school','A classroom presentation','Students at an assembly','An awareness programme','A school assembly','A presentation to students','An award presentation'][Number(id.slice(1))]) : undefined;
  const event=events && id.startsWith('event') ? eventNames[Number(id.slice(5))] : '';
  const caption=event && item.caption===item.alt ? event : item.caption ||
    (item.alt==='Community care and activities at Hill Charity' ? legacyTitle || captions[id] || (/^g1[0-6]$/.test(id)?'School awareness session':'Community activities') : item.alt) || 'Hill Charity';
  const category=events ? /celebration|independence|fashion/i.test(caption)?'Celebrations':'Community' :
    /school|lesson|student|classroom|learning|awareness|assembly/i.test(caption)?'Education':
    /meal|lunch|food|kitchen/i.test(caption)?'Meals':
    /christmas|stage|celebration|kolam|candles|performance|day/i.test(caption)?'Celebrations':
    /elder|garden|conversation/i.test(caption)?'Elder care':'Community';
  return {...item,caption,category,year:event && item.alt.includes('2019')?'2019':'',note:notes[caption]||''};
}
export function Journal({images,events=false,compact=false,stories=[]}:{images:PhotoEntry[],events?:boolean,compact?:boolean,stories?:Page[]}){
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState('');
  const [index,setIndex]=useState(0);
  const [viewing,show]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const all=images.map(im=>info(im,events));
  const q=search.toLowerCase().trim();
  const filtered=all.filter(i=>(!filter||i.category===filter)&&(i.caption+' '+i.note+' '+i.year).toLowerCase().includes(q));
  const articles=stories.filter(p=>(!filter||filter==='Updates')&&(p.heroTitle+' '+p.heroSummary+' '+p.eventDate).toLowerCase().includes(q));
  const categories=[...new Set(all.map(i=>i.category)),...(stories.length?['Updates']:[])];
  const move=(delta:number)=>setIndex(n=>(n+delta+filtered.length)%filtered.length);
  const swipe=useSwipe(move);
  const active=filtered[index];
  useEffect(()=>{setIndex(0)},[search,filter,images]);
  return <>
    {!compact && <div className="filters">
      {events && <label>Search updates<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by title, topic or year"/></label>}
      <div>{['',...categories].map(c=><button key={c} aria-pressed={filter===c} onClick={()=>setFilter(c)}>{c||'All'}</button>)}</div>
      <span role="status">{filtered.length+articles.length} {events?'entries':'photos'}</span>
    </div>}
    {!compact && !filtered.length && !articles.length && <p>No matches. <button className="line" onClick={()=>{setFilter('');setSearch('')}}>Clear filters</button></p>}
    {articles.map(p=><a key={p.path} href={url(p.path)} className="article"><Photo src={p.heroImage} alt={p.heroAlt}/><div><time>{p.eventDate}</time><h3>{p.heroTitle} <ArrowUpRight/></h3><p>{p.heroSummary}</p></div></a>)}
    <div className={events?'news-list':compact?'collage':'album'}>
      {filtered.slice(0,compact&&events?3:undefined).map((im,i)=><figure key={im.src+i}>
        <button onClick={()=>{setIndex(i);show(true);dialog.current?.showModal()}} aria-label={'Enlarge '+im.caption}>
          <Photo src={im.src} alt={im.caption}/><Maximize2 size={18}/>
        </button>
        <figcaption>{events?<><small>{im.category} {im.year}</small><h3>{im.caption}</h3>{im.note && <p>{im.note}</p>}</>:im.caption}</figcaption>
      </figure>)}
    </div>
    <dialog ref={dialog} className="viewer" onClose={()=>show(false)} aria-label="Photo viewer" onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}
      onKeyDown={e=>{if(e.key==='ArrowRight')move(1); if(e.key==='ArrowLeft')move(-1)}}>
      <button aria-label="Close viewer" onClick={()=>dialog.current?.close()}><X/></button>
      {active && <figure {...swipe}>{viewing && <Photo src={active.src} alt={active.caption} wide priority/>}<figcaption aria-live="polite">{active.caption} · {index+1} / {filtered.length}</figcaption></figure>}
      <div><button aria-label="Previous photo" onClick={()=>move(-1)}><ArrowLeft/></button><button aria-label="Next photo" onClick={()=>move(1)}><ArrowRight/></button></div>
    </dialog>
  </>;
}
