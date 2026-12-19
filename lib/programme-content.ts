export type ProgrammeDossier = {
  path: string;
  eyebrow: string;
  needTitle: string;
  need: string;
  who: string;
  approach: string;
  objectives: string[];
  activities: string[];
  everydayTitle: string;
  everydayText: string;
  focusNote: string;
  photos: { src: string; alt: string; caption: string }[];
  volunteerNote: string;
  donationPackageId: string;
  donationLabel: string;
  faqs: { q: string; a: string }[];
  related: { path: string; label: string; reason: string }[];
  closingTitle: string;
};

export const PROGRAMME_DOSSIERS: Record<string, ProgrammeDossier> = {
  '/abandoned': {
    path: '/abandoned',
    eyebrow: 'Hope Children Home · Thoothukudi',
    needTitle: 'Why a safe, lasting home matters',
    need: 'Across rural southern Tamil Nadu, families facing severe poverty or sudden loss sometimes struggle to keep their daughters in school, or even safely housed. Without a stable home, young girls risk leaving education early for daily-wage labour.',
    who: 'Orphaned, abandoned, and underprivileged girl children from rural and urban communities around Thoothukudi and neighbouring districts.',
    approach: 'Rather than functioning as an impersonal institution, Hope Children Home is run as a warm, family-centred household where girls grow up together, attend local schools and colleges, and are supported into adulthood.',
    objectives: [
      'Provide safe, round-the-clock residential shelter and nourishing daily meals.',
      'Ensure uninterrupted schooling, books, uniforms, and transport.',
      'Support higher education and hostel transitions so young women can choose their careers.',
      'Encourage confidence through sports, music, arts, and personal mentoring.',
    ],
    activities: [
      'Nutritious breakfast, lunch, evening snacks, and dinner prepared fresh at the home.',
      'School and college enrolment with uniforms, textbooks, and study materials.',
      'Evening study hours with tutors and spoken English practice.',
      'Regular health check-ups, personal care, and counselling.',
      'Festival celebrations, outings by the sea, and cultural performances.',
    ],
    everydayTitle: 'A glimpse into everyday life at the home',
    everydayText: 'Mornings begin early with prayers, a warm breakfast, and getting ready in uniform for school or college. In the evenings, the courtyard fills with homework, laughter on the playing field, and shared meals, creating the rhythm of a real family.',
    focusNote: 'Every girl who enters the home is supported continuously through school and into college or vocational training, rather than aged out before she is ready.',
    photos: [
      { src: '/media/legacy/img-gallery-g20.jpg', alt: 'Children seated together on the steps of the home', caption: 'Together on the steps of Hope Children Home' },
      { src: '/media/legacy/img-gallery-g18.jpg', alt: 'Girls in school uniform smiling together', caption: 'Ready for the school day in Thoothukudi' },
      { src: '/media/legacy/img-gallery-g52.jpg', alt: 'Children enjoying a group outing by the sea', caption: 'An afternoon outing along the Thoothukudi coast' },
    ],
    volunteerNote: 'Volunteers can help with evening tutoring, spoken English, arts and crafts, or spend an afternoon reading and playing games with the children.',
    donationPackageId: 'full-child-care',
    donationLabel: 'Support Full Child Care',
    faqs: [
      { q: 'Can I sponsor one child’s ongoing care and education?', a: 'Yes. You can submit a monthly sponsorship enquiry on our Donate page, and our team will share current arrangements with you.' },
      { q: 'Can families visit the home to celebrate a birthday?', a: 'Supporters often mark birthdays or family milestones by sponsoring a meal. Please contact our team in advance to coordinate a suitable time.' },
      { q: 'Do the girls continue receiving support after Class 12?', a: 'Yes. Hill Charity helps with college admissions, scholarships, and safe accommodation so young women can complete their degrees.' },
    ],
    related: [
      { path: '/child', label: 'Child Development Centres', reason: 'After-school learning and meals in surrounding villages' },
      { path: '/aged', label: 'Home for the Aged', reason: 'Intergenerational care within the same community' },
    ],
    closingTitle: 'Help a girl grow up with safety, education, and belonging.',
  },
  '/aged': {
    path: '/aged',
    eyebrow: 'Home for the Aged · Thoothukudi',
    needTitle: 'Growing older should never mean growing alone',
    need: 'Many elderly women in rural and urban areas are left without family support due to bereavement, migration, or financial hardship. Without shelter or regular medical attention, daily survival becomes fragile.',
    who: 'Elderly and destitute women in and around Thoothukudi who have no family member able to care for them.',
    approach: 'Our Home for the Aged offers more than a roof: it provides steady companionship, freshly cooked meals, attentive medical care, and a quiet, respectful environment where residents are known by name.',
    objectives: [
      'Offer safe, clean residential accommodation for abandoned elderly women.',
      'Provide nutritious, easily digestible daily meals and clean clothing.',
      'Maintain regular medical check-ups, prescribed medicines, and emotional counselling.',
      'Honour each resident’s dignity throughout life, and arrange a respectful burial when relatives cannot be reached.',
    ],
    activities: [
      'Three freshly cooked meals a day plus warm tea and evening snacks.',
      'Routine doctor visits, prescription management, and hospital accompaniment when needed.',
      'Gentle daily routines, garden time, and conversation with carers and visitors.',
      'Festival gatherings where residents and children from the home celebrate together.',
    ],
    everydayTitle: 'Companionship around the table',
    everydayText: 'Days at the home move at a calm, reassuring pace: morning tea in the shade, shared meals, afternoon rest, and unhurried conversation with carers and visiting volunteers.',
    focusNote: 'In the redesigned site, residents are supported with ongoing food, shelter, medicines, and personal care, without time limits.',
    photos: [
      { src: '/media/legacy/img-gallery-g2.jpg', alt: 'Two elders receiving a gift in the garden', caption: 'A quiet moment in the garden at the home' },
      { src: '/media/legacy/img-img-gal13.jpg', alt: 'Elderly residents in conversation at the home', caption: 'Time for conversation and companionship' },
      { src: '/media/legacy/img-gallery-g32.jpg', alt: 'Elders and carers gathered together', caption: 'Residents together with care staff' },
    ],
    volunteerNote: 'Spend time listening, reading, assisting with small errands, or joining festival celebrations with the residents.',
    donationPackageId: 'health-support',
    donationLabel: 'Support Medical & Elder Care',
    faqs: [
      { q: 'What does elder care support cover?', a: 'Contributions help cover daily meals, clean clothing, routine medicines, doctor consultations, and residential upkeep.' },
      { q: 'Can we sponsor a meal at the Home for the Aged?', a: 'Yes. Many supporters sponsor a midday lunch in memory of a loved one or to mark a family occasion.' },
      { q: 'How can someone refer an elderly woman in need?', a: 'Please call our Thoothukudi office directly so our team can assess availability and immediate support options.' },
    ],
    related: [
      { path: '/feed', label: 'Feed the Hungry', reason: 'Extending daily meals beyond our residential home' },
      { path: '/abandoned', label: 'Children’s Home', reason: 'Where younger and older generations share festival days' },
    ],
    closingTitle: 'Bring warmth, medicine, and companionship to an elder’s day.',
  },
  '/women': {
    path: '/women',
    eyebrow: 'Rural Livelihoods · Tamil Nadu',
    needTitle: 'When a woman earns with confidence, the whole household steadies',
    need: 'In many rural villages around Thoothukudi and Tirunelveli, women carry the responsibility of caring for children and elders while lacking formal qualifications or steady local employment.',
    who: 'Women in rural and semi-urban communities seeking practical skills, self-employment opportunities, or a chance to resume interrupted education.',
    approach: 'Hill Charity brings vocational training directly to village neighbourhoods so women do not have to travel far from their families to learn a trade and begin earning.',
    objectives: [
      'Equip women with practical, market-relevant vocational skills close to home.',
      'Encourage women who left school early to return to education and literacy.',
      'Build confidence for small-scale entrepreneurship and household financial independence.',
      'Connect women’s groups with community awareness on health and legal rights.',
    ],
    activities: [
      'Hands-on vocational training workshops held in rural village centres.',
      'Guidance on starting small home-based businesses and managing earnings.',
      'Support and encouragement for continuing formal or adult education.',
      'Community meetings focused on women’s wellbeing, dignity, and mutual support.',
    ],
    everydayTitle: 'Learning together in the village',
    everydayText: 'Sessions bring neighbours together in a welcoming space, practising new skills side by side, sharing experiences, and encouraging each other to take the next step toward self-reliance.',
    focusNote: 'Our motto “Sprout, Blossom and Yield” reflects the patient, steady support needed for women to build lasting livelihoods.',
    photos: [
      { src: '/media/legacy/img-gallery-g7.jpg', alt: 'Women at a community gathering', caption: 'Women gathered at a rural community session' },
      { src: '/media/legacy/img-gallery-g47.jpg', alt: 'Women seated together at the centre', caption: 'A training and community meeting at the centre' },
      { src: '/media/legacy/img-gallery-g33.jpg', alt: 'A workshop session at the centre', caption: 'Group learning and skill-building session' },
    ],
    volunteerNote: 'Skilled trainers, educators, and mentors can lead workshops in tailoring, small-business bookkeeping, digital literacy, or career guidance.',
    donationPackageId: 'welfare',
    donationLabel: 'Support Women & Welfare',
    faqs: [
      { q: 'Where are the women empowerment sessions held?', a: 'Sessions are conducted in rural villages around Thoothukudi and neighbouring areas so participants can attend without long commutes.' },
      { q: 'Can corporate teams support vocational workshops?', a: 'Yes. Organisations can partner with us to fund training materials or host skill-sharing sessions. Visit our Corporate Partnership page to start a conversation.' },
      { q: 'Do you help women continue their formal education?', a: 'Yes. Alongside vocational skills, we encourage and guide women who wish to complete school or college qualifications.' },
    ],
    related: [
      { path: '/awareness', label: 'Awareness Programmes', reason: 'Workshops on women’s health, rights, and family wellbeing' },
      { path: '/child', label: 'Child Development Centres', reason: 'Supporting mothers by caring for children after school' },
    ],
    closingTitle: 'Help a woman turn practical skills into lasting independence.',
  },
  '/child': {
    path: '/child',
    eyebrow: 'Village Learning · Southern Tamil Nadu',
    needTitle: 'Preventing school drop-out before it begins',
    need: 'Children from below-poverty-line households often return from school to homes without quiet study space, academic help, or a reliable evening meal. Small learning gaps quickly turn into discouragement.',
    who: 'School-going children from economically disadvantaged families in rural villages across southern Tamil Nadu.',
    approach: 'Our village Child Development Centres bridge the hours between the school bell and bedtime, combining evening tuition, nutritious meals, sports, and arts under caring local tutors.',
    objectives: [
      'Provide free evening tuition classes to strengthen core school subjects.',
      'Serve a wholesome meal or snack after school so hunger never blocks learning.',
      'Build spoken English confidence, creativity through arts, and teamwork through sports.',
      'Track each student’s progress through school and into college.',
    ],
    activities: [
      'Daily evening tuition and homework support led by dedicated tutors.',
      'Distribution of notebooks, stationery, school bags, and learning kits.',
      'Spoken English sessions, reading circles, and creative arts.',
      'Outdoor games, sports activities, and personal counselling.',
    ],
    everydayTitle: 'A place to study after school',
    everydayText: 'As afternoon fades, children gather with their school bags for an hour of focused lessons, followed by spoken English practice, games on the ground, and a warm meal before heading home.',
    focusNote: 'Consistent after-school support helps first-generation learners stay in school and envision college.',
    photos: [
      { src: '/media/legacy/img-img-gal3.png', alt: 'Schoolchildren holding up new learning kits', caption: 'Students with new notebooks and learning kits' },
      { src: '/media/legacy/img-gallery-g63.jpg', alt: 'Children seated in a classroom lesson', caption: 'Evening study and classroom support' },
      { src: '/media/legacy/img-img-gal5.jpg', alt: 'Children playing on a seesaw', caption: 'Time for play and sports after lessons' },
    ],
    volunteerNote: 'Help children practise spoken English, assist with science and maths homework, or lead weekend art and sports activities.',
    donationPackageId: 'education',
    donationLabel: 'Support Education Kits & Tuition',
    faqs: [
      { q: 'What age groups attend the Child Development Centres?', a: 'Centres welcome school-going children from primary classes through higher secondary school, with ongoing guidance into college.' },
      { q: 'How are learning materials distributed?', a: 'Notebooks, stationery, and school kits are provided directly to students at the start of the academic term and throughout the year as needed.' },
      { q: 'Can I donate educational supplies or fund a centre’s needs?', a: 'Yes. You can contribute via the Education Support option on our Donate page or contact us to arrange supply contributions.' },
    ],
    related: [
      { path: '/abandoned', label: 'Children’s Home', reason: 'Residential care for girls who need a permanent home' },
      { path: '/awareness', label: 'Awareness Programmes', reason: 'Encouraging families to keep daughters in school' },
    ],
    closingTitle: 'Give rural children the encouragement and tools to keep learning.',
  },
  '/feed': {
    path: '/feed',
    eyebrow: 'Food Security · Thoothukudi & Tirunelveli',
    needTitle: 'No fresh meal should go to waste while a neighbour sleeps hungry',
    need: 'Daily-wage workers, elderly people living alone, and families in sudden distress often face days without a reliable cooked meal, even while large quantities of fresh food go unused after community events.',
    who: 'People facing hunger, homelessness, and food insecurity in and around Thoothukudi and Tirunelveli.',
    approach: 'Our Feed the Hungry initiative coordinates with marriage halls, hotels, and community functions to collect fresh, untouched surplus food and distribute it promptly and respectfully, alongside freshly cooked meals sponsored by donors.',
    objectives: [
      'Rescue fresh, surplus cooked food from weddings, hotels, and events.',
      'Distribute meals hygienically and promptly to people in need.',
      'Provide sponsored one-day midday meals for residential children and elders.',
      'Ensure food is shared with warmth and respect, never as an afterthought.',
    ],
    activities: [
      'Rapid collection and quality check of surplus food from local venues.',
      'Direct distribution across neighbourhoods in Thoothukudi and Tirunelveli.',
      'Freshly cooked midday lunches at Hope Children Home and Home for the Aged.',
      'Special festival meals for Pongal, Christmas, and New Year.',
    ],
    everydayTitle: 'From a wedding hall to a shared meal',
    everydayText: 'When a function ends, volunteers and staff pack clean containers of warm rice and curries and head out along familiar routes, turning surplus into nourishment within hours.',
    focusNote: 'Supporters can also sponsor a freshly prepared one-day lunch for all residents at the home.',
    photos: [
      { src: '/media/legacy/img-img-gal18.jpg', alt: 'Serving a warm lunch at the home', caption: 'Serving a freshly prepared midday meal' },
      { src: '/media/legacy/img-img-gal17.jpg', alt: 'Preparing a shared meal in the kitchen', caption: 'Preparing food together in the kitchen' },
      { src: '/media/legacy/img-gallery-g8.jpg', alt: 'Sharing food in the community', caption: 'Distributing packed meals to neighbours' },
    ],
    volunteerNote: 'Join food collection and distribution drives in Thoothukudi or Tirunelveli, or help coordinate with local caterers and halls.',
    donationPackageId: 'one-day-lunch',
    donationLabel: 'Sponsor Meals',
    faqs: [
      { q: 'How can I inform Hill Charity about surplus food from an event?', a: 'Call +91 9944704699 or +91 9952020878 in advance or as soon as your event concludes so our team can coordinate collection.' },
      { q: 'What does a “Sponsor Meals” donation cover?', a: 'It funds a wholesome, freshly cooked midday meal for the children and elderly women at our residential homes.' },
      { q: 'Which areas does Feed the Hungry cover?', a: 'Distribution is active in and around Thoothukudi (Tuticorin) and Tirunelveli.' },
    ],
    related: [
      { path: '/disaster', label: 'Disaster Relief', reason: 'Emergency food and water during floods and crises' },
      { path: '/aged', label: 'Home for the Aged', reason: 'Daily nourishment for elderly residents' },
    ],
    closingTitle: 'Share a warm meal with someone who needs it today.',
  },
  '/disaster': {
    path: '/disaster',
    eyebrow: 'Emergency Response · Tamil Nadu',
    needTitle: 'When floods or crises strike, immediate essentials cannot wait',
    need: 'Coastal and southern districts of Tamil Nadu face seasonal cyclones, heavy flooding, and sudden emergencies that cut off families from clean drinking water, food, and dry shelter.',
    who: 'Families, elders, and vulnerable neighbourhoods displaced or cut off during natural calamities and local emergencies.',
    approach: 'Because Hill Charity is rooted locally in Thoothukudi and Tirunelveli, our team and volunteers can mobilise quickly, packing food, water, and essential kits and reaching affected streets directly.',
    objectives: [
      'Deliver immediate food packets, clean drinking water, and basic medicines.',
      'Supply clothing, blankets, and household essentials to displaced families.',
      'Assist elderly residents and children who are most vulnerable during floods.',
      'Support early recovery so families can return to normal routines.',
    ],
    activities: [
      'On-ground volunteer mobilisation in flood-affected neighbourhoods.',
      'Doorstep and roadside distribution of food, water, and dry rations.',
      'Emergency clothing and hygiene kit distribution.',
      'Coordination with local communities to reach overlooked households.',
    ],
    everydayTitle: 'Showing up when roads are underwater',
    everydayText: 'During heavy rains and relief drives, volunteers gather early to pack rations and drinking water, wading into affected lanes to make sure families with young children and elders are not left waiting.',
    focusNote: 'Community Welfare contributions help keep emergency supplies ready when sudden relief is needed.',
    photos: [
      { src: '/media/legacy/img-gallery-g12.jpg', alt: 'Distributing relief supplies by the roadside', caption: 'Delivering essential supplies directly to families' },
      { src: '/media/legacy/img-gallery-g31.jpg', alt: 'Volunteers carrying relief packets', caption: 'Volunteers reaching neighbourhoods with supplies' },
      { src: '/media/legacy/img-gallery-g43.jpg', alt: 'Handing out relief materials to community members', caption: 'Direct community relief distribution' },
    ],
    volunteerNote: 'Register as a local volunteer to assist with packing, logistics, and relief distribution during emergencies.',
    donationPackageId: 'welfare',
    donationLabel: 'Support Community Relief',
    faqs: [
      { q: 'How are disaster relief funds used?', a: 'Contributions support emergency food packets, drinking water, clothing, and basic supplies distributed directly to affected families.' },
      { q: 'Can volunteers help during local relief drives?', a: 'Yes. Share your city and availability on our Volunteer page so we can reach out when local drives are organised.' },
      { q: 'Does Hill Charity operate outside Thoothukudi during emergencies?', a: 'Our primary response covers Thoothukudi, Tirunelveli, and nearby affected areas in southern Tamil Nadu.' },
    ],
    related: [
      { path: '/feed', label: 'Feed the Hungry', reason: 'Everyday food security and rapid meal distribution' },
      { path: '/volunteer', label: 'Volunteer with us', reason: 'Join our local response network' },
    ],
    closingTitle: 'Stand with families when sudden emergencies strike.',
  },
  '/awareness': {
    path: '/awareness',
    eyebrow: 'Community Outreach · Schools & Villages',
    needTitle: 'Lasting change begins with open, honest conversations',
    need: 'Many challenges faced by children and women, including school drop-out, early marriage, child abuse, and preventable health risks, persist where families lack safe spaces for information and guidance.',
    who: 'Students in schools and colleges, parents, women’s groups, and rural communities across Tamil Nadu.',
    approach: 'Our team conducts respectful, age-appropriate awareness sessions in schools, colleges, and village gatherings, involving educators, local officers, and community leaders.',
    objectives: [
      'Champion girl child education and encourage families to support higher study.',
      'Educate communities on child protection, child abuse prevention, and ending child marriage.',
      'Share practical guidance on HIV awareness, hygiene, and women’s physical and mental wellbeing.',
      'Encourage environmental responsibility and civic pride through youth drives.',
    ],
    activities: [
      'Interactive assemblies and workshops in schools and colleges.',
      'Village discussions with parents and women’s groups.',
      'Youth-led community initiatives such as Clean India drives and Yoga Day.',
      'Creative awareness events including the Trashion Fashion Show.',
    ],
    everydayTitle: 'Conversations in schools and villages',
    everydayText: 'Whether speaking to a hall of students or sitting with parents in a village courtyard, our sessions focus on practical understanding, listening to questions, and connecting families with support.',
    focusNote: 'Awareness work complements our residential care and village centres by addressing root causes before crises occur.',
    photos: [
      { src: '/media/legacy/img-gallery-g61.jpg', alt: 'A school awareness assembly', caption: 'Speaking with students during a school assembly' },
      { src: '/media/legacy/img-gallery-g60.jpg', alt: 'An interactive awareness session', caption: 'Community awareness workshop' },
      { src: '/media/legacy/img-events-e6.jpg', alt: 'Clean India neighbourhood activity', caption: 'Youth and volunteers during a Clean India drive' },
    ],
    volunteerNote: 'Educators, healthcare professionals, and counsellors are welcome to collaborate on school and village awareness sessions.',
    donationPackageId: 'education',
    donationLabel: 'Support Awareness & Education',
    faqs: [
      { q: 'Can schools or colleges invite Hill Charity for an awareness session?', a: 'Yes. Principals, teachers, and student coordinators can reach out through our Contact page to schedule a session.' },
      { q: 'What topics do the sessions cover?', a: 'Topics include girl child education, child protection, preventing child marriage, health and hygiene, HIV awareness, and mental wellbeing.' },
      { q: 'Are sessions conducted in Tamil?', a: 'Yes. Sessions are conducted in Tamil and English depending on the school or village audience.' },
    ],
    related: [
      { path: '/women', label: 'Women Empowerment', reason: 'Turning awareness into practical livelihoods' },
      { path: '/child', label: 'Child Development Centres', reason: 'Supporting students in rural villages every evening' },
    ],
    closingTitle: 'Help spread knowledge that protects children and empowers families.',
  },
};

export const CORE_VALUES = [
  {
    kicker: '01 · Dignity',
    title: 'Care without stigma',
    text: 'Every child, woman, and elder is welcomed with respect, warmth, and personal attention, never treated as a case number.',
  },
  {
    kicker: '02 · Continuity',
    title: 'Staying for the long journey',
    text: 'Support does not stop at basic shelter. We walk alongside girls from primary school through college, and care for elders throughout their later years.',
  },
  {
    kicker: '03 · Education',
    title: 'Learning as freedom',
    text: 'Through Hope Children Home and village Child Development Centres, education opens choices that poverty might otherwise close.',
  },
  {
    kicker: '04 · Community',
    title: 'Rooted in Tamil Nadu',
    text: 'Working closely with families, schools, volunteers, and local supporters in Thoothukudi and Tirunelveli keeps our work grounded and accountable.',
  },
];

export const TIMELINE_MILESTONES = [
  {
    year: '1985 · Foundation',
    title: 'Registration of Hill Organisation for People’s Education',
    text: 'Registered as a charitable trust (Reg. No. 344/85), laying the legal and humanitarian foundation for community service in Tamil Nadu.',
  },
  {
    year: '2014 · Residential Care',
    title: 'Opening Hope Children Home & Home for the Aged in Thoothukudi',
    text: 'Founders Mrs. Brinah Prabhakaran and Mr. Prem Prabhakaran established residential care for abandoned girl children and elderly women without family support.',
  },
  {
    year: 'Rural Outreach',
    title: 'Village Child Development Centres & Women Empowerment',
    text: 'Expanded beyond residential homes into surrounding villages, offering evening tuition, after-school meals, spoken English, and vocational training for women.',
  },
  {
    year: 'Ongoing Mission',
    title: 'Seven Areas of Care across Thoothukudi & Tirunelveli',
    text: 'Today, Hill Charity unites residential care, education, women’s livelihoods, Feed the Hungry, awareness programmes, and local disaster relief.',
  },
];
