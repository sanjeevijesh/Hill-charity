import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { COOKIE, sessionCookieOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { hashToken, sameOrigin } from '@/lib/security';

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Request not allowed.' }, { status: 403 });
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  try {
    if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) {
      await (await db()).query('DELETE FROM admin_sessions WHERE token_hash=$1', [hashToken(token)]);
    }
  } catch {
    return NextResponse.json({ error: 'Server sign-out could not be confirmed.' }, { status: 503 });
  } finally {
    jar.set(COOKIE, '', { ...sessionCookieOptions(0), maxAge: 0, expires: new Date(0) });
    jar.delete({ name: COOKIE, path: '/' });
  }
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
