import type { Page, Site } from './model';

export type FaqEntry = { id: string; category: string; question: string; answer: string; relatedLinks: { label: string; href: string }[]; keywords?: string[] };
export const FAQ_TITLE = 'Frequently Asked Questions | HillCharity';
export const FAQ_DESCRIPTION = 'Answers about Hill Charity in Tamil Nadu: programmes, donations, payment help, child sponsorship, volunteering, partnerships, contact details and policies.';
export function faqPage(): Page {
  return { path: '/faq', title: FAQ_TITLE, navLabel: 'Frequently asked questions', kind: 'page', description: FAQ_DESCRIPTION, heroTitle: 'Frequently asked questions', heroSummary: 'Find your way to the right information about our work, ways to help, and how to get in touch.', heroImage: '', heroAlt: '', eyebrow: 'HELP & INFORMATION', eventDate: '', sourceUrl: '', sections: [], hidden: false };
}
export function buildFaq(site: Site): FaqEntry[] {
  const entries: FaqEntry[] = [];
  const add = (id: string, category: string, question: string, answer: string, path = '/contact', label = 'Contact Hill Charity') => {
    const href = site.pages.some(p => p.path === path && !p.hidden) ? path : '/contact';
    entries.push({ id, category, question, answer, relatedLinks: [{ href, label: href === path ? label : 'Contact Hill Charity' }] });
  };
  const group = (category: string, rows: [string, string, string][], path: string, label: string) => rows.forEach(([id,q,a]) => add(id,category,q,a,path,label));
  const s = site.settings;
  group('Organisation', [
    ['identity','What is HillCharity?',`${s.name} is the public website for ${s.legalName}. Hill Charity describes work supporting children, women and elderly people through education, shelter, food and care in Tamil Nadu, South India.`],
    ['legal-name','What is the organisation’s full name?',`The organisation name shown in the website settings is ${s.legalName}. Use the official contact page for documentary or institutional enquiries.`],
    ['mission','What is Hill Charity’s purpose?','Hill Charity describes a purpose of supporting children and women facing disadvantage and helping people access education and compassionate care. The Our Story page explains the organisation’s background.'],
    ['geography','Where does Hill Charity work?','Hill Charity’s public programme pages describe work in Tamil Nadu, with Thoothukudi (also called Tuticorin) and Tirunelveli featured in its community work. Confirm the availability of any particular service with the team.'],
    ['beneficiaries','Who does Hill Charity support?','The website describes support for rural children, abandoned girl children, elderly women, women seeking educational opportunities, people facing hunger and communities affected by natural disasters. Programme availability requires a case-specific enquiry.'],
    ['history','Where can I learn about Hill Charity’s history?','The Our Story page describes Hill Charity’s origins and educational and residential care work. Historical descriptions do not establish current capacity or admission availability.'],
    ['registration','What registration information is publicly displayed?',s.registration ? `The website displays registration reference ${s.registration}. This published reference does not by itself verify tax exemptions, foreign-contribution permission or CSR eligibility; request current documentation from Hill Charity.` : 'No registration reference is currently supplied in the public settings. Ask Hill Charity for current registration documentation.'],
    ['official-information','Where should I look for official organisational information?','Use the public programme pages, Our Story and the contact details on this website. Request current organisational documents directly from Hill Charity before relying on legal or financial status.']
  ], '/charitable-trust-in-tuticorin','Read our story');
  for (const page of site.pages.filter(p => p.kind === 'programme' && !p.hidden)) {
    const text = page.sections.filter(section => ['text','split'].includes(section.type)).map(section=>section.text.trim()).filter(Boolean).join('\n\n');
    add(`programme-${page.path.slice(1)}`, 'Programmes', `What does the ${page.title} programme do?`, text || page.heroSummary || `Hill Charity lists ${page.title} as a programme. Contact the team for details of the programme’s current activities.`, page.path, `Explore ${page.title}`);
    add(`enquire-${page.path.slice(1)}`, 'Programme assistance', `How can I ask about assistance through ${page.title}?`, `Contact Hill Charity and name the ${page.title} programme. Briefly explain the type of assistance or information needed and your location. The team must confirm current availability, eligibility and any next steps; submitting an enquiry does not guarantee assistance or admission.`);
  }
  group('Donations & payments', [
    ['donate','How do I donate online?','Choose your cause and amount, enter your contact details and continue to payment. Use the UPI QR or bank details, then enter the transaction ID or UTR.'],
    ['custom-amount','Can I choose my donation amount?','Select a suggested amount or enter a whole-rupee donation from ₹1 to ₹10,00,000.'],
    ['packages','Which donation packages are currently available?',s.packages?.some(p=>p.active) ? `The currently published active packages are: ${s.packages.filter(p=>p.active).map(p=>`${p.name}: INR ${(p.amount/100).toLocaleString('en-IN')} (${p.description || p.type})`).join('; ')}. Review the Donate page before paying because packages can change.` : 'No active donation packages are currently published. The normal donation flow allows an amount selection; contact Hill Charity about other sponsorship arrangements.'],
    ['currency','What currency does Hill Charity use?','Donations are in Indian rupees (INR).'],
    ['methods','Which payment methods can I use?','Scan the QR with a UPI app, open the UPI link on your phone or transfer directly to the displayed bank account.'],
    ['verification','How is my payment confirmed?','Submit your transaction ID or UTR after the transfer. Hill Charity needs to check the transfer against its records before confirming payment.'],
    ['pending','What should I do if payment verification is pending?','Keep your bank receipt and contact Hill Charity with the reference before making another payment.'],
    ['debited','What if money was debited but I see no confirmation?','Contact Hill Charity with the payment reference, date and amount so the team can check the transaction. Avoid paying again until the earlier transaction is clarified, and never send card numbers, passwords or banking credentials.'],
    ['failed','What should I do after a failed payment?','Check whether your bank debited the amount. If you are unsure, contact Hill Charity before retrying.'],
    ['cancelled','What happens if I close the donation form?','Entering your details alone does not move money. If you already transferred funds, keep the reference and contact Hill Charity.'],
    ['duplicate','How do I report a duplicate donation?','Contact Hill Charity with both payment references, dates and amounts. The team must review the transactions; the website does not automatically issue refunds for reported duplicates.'],
    ['browser-closed','Can a payment be checked after the browser closes?','Contact Hill Charity with the amount, transfer date and transaction ID or UTR. Do not send another payment.'],
    ['receipt','How can I request a donation receipt?','Contact Hill Charity with your transfer reference, date and amount to request a receipt after verification.'],
    ['receipt-recovery','How can I recover a missing receipt?','Contact Hill Charity with your transfer reference, date and amount for help with a missing receipt.'],
    ['email-receipt','Will I receive an acknowledgement email?','Keep your bank receipt. Contact Hill Charity for an acknowledgement after your transfer has been checked.'],
    ['refund','How do I request a donation refund?','Contact Hill Charity with the payment reference, donation date and amount. Refund requests are reviewed by the organisation under the published donation-enquiry policy; the website does not promise automatic approval or a refund deadline.'],
    ['recurring','Does the donation form support recurring donations?','The donation form is for one-time transfers. Contact Hill Charity for monthly sponsorship arrangements.'],
    ['international','Are international donations accepted online?','International contributions are not implemented as an online donation flow. Contact Hill Charity to confirm current permitted arrangements before contributing from outside India; the website does not establish foreign-contribution approval.'],
    ['tax','Do donations qualify for tax deductions?','Tax-deduction eligibility is not verified by this website. Ask Hill Charity for current supporting documentation and confirm applicability before relying on any tax benefit.'],
    ['certificate','Is a donation receipt a statutory tax certificate?','Ask Hill Charity for the applicable tax documentation before claiming a deduction.'],
    ['bank-transfer','Can I donate by bank transfer?','Yes. Enter your donor details and select Bank transfer to see the account number, IFSC and branch. Submit the UTR after you pay.'],
    ['disabled-payment','Why might the donation button be unavailable?','Check the required fields and privacy consent. Contact Hill Charity if you cannot continue.'],
  ],'/donate','Visit the donation page');
  // Policy links accompany payment troubleshooting without maintaining another answer copy.
  entries.filter(e=>['refund','duplicate','debited','receipt-recovery'].includes(e.id)).forEach(e=>e.relatedLinks.push({href:'/refund-policy',label:'Donation enquiries & refunds'}));
  group('Sponsorship & individual support',[
    ['sponsorship','What does child sponsorship mean on this website?','Child sponsorship is an expression of interest in helping with a child’s everyday care, meals, accommodation and learning. The form requests follow-up from Hill Charity; submitting it does not make a payment or guarantee a particular outcome.'],
    ['sponsor-count','Can I choose how many children to support?','The sponsorship form offers one child, two children or a custom number from 1 to 50. The selection records your interest for discussion with the team and does not reserve places or match you to named children.'],
    ['sponsor-details','What information does the sponsorship form request?','The sponsorship form asks for your name, email, number of children and privacy consent. Phone number and a message are optional. Provide contact information for follow-up without sending private beneficiary records.'],
    ['sponsor-price','Is there a fixed monthly sponsorship contribution?','The sponsorship form says the team will confirm the monthly contribution and arrangements. Historical amounts in older content should not be treated as current approved prices.'],
    ['child-contact','Does sponsorship provide direct contact with a child?','The website does not promise individual child matching or direct beneficiary contact. Ask Hill Charity how support is organised and what information can appropriately be shared.'],
    ['sponsor-reference','What happens after I submit a sponsorship enquiry?','A successful sponsorship submission displays an enquiry reference and indicates that the team will contact you. Keep the reference for follow-up; the website gives no guaranteed response time.'],
    ['individual','How can an individual support Hill Charity?','Individuals can explore donations, child sponsorship enquiries and volunteering. Review the Individual Support page and discuss any proposed non-cash support with the team before making arrangements.'],
    ['multiple-programmes','Can I support more than one programme?','Contact Hill Charity to discuss supporting several programmes and how contributions would be allocated. The website does not guarantee that a general donation will be divided in a specific way.']
  ],'/donate','Explore giving and sponsorship');
  entries.find(e=>e.id==='individual')!.relatedLinks=[{href:'/individual',label:'Individual support'}];
  group('Volunteering',[
    ['volunteer','How can I volunteer with Hill Charity?','Submit the Volunteer page enquiry form with your contact details, city, area of interest and a short introduction. Hill Charity must confirm a suitable opportunity and arrangements.'],
    ['volunteer-areas','What volunteer interests can I select?','The enquiry form lists education and mentoring, elder care, food and community support, events and fundraising, corporate partnership and other interests. These are enquiry topics, not confirmed vacancies.'],
    ['volunteer-experience','Do I need previous volunteering experience?','The website does not specify an experience requirement. Describe your skills and experience in your volunteer enquiry so Hill Charity can advise on suitability.'],
    ['volunteer-age','Who can enquire about volunteering?','People interested in supporting Hill Charity can send an enquiry. Published information does not set age limits or placement eligibility, so ask the team about requirements before planning a visit.'],
    ['volunteer-pay','Is volunteering paid or unpaid?','The website does not publish payment or expense arrangements for volunteers. Confirm these details with Hill Charity before accepting an opportunity.'],
    ['remote','Can I volunteer remotely?','Remote volunteering availability is not confirmed on the website. State your location and proposed remote contribution in a volunteer enquiry.'],
    ['volunteer-certificate','Are volunteer certificates issued?','The website does not promise volunteer certificates. Ask Hill Charity about documentation before relying on a certificate for a course or employer.'],
    ['volunteer-date','Can I specify when I am available?','The volunteer form includes an optional Available from date. Use the message to explain your availability; submission does not confirm a schedule or placement.']
  ],'/volunteer','Enquire about volunteering');
  group('Corporate partnerships',[
    ['corporate','How can a company approach Hill Charity?','Use the Corporate Partnership enquiry form to introduce your organisation, select an area of interest and explain the proposed collaboration. Hill Charity must discuss and confirm the arrangements.'],
    ['corporate-details','What should a partnership enquiry include?','The corporate form asks for name, email, organisation, area of interest, message and privacy consent, with an optional phone number. Explain the proposed support, location and timescale in your message.'],
    ['csr','Does the website verify CSR eligibility?','The website offers a corporate partnership enquiry route but does not verify CSR-1 registration, tax treatment or eligibility for a particular CSR project. Request current documents before making institutional commitments.'],
    ['corporate-options','Can companies discuss donations or employee volunteering?','Companies can propose donations, volunteering or other institutional support through the partnership enquiry form. No standard package, formal agreement or guaranteed opportunity is established by submitting the form.']
  ],'/corporate','Discuss a corporate partnership');
  group('Contact & locations',[
    ['email','What is the public email address?',`The public email address in Hill Charity’s current website settings is ${s.email}. Include the subject of your enquiry and a way to reach you.`],
    ['phones','What telephone numbers are published?',`Hill Charity publishes ${s.phones.join(' and ')}. Use these website contact details for questions about programmes, contributions or enquiries.`],
    ['head-office','Where is the head office?',s.address ? `The published head-office address is ${s.address} Confirm arrangements with Hill Charity before visiting.` : 'A head-office address is not currently published. Contact Hill Charity before planning a visit.'],
    ['regional-office','Where is the regional office?',s.regionalAddress ? `The published regional-office address is ${s.regionalAddress} Confirm the location and visiting arrangements directly before travelling.` : 'A regional-office address is not currently published. Ask Hill Charity for location information.'],
    ['general-enquiry','How do I send a general enquiry?','Use the Contact page form with your name, email, a message of at least 10 characters and privacy consent. A phone number is optional. Explain the topic clearly so the team can understand your request.'],
    ['response-time','When will Hill Charity respond to my enquiry?','The website does not publish a guaranteed response time or office hours. Keep the enquiry reference shown after a successful submission and use the published email or telephone details for follow-up.'],
    ['website-issue','How can I report a website or payment issue?','Contact Hill Charity and describe the page, what happened and any error message. For a payment issue, include the reference, date and amount, but never send passwords, full card details or banking credentials.'],
    ['visiting','Can I visit a programme or office?','Contact Hill Charity before visiting to confirm the correct location, availability and any safeguards for residents. The website does not publish open visiting hours or promise access to beneficiaries.']
  ],'/contact','Contact details and enquiry form');
  for(const [id,path,label] of [['reports','/annual','annual reports'],['newsletters','/news','newsletters'],['press','/press','press and media information']] as const){
    const page=site.pages.find(p=>p.path===path&&!p.hidden);
    add(id,'Updates & resources',`Where can I find ${label}?`,page ? `The website has a published ${label} page. Review the materials actually listed there; contact Hill Charity if the document or information you need is missing.` : `A public ${label} page is not currently available in the published website. Contact Hill Charity to request available information; this FAQ does not imply that documents have been published.`,path,`View ${label}`);
  }
  group('Updates & resources',[
    ['photos','Where can I see programme photographs?','The Gallery page displays photographs of Hill Charity’s community activities. Photographs illustrate published work and do not establish current programme capacity or availability.'],
    ['events','Where can I find events and organisational updates?','The Events page contains published event material, which may include photographs rather than a current schedule. Do not assume an event is upcoming without checking a published date and confirming arrangements with Hill Charity.'],
    ['impact','Where can I learn about impact and alumni?','Published Impact and Alumni pages provide additional organisational material when available. Contact Hill Charity for current verified information; individual stories do not guarantee outcomes for other beneficiaries.'],
    ['reuse','May I reuse website photographs or text?','The terms say photographs and content may not be reused without permission. Ask Hill Charity before republishing images, stories or text, particularly material involving beneficiaries.']
  ],'/gallery','Explore the gallery');
  entries.find(e=>e.id==='events')!.relatedLinks=[{href:'/events',label:'Published events'}];
  entries.find(e=>e.id==='impact')!.relatedLinks=['/impact','/alumni'].filter(path=>site.pages.some(p=>p.path===path)).map(href=>({href,label:href==='/impact'?'Impact':'Alumni'}));
  group('Privacy & website use',[
    ['privacy','Where can I read the privacy policy?','The Privacy page explains the website’s published approach to personal information. Read the policy before submitting a form or making a donation, and contact Hill Charity with questions about your information.'],
    ['enquiry-data','Why do the forms ask for contact details?','Contact, volunteer, corporate and sponsorship forms collect details to let Hill Charity understand and respond to the enquiry. The forms require privacy consent; send only information needed for the request.'],
    ['sensitive-data','Should I submit private beneficiary documents in an enquiry?','Avoid sending sensitive case records or private beneficiary information in an initial enquiry. Describe the assistance needed briefly and ask Hill Charity how any necessary supporting information should be shared.'],
    ['privacy-concern','How can I raise a privacy concern?','Use Hill Charity’s published contact details to explain your concern and identify the relevant form or interaction. The website does not publish a specific response deadline for privacy requests.'],
    ['terms','Where can I read the website terms?','The Terms & Conditions page explains website use, confirmation of programme arrangements and permission for reuse of photographs and content. Read the current terms before relying on website information.'],
    ['official-donation','How do I find the official donation process?','Start on the Donate page. Check the payee and amount before transferring funds. Contact Hill Charity if anything differs from the details displayed.'],
    ['suspicious','What should I do about a suspicious donation request?','Verify the request directly with Hill Charity using contact details on this website before sending funds or personal information. Do not share passwords, one-time passcodes or full banking credentials in an enquiry.'],
    ['share','How can I share information about Hill Charity?','Share links to relevant public pages so readers can check the current information and official contact details. Seek permission before copying photographs or beneficiary stories, as required by the website terms.'],
    ['no-answer','What if I cannot find an answer here?','Contact Hill Charity with a short description of your question. The team can clarify programme availability, sponsorship arrangements and information not confirmed in the published website.']
  ],'/privacy','Read the privacy policy');
  for(const id of ['terms','reuse','share']) entries.find(e=>e.id===id)!.relatedLinks=[{href:'/terms',label:'Terms & conditions'}];
  for(const id of ['no-answer','suspicious','privacy-concern','sensitive-data']) entries.find(e=>e.id===id)!.relatedLinks=[{href:'/contact',label:'Contact Hill Charity'}];
  return entries;
}
export function filterFaq(entries: FaqEntry[], query: string, category: string) {
  const terms=query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  return entries.filter(e=>(!category||e.category===category)&&terms.every(term=>[e.question,e.answer,e.category,...(e.keywords||[])].join(' ').toLocaleLowerCase().includes(term)));
}
export function faqStructuredData(entries: FaqEntry[], site: Site, origin: string) {
  const base=origin.replace(/\/$/,''); const url=base+'/faq';
  return {'@context':'https://schema.org','@graph':[
    {'@type':'Organization','@id':base+'/#organization',name:site.settings.name,legalName:site.settings.legalName,url:base+'/',email:site.settings.email,telephone:site.settings.phones},
    {'@type':'WebSite','@id':base+'/#website',url:base+'/',name:site.settings.name,publisher:{'@id':base+'/#organization'}},
    {'@type':'FAQPage','@id':url,url,name:FAQ_TITLE,description:FAQ_DESCRIPTION,isPartOf:{'@id':base+'/#website'},breadcrumb:{'@id':url+'#breadcrumb'},mainEntity:entries.map(e=>({'@type':'Question',name:e.question,acceptedAnswer:{'@type':'Answer',text:e.answer+' '+e.relatedLinks.map(l=>l.label+': '+base+l.href).join(' ')}}))},
    {'@type':'BreadcrumbList','@id':url+'#breadcrumb',itemListElement:[{'@type':'ListItem',position:1,name:'Home',item:base+'/'},{'@type':'ListItem',position:2,name:'Frequently asked questions',item:url}]}
  ]};
}
export const serializeFaqJsonLd = (value: unknown) => JSON.stringify(value).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
