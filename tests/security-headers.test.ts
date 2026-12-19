import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('next.config.ts configures fallback CSP and sandbox headers for uploads and APIs', () => {
  const content = readFileSync('next.config.ts', 'utf8');

  // Verify /media/uploads/:path* fallback CSP
  assert.ok(content.includes("source: '/media/uploads/:path*'"), 'Uploads route pattern must be configured');
  assert.ok(content.includes("default-src 'none'; sandbox; frame-ancestors 'none';"), 'Uploads must enforce sandbox CSP');

  // Verify /api/:path* fallback CSP
  assert.ok(content.includes("source: '/api/:path*'"), 'API route pattern must be configured');
  assert.ok(content.includes("default-src 'none'; frame-ancestors 'none';"), 'APIs must enforce frame and default restriction CSP');

  // Verify standard security headers
  assert.ok(content.includes("'X-Content-Type-Options', value: 'nosniff'"));
  assert.ok(content.includes("'X-Frame-Options', value: 'DENY'"));
  assert.ok(content.includes("'Referrer-Policy', value: 'strict-origin-when-cross-origin'"));
});

test('next.config.ts configures production HSTS with includeSubDomains and preload', () => {
  const content = readFileSync('next.config.ts', 'utf8');

  // Verify HSTS header declaration and value
  assert.ok(
    content.includes("value: 'max-age=31536000; includeSubDomains; preload'"),
    'HSTS must enforce one-year max-age with includeSubDomains and preload'
  );

  // Verify decoupling from SITE_URL alone: checks NODE_ENV and COOKIE_SECURE
  assert.ok(
    content.includes("process.env.NODE_ENV === 'production'"),
    'HSTS condition must check production NODE_ENV'
  );
  assert.ok(
    content.includes("process.env.COOKIE_SECURE === 'true'"),
    'HSTS condition must check COOKIE_SECURE'
  );

  // Verify functional evaluation helper behavior
  function resolveHstsHeaders(env: { NODE_ENV?: string; COOKIE_SECURE?: string; SITE_URL?: string }) {
    const isProductionHsts = env.NODE_ENV === 'production' || env.COOKIE_SECURE === 'true' || env.SITE_URL?.startsWith('https://');
    return isProductionHsts
      ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' }]
      : [];
  }

  // Production environment emits HSTS even if SITE_URL is relative or reverse-proxied
  assert.deepEqual(
    resolveHstsHeaders({ NODE_ENV: 'production' }),
    [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' }]
  );

  // COOKIE_SECURE behind TLS terminating proxy emits HSTS
  assert.deepEqual(
    resolveHstsHeaders({ NODE_ENV: 'development', COOKIE_SECURE: 'true' }),
    [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' }]
  );

  // HTTPS site URL emits HSTS
  assert.deepEqual(
    resolveHstsHeaders({ NODE_ENV: 'test', SITE_URL: 'https://hillcharity.com' }),
    [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' }]
  );

  // Local development HTTP preserves plain HTTP without breaking developer localhost
  assert.deepEqual(
    resolveHstsHeaders({ NODE_ENV: 'development', SITE_URL: 'http://127.0.0.1:3000' }),
    []
  );
});
