import type { Metadata } from 'next';
import './hill.css';
export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || 'https://www.hillcharity.com'),
  title: 'HillCharity',
  description: 'Supporting children, women, and elderly people through education, shelter, and compassionate care in Tamil Nadu.',
  icons: { icon: [{ url: '/media/legacy/original-favicon.ico', type: 'image/x-icon' }] }
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="preload" href="/fonts/latin-1.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/latin-2.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="stylesheet" href="/fonts/fonts.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
