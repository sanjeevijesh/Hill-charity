'use client';
import { BookOpen, CalendarDays, CheckCircle2, Heart, Mail, MapPin, Phone, ShieldCheck, Sparkles, Users } from 'lucide-react';
import type { Page, Site } from '@/lib/model';
import { CORE_VALUES, PROGRAMME_DOSSIERS, TIMELINE_MILESTONES } from '@/lib/programme-content';
import { locationMaps } from '@/lib/location-maps';
import { Go } from './front-page';
import { Photo, url } from './journal';
import { Reveal } from './motion';
import { whatsappNumber } from './giving-contact';

export function ValuesBand({ title = 'What guides our care', eyebrow = 'Our values' }: { title?: string; eyebrow?: string }) {
  return (
    <section className="values-band band">
      <div className="wrap">
        <Reveal>
          <span className="kicker">{eyebrow}</span>
          <h2>{title}</h2>
        </Reveal>
        <div className="values-grid">
          {CORE_VALUES.map((v, i) => (
            <Reveal key={v.kicker} delay={i * 75} className="value-item">
              <small>{v.kicker}</small>
              <h3>{v.title}</h3>
              <p>{v.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function QuoteBand({ quote, author }: { quote: string; author: string }) {
  return (
    <section className="editorial-quote">
      <div className="wrap">
        <Reveal variant="fade">
          <blockquote>
            <p>“{quote}”</p>
            <footer>{author}</footer>
          </blockquote>
        </Reveal>
      </div>
    </section>
  );
}

export function TimelineBand() {
  return (
    <section className="timeline-band band">
      <div className="wrap prose">
        <Reveal>
          <span className="kicker">Our journey</span>
          <h2>How Hill Charity grew</h2>
          <p>From trust registration in 1985 to residential homes and village centres across southern Tamil Nadu, every step has grown out of direct community need.</p>
        </Reveal>
        <div className="timeline">
          {TIMELINE_MILESTONES.map((m, i) => (
            <Reveal key={m.year} delay={i * 80} className="timeline-item">
              <small>{m.year}</small>
              <h3>{m.title}</h3>
              <p>{m.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function AboutDocumentary({ site }: { site: Site }) {
  return (
    <>
      <ValuesBand title="The principles behind every home and centre" eyebrow="Core humanitarian values" />
      <QuoteBand quote="Sprout, Blossom and Yield: giving every child and woman the time, care, and education to flourish." author="Hill Charity Motto · Thoothukudi" />
      <TimelineBand />
      <section className="band sand">
        <div className="wrap dossier-grid">
          <Reveal className="dossier-card">
            <span className="kicker">Communities served</span>
            <h3>Thoothukudi, Tirunelveli &amp; surrounding villages</h3>
            <p>Our work is anchored in southern Tamil Nadu, serving orphaned and abandoned girl children, elderly women without family support, rural students, women seeking livelihoods, and families facing hunger or seasonal floods.</p>
            <Go href="/causes">Explore all seven programmes</Go>
          </Reveal>
          <Reveal delay={90} className="dossier-card">
            <span className="kicker">Team &amp; volunteers</span>
            <h3>People who make daily care possible</h3>
            <p>Residential carers, village tutors, cooks, community coordinators, and local volunteers work side by side so children feel at home and elders are treated with patience and warmth.</p>
            <Go href="/volunteer">Join as a volunteer</Go>
          </Reveal>
        </div>
      </section>
      <section className="band">
        <div className="wrap pair">
          <Reveal variant="scale">
            <Photo src="/media/legacy/img-gallery-g38.jpg" alt="Local officers visiting Hill Charity" />
          </Reveal>
          <Reveal delay={80}>
            <span className="kicker">Transparency &amp; accountability</span>
            <h2>Registered care you can visit and verify</h2>
            <p>{site.settings.legalName} operates under registration number {site.settings.registration}. Supporters are welcome to contact our office, visit our centres by prior arrangement, or request annual information directly from our team.</p>
            <div className="actions">
              <Go href="/contact">Contact our offices</Go>
              <Go href="/donate" solid>Support our mission</Go>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

export function OurWorkShowcase({ site }: { site: Site }) {
  const programmes = site.pages.filter((p) => p.kind === 'programme' && !p.hidden);
  return (
    <div className="programme-showcase">
      {programmes.map((p, i) => {
        const d = PROGRAMME_DOSSIERS[p.path];
        const alt = i % 2 === 1;
        return (
          <section key={p.path} className={`programme-row ${alt ? 'alt flipped' : ''}`}>
            <div className="wrap pair">
              <Reveal variant="scale">
                <Photo src={p.heroImage} alt={p.heroAlt} />
              </Reveal>
              <Reveal delay={80}>
                <span className="kicker">{String(i + 1).padStart(2, '0')} · {d?.eyebrow || 'Hill Charity Programme'}</span>
                <h2>{p.heroTitle}</h2>
                <p>{d ? d.need : p.heroSummary}</p>
                {d && (
                  <div className="programme-meta">
                    <span><Users size={15} /> {d.who.split(' from ')[0].split(' in ')[0]}</span>
                    <span><Sparkles size={15} /> {d.activities.length} core services</span>
                  </div>
                )}
                <div className="actions">
                  <Go href={p.path} solid>{site.settings.programmeLabel}</Go>
                  {d && <Go href={`/donate?package=${encodeURIComponent(d.donationPackageId)}`}>{d.donationLabel}</Go>}
                </div>
              </Reveal>
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function ProgrammeDossierView({ site, page }: { site: Site; page: Page }) {
  const d = PROGRAMME_DOSSIERS[page.path];
  if (!d) return null;
  return (
    <>
      <section className="band sand">
        <div className="wrap dossier-grid">
          <Reveal>
            <span className="kicker">{d.eyebrow}</span>
            <h2>{d.needTitle}</h2>
            <p>{d.need}</p>
            <p><strong>Who this programme supports:</strong> {d.who}</p>
          </Reveal>
          <Reveal delay={90} className="dossier-card">
            <span className="kicker">Programme objectives</span>
            <h3>What we work toward</h3>
            <ul className="dossier-list">
              {d.objectives.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="band">
        <div className="wrap dossier-grid">
          <Reveal className="dossier-card">
            <span className="kicker">How we support</span>
            <h3>Our approach</h3>
            <p>{d.approach}</p>
            <p>{d.focusNote}</p>
          </Reveal>
          <Reveal delay={90}>
            <span className="kicker">Activities &amp; services</span>
            <h3>What happens day to day</h3>
            <ul className="dossier-list">
              {d.activities.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="band sand">
        <div className="wrap">
          <Reveal>
            <span className="kicker">Everyday life</span>
            <h2>{d.everydayTitle}</h2>
            <p>{d.everydayText}</p>
          </Reveal>
          <div className="dossier-photos">
            {d.photos.map((ph, i) => (
              <Reveal key={ph.src} delay={i * 75} variant="scale">
                <figure>
                  <Photo src={ph.src} alt={ph.alt} />
                  <figcaption>{ph.caption}</figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap dossier-grid">
          <Reveal className="dossier-card">
            <span className="kicker">Volunteer</span>
            <h3>Give your time</h3>
            <p>{d.volunteerNote}</p>
            <Go href="/volunteer">Apply to volunteer</Go>
          </Reveal>
          <Reveal delay={90} className="dossier-card">
            <span className="kicker">Contribute</span>
            <h3>{d.donationLabel}</h3>
            <p>Every contribution helps sustain meals, shelter, education, and attentive care without interruption.</p>
            <Go href={`/donate?package=${encodeURIComponent(d.donationPackageId)}`} solid>Give towards this work</Go>
          </Reveal>
        </div>
      </section>

      <section className="faq-inline">
        <div className="wrap questions pair">
          <Reveal>
            <span className="kicker">Common questions</span>
            <h2>About {page.navLabel}</h2>
            <Go href="/faq">View all FAQs</Go>
          </Reveal>
          <div>
            {d.faqs.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="closing pair">
        <Photo src={d.photos[0]?.src || page.heroImage} alt={d.photos[0]?.alt || page.heroAlt} />
        <Reveal>
          <Heart size={32} />
          <h2>{d.closingTitle}</h2>
          <div className="actions">
            <Go solid href={`/donate?package=${encodeURIComponent(d.donationPackageId)}`}>Support {page.navLabel}</Go>
            <Go href="/causes">All seven programmes</Go>
          </div>
        </Reveal>
      </section>
    </>
  );
}

export function DonationProcessBand({ site }: { site: Site }) {
  return (
    <>
      <section className="band sand">
        <div className="wrap">
          <Reveal>
            <span className="kicker">How giving works</span>
            <h2>Simple, transparent manual transfers</h2>
            <p>Every donation is verified by our team before a receipt is issued, ensuring accurate records for your contribution.</p>
          </Reveal>
          <div className="step-guide">
            <Reveal className="step-card">
              <small>Step 01</small>
              <h3>Choose a cause &amp; amount</h3>
              <p>Select a specific programme, such as meals, education, or elder care, or enter a custom contribution amount.</p>
            </Reveal>
            <Reveal delay={75} className="step-card">
              <small>Step 02</small>
              <h3>Transfer via UPI or bank</h3>
              <p>Complete your transfer using the verified UPI ID, QR code, or bank details shown in the donation box.</p>
            </Reveal>
            <Reveal delay={150} className="step-card">
              <small>Step 03</small>
              <h3>Submit reference &amp; request receipt</h3>
              <p>Enter your UTR or transaction reference so our team can verify the transfer and prepare your receipt.</p>
            </Reveal>
          </div>
        </div>
      </section>
      <section className="band">
        <div className="wrap questions pair">
          <Reveal>
            <span className="kicker">Donation questions</span>
            <h2>Need help with a transfer?</h2>
            <p>For donation enquiries or receipt requests, call {site.settings.phones[0]} or email {site.settings.email}.</p>
            <Go href="/refund-policy">Donation enquiries &amp; refunds</Go>
          </Reveal>
          <div>
            <details>
              <summary>How is my donation verified?</summary>
              <p>After you submit your transaction ID or UTR, our accounts team matches it against bank records and marks your contribution as verified.</p>
            </details>
            <details>
              <summary>Can I give to mark a birthday, memorial, or festival?</summary>
              <p>Yes. Select Memorial Donation, Birthday Celebration, Prayer Donation, or Festival Support in the cause selector above.</p>
            </details>
            <details>
              <summary>How does monthly child sponsorship work?</summary>
              <p>Monthly sponsorship begins as an enquiry below. Our team contacts you directly to confirm current needs and arrangements.</p>
            </details>
          </div>
        </div>
      </section>
    </>
  );
}

export function ParticipationGuideBand({ page }: { page: Page }) {
  const isVolunteer = page.path === '/volunteer';
  const isCorporate = page.path === '/corporate';
  const steps = isVolunteer
    ? [
        { k: '01 · Share your availability', t: 'Tell us how you would like to help', d: 'Use the form above to share your city, preferred dates, and skills, from tutoring to elder companionship.' },
        { k: '02 · Speak with our coordinator', t: 'Match with a real local need', d: 'Our team will contact you to discuss ongoing schedules at Hope Children Home, the Home for the Aged, or village centres.' },
        { k: '03 · Join the community', t: 'Show up with consistency', d: 'Whether for a weekend activity or regular mentoring, steady presence makes the greatest difference.' },
      ]
    : isCorporate
      ? [
          { k: '01 · Start a conversation', t: 'Share your organisation’s goals', d: 'Tell us whether your team is interested in funding education kits, sponsoring meals, or employee volunteering.' },
          { k: '02 · Align on scope', t: 'Confirm verified programme needs', d: 'We share clear, current requirements across our seven programmes and arrange an office or centre visit if helpful.' },
          { k: '03 · Build lasting impact', t: 'Follow progress with transparency', d: 'Receive updates on the initiatives your organisation supports in Thoothukudi and Tirunelveli.' },
        ]
      : [
          { k: '01 · Special occasions', t: 'Celebrate with a shared meal', d: 'Mark birthdays, anniversaries, or memorials by sponsoring a midday lunch for children and elders.' },
          { k: '02 · Educational support', t: 'Keep girls in school & college', d: 'Contribute toward notebooks, uniforms, tuition, or monthly child sponsorship.' },
          { k: '03 · Festival joy', t: 'Share Pongal & Christmas warmth', d: 'Support festive meals, sweets, and new clothes during seasonal celebrations.' },
        ];

  return (
    <section className="band sand">
      <div className="wrap">
        <Reveal>
          <span className="kicker">What to expect</span>
          <h2>{isVolunteer ? 'How volunteering works' : isCorporate ? 'How partnerships begin' : 'Meaningful ways to give individually'}</h2>
        </Reveal>
        <div className="step-guide">
          {steps.map((s, i) => (
            <Reveal key={s.k} delay={i * 75} className="step-card">
              <small>{s.k}</small>
              <h3>{s.t}</h3>
              <p>{s.d}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ContactOfficesBand({ site }: { site: Site }) {
  const s = site.settings;
  const phone = whatsappNumber(s.social);
  return (
    <section className="band sand">
      <div className="wrap">
        <Reveal>
          <span className="kicker">Direct channels</span>
          <h2>Reach our team in Tamil Nadu</h2>
          <p>Whether you have a question about a donation, wish to visit one of our homes, or want to volunteer, our team is happy to help.</p>
        </Reveal>
        <div className="office-cards">
          {(s.locations || []).map((loc, i) => (
            <Reveal key={loc.id} delay={i * 80} className="office-card">
              <small>{i === 0 ? 'Head Office' : 'Regional Office'}</small>
              <h3>{loc.name}</h3>
              <address>{loc.address}</address>
              <div className="actions">
                <Go href={locationMaps(loc).openUrl}>Directions in Google Maps</Go>
              </div>
            </Reveal>
          ))}
        </div>
        <div className="step-guide">
          <div className="step-card">
            <small>Telephone</small>
            <h3>Call us directly</h3>
            {s.phones.map((n) => (
              <p key={n}><a href={'tel:' + n.replace(/\s/g, '')}><Phone size={15} /> {n}</a></p>
            ))}
          </div>
          <div className="step-card">
            <small>Email</small>
            <h3>Write to our team</h3>
            <p><a href={'mailto:' + s.email}><Mail size={15} /> {s.email}</a></p>
          </div>
          <div className="step-card">
            <small>Quick message</small>
            <h3>WhatsApp &amp; FAQs</h3>
            {phone && <p><a href={'https://wa.me/' + phone}><CheckCircle2 size={15} /> Message on WhatsApp</a></p>}
            <Go href="/faq">Browse FAQs</Go>
          </div>
        </div>
      </div>
    </section>
  );
}

export function AlumniEditorialBand({ site }: { site: Site }) {
  return (
    <section className="band sand">
      <div className="wrap">
        <Reveal>
          <span className="kicker">Long-term journeys</span>
          <h2>From village tuition to higher education</h2>
          <p>To protect the privacy and dignity of vulnerable residents and young people, Hill Charity only publishes named individual profiles with explicit consent. Here is how our long-term support works.</p>
        </Reveal>
        <div className="step-guide">
          <Reveal className="step-card">
            <small>Stage 01 · School</small>
            <h3>Foundational learning</h3>
            <p>Girls at Hope Children Home and children at our village centres receive daily tuition, uniforms, books, and encouragement.</p>
          </Reveal>
          <Reveal delay={75} className="step-card">
            <small>Stage 02 · Transition</small>
            <h3>College &amp; hostel care</h3>
            <p>When students finish Class 12, we help with college applications, scholarships, and safe hostel accommodation.</p>
          </Reveal>
          <Reveal delay={150} className="step-card">
            <small>Stage 03 · Independence</small>
            <h3>Careers &amp; confidence</h3>
            <p>Young women step into nursing, teaching, office administration, and skilled trades, supporting themselves and their families.</p>
          </Reveal>
        </div>
        <div className="actions" style={{ marginTop: 28 }}>
          <Go href="/donate#sponsorship" solid>Enquire about child sponsorship</Go>
          <Go href="/impact">Explore our impact</Go>
        </div>
      </div>
    </section>
  );
}

export function ResourceContextBand({ page }: { page: Page }) {
  const map: Record<string, { kicker: string; title: string; points: string[] }> = {
    '/annual': {
      kicker: 'Accountability & records',
      title: 'Requesting annual reports',
      points: [
        'Hill Organisation for People’s Education (Reg. No. 344/85) maintains programme and financial records at our Thoothukudi head office.',
        'Supporters, partners, and prospective donors can request published annual information by contacting our team directly.',
      ],
    },
    '/news': {
      kicker: 'Community newsletters',
      title: 'Stay connected with our work',
      points: [
        'Our Events and Photo Journal pages showcase recent celebrations, awareness sessions, and community activities.',
        'Contact our team to receive periodic updates or arrange a visit to our centres.',
      ],
    },
    '/press': {
      kicker: 'Media & communications',
      title: 'Press enquiries & verified facts',
      points: [
        'Journalists and community partners can reach our Thoothukudi office for verified information about our seven programmes.',
        'We ask all media partners to respect the privacy and dignity of children and elderly residents in our care.',
      ],
    },
  };
  const info = map[page.path];
  if (!info) return null;
  return (
    <section className="band sand">
      <div className="wrap prose">
        <Reveal>
          <span className="kicker">{info.kicker}</span>
          <h2>{info.title}</h2>
          {info.points.map((pt) => (
            <p key={pt}>{pt}</p>
          ))}
          <div className="actions">
            <Go href="/contact" solid>Contact our team</Go>
            <Go href="/events">View recent events</Go>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
