import {NextRequest,NextResponse} from 'next/server';
export function proxy(request:NextRequest){
  const nonce=Buffer.from(crypto.randomUUID()).toString('base64');
  const csp=["default-src 'self'",`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${process.env.NODE_ENV==='development'?" 'unsafe-eval'":''} https://checkout.razorpay.com`,"style-src 'self' 'unsafe-inline'","img-src 'self' data: blob: https:","font-src 'self'","connect-src 'self' https://*.razorpay.com https://razorpay.com","frame-src https://*.razorpay.com https://www.youtube-nocookie.com https://player.vimeo.com https://maps.google.com https://www.google.com https://www.openstreetmap.org","object-src 'none'","base-uri 'self'","form-action 'self'","frame-ancestors 'none'"].join('; ');
  const headers=new Headers(request.headers);headers.set('x-nonce',nonce);headers.set('Content-Security-Policy',csp);
  const response=NextResponse.next({request:{headers}});response.headers.set('Content-Security-Policy',csp);
  if(request.nextUrl.pathname.startsWith('/edit/'))response.headers.set('Cache-Control','private, no-store');
  return response;
}
export const config={matcher:['/((?!api(?:/|$)|_next(?:/|$)|media(?:/|$)|fonts(?:/|$)|robots.txt|sitemap.xml|favicon.ico).*)']};
