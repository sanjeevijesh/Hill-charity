export interface RobotsRule {
  userAgent: string;
  allow?: string;
  disallow?: string[];
}

export interface RobotsResult {
  rules: RobotsRule[];
  sitemap: string;
  host: string;
}

export function buildRobotsConfig(origin: string): RobotsResult {
  const siteUrl = origin.replace(/\/$/, '');
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/edit/',
          '/api/',
          '/media/uploads/'
        ]
      }
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl
  };
}
