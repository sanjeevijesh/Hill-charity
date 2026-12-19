import json, re
from pathlib import Path

inventory=json.loads(Path('data/legacy-inventory.json').read_text(encoding='utf-8'))
assets={a['local']:a for a in inventory['assets'] if a['status']==200}
media_prefix='/media/legacy/'
def image(name): return media_prefix+'img-img-'+name
def section(id,type,title,text='',**kw):
 return dict(id=id,type=type,eyebrow='',title=title,text=text,image='',imageAlt='',buttonLabel='',buttonHref='',images=[],links=[],**kw)
def photo(src,alt='',caption=''): return dict(src=src,alt=alt or 'Hill Charity community activities',caption=caption)
def page(path,title,kind='page',summary='',hero='slider8.jpg',**kw):
 return dict(path=path,title=title,navLabel=title,kind=kind,description=(summary or title+' at Hill Charity, Thoothukudi.')[:500],heroTitle=title,heroSummary=summary,heroImage=image(hero),heroAlt='Hill Charity community in Tamil Nadu',eyebrow='HILL CHARITY',eventDate='',sourceUrl='https://hillcharity.com'+path,sections=[],**kw)
programmes=[('/women','Women Empowerment','about.png','Skills, education, and opportunities for women to build independent futures.'),('/child','Child Development Centres','about.png','Learning, healthy meals, and encouragement for children in rural communities.'),('/abandoned',"Children’s Home",'cause3.png','A caring home, education, and everyday support for abandoned girl children.'),('/aged','Home for the Aged','cause4.png','Shelter, companionship, and care for elderly women who need a home.'),('/awareness','Awareness Programmes','cause5.png','Community awareness on education, wellbeing, and the rights of women and children.'),('/disaster','Disaster Relief','cause6.png','Relief supplies and volunteer support for communities affected by natural disasters.'),('/feed','Feed the Hungry','cause7.png','Connecting surplus food with people facing hunger in Tuticorin and Tirunelveli.')]
pages=[]
for source in inventory['pages']:
 path=source['route']
 if path=='/': continue
 match=next((p for p in programmes if p[0]==path),None)
 title=match[1] if match else {'/charitable-trust-in-tuticorin':'Our Story','/annual':'Annual Reports','/causes':'Our Work','/contact':'Contact Us','/corporate':'Corporate Partnership','/donate':'Make a difference','/events':'Moments that bring us together','/gallery':'Life at Hill Charity','/individual':'Individual Support','/news':'Newsletters','/press':'Press & Media','/volunteer':'Give your time. Share your care.'}.get(path,source['title'].split('|')[0].strip())
 p=page(path,title,'programme' if match else 'page',match[3] if match else '',match[2] if match else 'slider8.jpg')
 p['sourceUrl']=source['source']
 if match:
  p['eyebrow']='OUR WORK'; p['sections']=[section('programme-story','split','Care that makes a difference','\n\n'.join(source['paragraphs']))]
  p['sections'][0].update(image=image(match[2]),imageAlt=match[1],buttonLabel='Support this programme',buttonHref='/donate?programme='+path[1:])
 elif path=='/causes':
  p['heroSummary']='Seven areas of care. One shared purpose: a more hopeful future.'; p['sections']=[section('programmes','programmes','Our programmes')]
 elif path in ['/gallery','/events']:
  p['kind']='gallery' if path=='/gallery' else 'page'
  imgs=[];seen=set()
  heads=[h.title() for h in source['headings'] if h not in ['Events','OUR EVENTS','UPCOMING EVENTS','Update Soon...']]
  for im in source['images']:
   src=im['local']
   if src in seen or src not in assets or src.endswith(('img-logo-logo.png','img-whatsapp.png')): continue
   seen.add(src);caption=heads[len(imgs)] if path=='/events' and len(imgs)<len(heads) else ''
   imgs.append(photo(src,caption or 'Community care and activities at Hill Charity',caption))
  p['heroSummary']='A glimpse of the people, places, and moments at the heart of our work.'
  if imgs: p['heroImage']=imgs[0]['src']
  p['sections']=[section('gallery','gallery','Our photo journal' if path=='/gallery' else 'From our events')]
  p['sections'][0]['images']=imgs
 elif path=='/donate':
  p['kind']='donate';p['heroSummary']='Help provide food, shelter, education, and care for children and elderly women.';p['heroImage']=image('slider2.png')
  p['sections']=[section('donate','donation','Your kindness goes a long way'),section('sponsorship','text','Sponsorship options','Sponsor food for 100 people\nBreakfast: ₹3,500 · Lunch: ₹4,500 · Dinner: ₹3,500\nFull-day food: ₹11,500\n\nSponsor a girl child: ₹1,000 per month\nSponsor an elderly woman: ₹2,500 per month\n\nPlease contact our team to confirm current sponsorship arrangements.'),section('other-giving','links','Other ways to support','For bank transfers or international donations, contact our team to confirm the current arrangements.')]
  p['sections'][-1]['links']=[{'label':'Contact Hill Charity','href':'/contact'}]
 elif path in ['/contact','/volunteer','/corporate']:
  typ=path[1:];p['kind']='contact' if typ=='contact' else 'page'
  p['heroSummary']={'contact':'We would love to hear from you.','volunteer':'Bring your skills, your time, and your compassion to our community.','corporate':'Build a thoughtful partnership that supports lasting community care.'}[typ]
  p['sections']=[section('form',typ,{'contact':'Let’s connect','volunteer':'Volunteer with us','corporate':'Start a conversation'}[typ])]
 elif path in ['/annual','/news','/press']:
  p['heroSummary']={'/annual':'Learn more about our work and the people we support.','/news':'Stay connected with Hill Charity.','/press':'Enquiries and information about our work.'}[path]
  p['sections']=[section('resources','reports','Get in touch','Contact our team for '+{'/annual':'annual reports and organisational information.','/news':'the latest newsletters and updates.','/press':'press information and media enquiries.'}[path])]
  p['sections'][0].update(buttonLabel='Contact our team',buttonHref='/contact')
 elif path=='/individual':
  p['heroSummary']='There is more than one way to make a difference.'
  p['sections']=[section('individual','split','Find your way to give','Support our programmes, sponsor meals, or share your time. Speak with our team about the support that matters to you.')]
  p['sections'][0].update(image=image('home.png'),imageAlt='Hill Charity educational support',buttonLabel='Talk to our team',buttonHref='/contact')
 else:
  p['heroSummary']='Education, shelter, and compassionate support in Tamil Nadu.'
  p['sections']=[section('story','split','A community built on care','\n\n'.join(source['paragraphs']))]
  p['sections'][0].update(image=image('about.png'),imageAlt='Hill Charity founders and community',buttonLabel='Explore our work',buttonHref='/causes')
  if path=='/hill-charity-in-tuticorn':
   p['sections'].append(section('registration','text','Registration'))
   p['sections'][-1]['images']=[photo(media_prefix+'img-register.gif','Organisation registration document')]
 pages.append(p)
home=page('/','Hill Charity','home','Supporting children, women, and elderly people with food, shelter, education, and care in Tamil Nadu.','slider2.png')
home.update(heroTitle='A little care.\nA lifetime of change.',eyebrow='TOGETHER, WE CAN MAKE A DIFFERENCE',heroAlt='Children receiving educational supplies through Hill Charity')
home['sections']=[section('highlights','highlights','','Supporting lives since 2014\nRooted in Thoothukudi\nSeven areas of care'),section('home-story','split','Everyone deserves\na place to belong.','Hill Organisation for People’s Education was created by Mrs. Brinah Prabhakaran and Mr. Prem Prabhakaran with a vision to support children and women across Tamil Nadu.\n\nIn 2014, they began a children’s home and a home for elderly women in Tuticorin, bringing food, shelter, education, medical care, and affection into everyday life.'),section('programmes','programmes','Small acts. Meaningful change.','From a safe place to call home to the opportunity to learn, our work begins with people.'),section('elder-care','split','Care has no age.\nNeither does hope.','For elderly women who have been left without a home, a caring community can change everyday life. Our home offers shelter, food, medical care, and companionship.'),section('home-donation','donation','A kinder tomorrow\nstarts with you.','Your support helps us continue caring for children, women, and elderly people in our community.'),section('home-gallery','gallery','Every photograph, a connection.','A closer look at life, learning, and community at Hill Charity.')]
home['sections'][1].update(eyebrow='OUR STORY',image=image('home.png'),imageAlt='Hill Charity educational support programme',buttonLabel='Meet Hill Charity',buttonHref='/charitable-trust-in-tuticorin')
home['sections'][3].update(eyebrow='A HOME, A FAMILY',image=image('slider8.jpg'),imageAlt='Elderly women and Hill Charity carers together outdoors',buttonLabel='Our home for the aged',buttonHref='/aged')
g=next(p for p in pages if p['path']=='/gallery')
home['sections'][-1].update(images=[photo(media_prefix+'img-gallery-'+name,alt) for name,alt in [('g13.jpg','Children together at a Hill Charity celebration'),('g2.jpg','Community care for elderly women'),('g36.jpg','Children and Hill Charity carers together'),('g18.jpg','Children in their school uniforms')]],buttonLabel='Explore our gallery',buttonHref='/gallery')
home['sections'][2]['eyebrow']='WHAT WE DO'
pages.insert(0,home)
impact=page('/impact','Care, in everyday life.','page','Discover the work behind our programmes.','cause3.png')
impact['sourceUrl']='';impact['sections']=[section('impact','text','What your support makes possible','A safe home for children. Care and companionship for elderly women. Educational support in rural communities. Skills and opportunities for women.\n\nExplore our programmes to learn how Hill Charity supports people across Tamil Nadu.'),section('programmes','programmes','Our areas of care')];pages.append(impact)
for path,title,text in [('/privacy','Privacy','We collect the information you provide when making an enquiry, applying to volunteer, or donating. We use it to respond to you, manage your request, and maintain donation records. Payment details are processed by the payment provider.\n\nWe do not publish donor contact details or volunteer applications. Contact Hill Charity to ask about your information. Essential administrator cookies are used only for signed-in editing.'),('/terms','Terms of use','This website provides information about Hill Charity and ways to support its work. Please contact our team to confirm current programme arrangements and sponsorship options.\n\nPhotographs and content may not be reused without permission.'),('/refund-policy','Donation enquiries & refunds','If you have a question about a donation, contact Hill Charity with your payment reference, donation date, and amount. Please do not send full card or bank credentials.\n\nRefund requests are reviewed by the organisation. Contact our team for the applicable terms before donating.')]:
 p=page(path,title);p['sourceUrl']='';p['sections']=[section('policy','text',title,text)];pages.append(p)
nav=[{'label':'About us','href':'/charitable-trust-in-tuticorin','children':[{'label':'Our story','href':'/charitable-trust-in-tuticorin'},{'label':'Annual reports','href':'/annual'}]},{'label':'Our work','href':'/causes','children':[{'label':p[1],'href':p[0]} for p in programmes]},{'label':'Impact','href':'/impact','children':[]},{'label':'Updates','href':'/events','children':[{'label':'Events','href':'/events'},{'label':'Gallery','href':'/gallery'},{'label':'Newsletters','href':'/news'},{'label':'Press & media','href':'/press'}]},{'label':'Get involved','href':'/volunteer','children':[{'label':'Volunteer','href':'/volunteer'},{'label':'Individual support','href':'/individual'},{'label':'Corporate partnership','href':'/corporate'}]},{'label':'Contact','href':'/contact','children':[]}]
media=[]
for a in assets.values():
 if re.search(r'\.(jpg|jpeg|png|webp|gif)$',a['local'],re.I) and 'img-' in a['local']:
  media.append(dict(src=a['local'],alt='Hill Charity community activities',caption='',name=Path(a['local']).name,source=a['source']))
site={'settings':dict(name='Hill Charity',legalName="Hill Organisation for People’s Education",tagline='A community of care. A future of hope.',logo=media_prefix+'img-logo-logo.png',email='hillorganization85@gmail.com',phones=['+91 9944704699','+91 9952020878'],address='42N, Bryant Nagar 1st Street (East), Thoothukudi – 628008, Tamil Nadu, South India.',regionalAddress='11/62, Perumalpuram 5th Street, Tirunelveli – 628008, Tamil Nadu, South India.',registration='344/85',footerText='Supporting children, women, and elderly people through education, shelter, and compassionate care.',donateLabel='Donate now',volunteerLabel='Become a volunteer',homePrimaryLabel='Make a difference',homePrimaryHref='/donate',homeSecondaryLabel='Discover our work',homeSecondaryHref='/causes',programmeLabel='Explore programme',supportTitle='Good things begin\nwith people like you.',supportText='Give a little time. Share a little kindness. Help us create a more caring community.',social=[{'label':'WhatsApp','href':'https://www.wasap.my/919944704699'}],navigation=nav), 'pages':pages,'media':media}
Path('data/seed.json').write_text(json.dumps(site,ensure_ascii=False,indent=2),encoding='utf-8')
print('Seed ready:',len(pages),'pages;',len(media),'media items')
