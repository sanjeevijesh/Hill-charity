import { FaqExplorer } from './faq-explorer';
import { buildFaq, faqStructuredData, serializeFaqJsonLd } from '@/lib/faq';
import type { Site } from '@/lib/model';
export function FaqContent({site}:{site:Site}) {
  const entries=buildFaq(site);
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:serializeFaqJsonLd(faqStructuredData(entries,site,process.env.SITE_URL||'https://www.hillcharity.com'))}}/><FaqExplorer entries={entries}/></>;
}
