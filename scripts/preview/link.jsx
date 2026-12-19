import {url} from '../../components/journal';
export default function Link({href,children,...attrs}){return <a href={url(href)} {...attrs}>{children}</a>}
