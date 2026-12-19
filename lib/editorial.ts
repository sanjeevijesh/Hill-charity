import type {Site, Page, Section} from './model';
import seed from '../data/seed.json' with {type:'json'};

// Only substitute original export defaults. Published edits and hidden sections win.
const original = new Map(seed.pages.map(p=>[p.path,p]));
const archive = (n:number) => '/media/legacy/img-gallery-g'+n+'.jpg';
const photo = (n:number) => '/media/legacy/img-img-gal'+n+'.jpg';
const programmeTitles:Record<string,string> = {
  '/abandoned':'A home through school and college',
  '/aged':'Companionship around the table',
  '/women':'Learning a trade close to home',
  '/child':'A place to study after school',
  '/feed':'From a wedding hall to a shared meal',
  '/disaster':'Food and water after a flood',
  '/awareness':'Conversations in schools and villages'
};
const rewrites:Record<string,string> = {
  '/child':'In our village centres, children come together after school for help with lessons and a nutritious meal. They practise spoken English, play sports and explore the arts.\n\nTutors follow each child’s progress through school and college. The centres also offer learning materials, skills training and counselling.',
  '/women':'Women in rural villages join vocational training near home. They practise skills they can use to earn an income or start a small business.\n\nWe also encourage women to return to their studies and continue their education.',
  '/childrens-home-in-tuticorin':'At Hope Children Home in Thoothukudi, girls live together, share meals and go to school or college. Hill Charity provides clothing, uniforms, books and transport.\n\nThere is also time for sports and the arts, and for each girl to discover what she enjoys.',
  '/orphanage-home-in-tuticorin':'Our children’s home welcomes girls from rural communities in southern Tamil Nadu who need a safe place to live.\n\nWe provide meals, clothing and a place to study, with support through school and college. Girls also have opportunities to play sports and take part in the arts.',
  '/old-age-home-in-tuticorin':'At our home in Tuticorin, older women have somewhere to live and someone to turn to. Residents receive freshly cooked meals, clothing, counselling, medicines and individual attention.\n\nWhen a resident dies and relatives cannot be reached, the home arranges a respectful burial.'
};
function revise(p:Page):Page {
  const old=original.get(p.path);
  if (!old) return p;
  const home=p.path==='/';
  const sameTitle=p.heroTitle===old.heroTitle;
  const heroTitle=sameTitle && home ? 'Every life deserves a chance to flourish.' :
    sameTitle && p.path==='/childrens-home-in-tuticorin' ? 'Children’s Home in Tuticorin' : p.heroTitle;
  const heroSummary=p.heroSummary!==old.heroSummary ? p.heroSummary :
    home ? 'Hill Charity supports children, women and elders in Tamil Nadu with education, nourishing meals and a safe place to call home.' :
    p.path==='/abandoned' ? 'A place for girls to grow up together, with support through school and college.' :
    p.path==='/alumni' ? 'How school support, scholarships and a place to stay help young women continue their studies.' : p.heroSummary;
  const stockSlides=p.heroSlides?.length===3 && p.heroSlides.every((slide,i)=>
    slide.image===[old.heroImage,old.sections[1]?.image,old.sections[3]?.image][i] && !slide.title && !slide.summary && !slide.video);
  const heroSlides=home && stockSlides ? [
    {image:archive(2),alt:'Two elders receive a gift in the garden',title:'',summary:'',video:''},
    {image:'/media/legacy/img-img-gal3.png',alt:'Schoolchildren holding up their new learning materials',title:'',summary:'',video:''},
    {image:photo(13),alt:'An afternoon conversation at the home for elderly women',title:'',summary:'',video:''}
  ] : p.heroSlides;
  const navLabel=p.navLabel===old.navLabel ? (({'/volunteer':'Volunteer','/events':'Events','/gallery':'Gallery','/impact':'Impact','/charitable-trust-in-tuticorin':'About us'} as Record<string,string>)[p.path]||p.navLabel) : p.navLabel;
  const sections=p.sections.map(s=>{
    const prior=old.sections.find(b=>b.id===s.id);
    if(!prior) return s;
    const block={...s};
    if(s.type==='split' && s.title===prior.title){
      block.title=programmeTitles[p.path] || ({
        'home-story':'It began with a place to call home.',
        'elder-care':'Growing older should never mean growing alone.'
      } as Record<string,string>)[s.id] || s.title;
    }
    if (s.id==='home-story' && s.image===prior.image) {
      block.image=archive(9);block.imageAlt='Brinah and Prem Prabhakaran, founders of Hill Charity';
    }
    if(s.id==='elder-care' && s.image===prior.image){
      block.image=photo(13);block.imageAlt='A conversation at the Home for the Aged';
    }
    if (s.type==='split' && s.text===prior.text && rewrites[p.path]) block.text=rewrites[p.path];
    if(s.id==='home-gallery' && JSON.stringify(s.images)===JSON.stringify(prior.images))
      block.images=[{src:archive(52),alt:'An outing by the sea',caption:''},{src:archive(54),alt:'Making colourful kolam designs',caption:''},{src:photo(5),alt:'A turn on the seesaw',caption:''},{src:archive(53),alt:'Christmas on the playing field',caption:''}];
    if(home && s.id==='programmes' && s.title===prior.title) block.title='Our work in Tamil Nadu';
    if(home && s.id==='home-gallery' && s.title===prior.title) block.title='Photo journal';
    return block;
  });
  const summary=heroSummary || sections[0]?.text || p.description;
  const description=p.description===old.description ? (home ? heroSummary : (p.title+' — '+summary).slice(0,159)) : p.description;
  return {...p,heroTitle,heroSummary,description,heroSlides,sections,navLabel,
    ...(home && heroSlides?.length ? {heroImage:heroSlides[0].image,heroAlt:heroSlides[0].alt}:{})};
}

export function publication(site:Site):Site {
  const settings=site.settings;
  const address=(s:string)=>s.replace('Tirunelveli - 628008','Tirunelveli');
  // Original example profiles use unrelated gallery photos. Only show editor-supplied profiles.
  const alumni=settings.alumni.filter(a=>!seed.settings.alumni.some(b=>b.id===a.id && b.achievement===a.achievement));
  const packages=settings.packages.map(p=>{
    const old=seed.settings.packages.find(q=>q.id===p.id);
    if(p.name!==old?.name) return p;
    const names:Record<string,string>={'one-day-lunch':'Sponsor Meals','full-child-care':'Full Child Care','education':'Education Support','health-support':'Medical Relief','welfare':'Community Welfare','festival':'Festival Support'};
    return {...p,name:names[p.id] || p.name};
  });
  return {...site,settings:{...settings,alumni,packages,regionalAddress:address(settings.regionalAddress),
    locations:settings.locations?.map(l=>({...l,address:address(l.address)}))},pages:site.pages.map(revise)};
}

// Send only the cross-page photos required by the homepage.
export function forView(site:Site,page:Page):Site {
  const pages=site.pages.map(p=>{
    const sections:Section[]=[];
    if((page.path==='/' && ['/gallery','/events'].includes(p.path)) || (p.path==='/gallery' && ['/impact','/charitable-trust-in-tuticorin'].includes(page.path))){
      const gallery=p.sections.find(s=>s.type==='gallery');
      if(gallery) sections.push({...gallery,images:p.path==='/events' ? gallery.images.slice(0,12) : gallery.images.filter(im=>
        [archive(63),photo(20),photo(17),archive(21)].includes(im.src)).concat(gallery.images.slice(0,4)).slice(0,4)});
    }
    return {...p,sections,sourceUrl:'',heroSlides:undefined};
  });
  return {...site,media:[],pages};
}
