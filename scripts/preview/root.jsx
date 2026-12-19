import {SiteView} from '../../components/site-view';
import {FaqExplorer} from '../../components/faq-explorer';
export default function Root({faq,...props}){
  return <SiteView {...props}>{faq && <FaqExplorer entries={faq}/>}</SiteView>;
}
