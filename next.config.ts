import type { NextConfig } from 'next';
import inventory from './data/legacy-inventory.json';
const config: NextConfig = {
  agentRules: false,
  poweredByHeader: false,
  serverExternalPackages: ['pg', 'sharp'],
  images: {
    formats: ['image/webp'],
    qualities: [75, 90, 95, 100],
  },
  outputFileTracingIncludes: { '/api/donations/receipt': ['public/fonts/*.ttf', 'public/media/legacy/img-logo-logo.png'] },
  experimental: {
    serverActions: { bodySizeLimit: '2mb' },
    agentUpgrade: 'security'
  },
  async redirects() {
    return [
      { source: '/nesakarangal-charity-in-tuticorin', destination: '/hill-charity-in-tuticorn', permanent: true },
      { source: '/nesakarangal-charity-in-tuticorin.html', destination: '/hill-charity-in-tuticorn', permanent: true },
      { source: '/index.html', destination: '/', permanent: true },
      { source: '/index', destination: '/', permanent: true },
      { source: '/:slug.html', destination: '/:slug', permanent: true },
      ...inventory.assets.filter(asset=>asset.status===200&&new URL(asset.source).hostname==='hillcharity.com').map(asset=>({source:new URL(asset.source).pathname,destination:asset.local,permanent:true}))
    ];
  },
  async headers() {
    const isProductionHsts = process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true' || process.env.SITE_URL?.startsWith('https://');
    return [
      {
        source: '/:path*',
        headers: [
          ...(isProductionHsts ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' }] : []),
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ]
      },
      {
        source: '/fonts/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ]
      },
      {
        source: '/media/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ]
      },
      {
        source: '/media/uploads/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "default-src 'none'; sandbox; frame-ancestors 'none';" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }
        ]
      },
      {
        source: '/api/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "default-src 'none'; frame-ancestors 'none';" },
          { key: 'Cache-Control', value: 'private, no-store' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' }
        ]
      },
      {
        source: '/edit/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' }
        ]
      }
    ];
  }
};
export default config;
