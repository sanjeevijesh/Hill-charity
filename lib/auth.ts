import { cookies } from 'next/headers';
import { db } from './db';
import { hashToken, sessionCookieOptions, SESSION_MAX_AGE_SECONDS } from './security';
import { accountEpoch, isAdminAuthReady, resolveAdminAccounts } from './admin-accounts';

export const COOKIE = 'hill_admin_session';
export { sessionCookieOptions, SESSION_MAX_AGE_SECONDS };

export async function adminIdentity(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !regexToken.test(token)) return null;
  const p = await db();
  const accounts = await resolveAdminAccounts(p);
  if (!isAdminAuthReady(accounts)) return null;
  const { rows } = await p.query('SELECT auth_epoch FROM admin_sessions WHERE token_hash=$1 AND expires_at>now()', [hashToken(token)]);
  return accounts.find(account => accountEpoch(account) === rows[0]?.auth_epoch)?.username || null;
}

const regexToken = /^[A-Za-z0-9_-]{43}$/;
export async function isAdmin() { return await adminIdentity() !== null; }
export async function requireAdmin() { if (!await isAdmin()) throw new Error('UNAUTHORIZED'); }
