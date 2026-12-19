import Link from 'next/link';
export default function NotFound(){
  return <main className="not-found"><span>Hill Charity · 404</span><h1>Let’s find your way back.</h1><p>We couldn’t find the page you requested.</p><Link href="/" className="button">Return home</Link></main>;
}
