import { createHash, createHmac, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { RequestError } from './request.ts';

export const SESSION_MAX_AGE_SECONDS = 6 * 3600;

export function hashToken(value: string) { return createHash('sha256').update(value).digest('hex'); }
export function newToken() { return randomBytes(32).toString('base64url'); }
export function validSignature(body: string, signature: string, secret: string) {
  if (!/^[a-f0-9]{64}$/.test(signature) || !secret) return false;
  return timingSafeEqual(Buffer.from(signature, 'hex'), createHmac('sha256', secret).update(body).digest());
}
export function verifyPassword(password: string, encoded: string) {
  const [kind, salt, hash] = (encoded || '').split(':');
  if (kind !== 'scrypt' || !salt || !/^[a-f0-9]{128}$/.test(hash || '') || password.length > 256) {
    scryptSync('dummy-fallback-pass', 'dummy-salt-constant', 64);
    return false;
  }
  const actual = scryptSync(password, salt, 64);
  return timingSafeEqual(actual, Buffer.from(hash, 'hex'));
}
export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const key = await new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, (error, derived) => (error ? reject(error) : resolve(derived)))
  );
  return `scrypt:${salt}:${key.toString('hex')}`;
}
export async function verifyPasswordAsync(password:string,encoded:string) {
  const [kind,salt,hash]=(encoded || '').split(':');
  if(kind!=='scrypt'||!salt||salt.length>128||!/^[a-f0-9]{128}$/.test(hash||'')||password.length>256) {
    await new Promise<Buffer>((resolve,reject)=>scrypt('dummy-pass','dummy-salt-constant',64,(error,key)=>error?reject(error):resolve(key))).catch(()=>{});
    return false;
  }
  try{const actual=await new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,64,(error,key)=>error?reject(error):resolve(key)));return timingSafeEqual(actual,Buffer.from(hash,'hex'));}catch{return false;}
}
export function timingSafeEqualStrings(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = createHash('sha256').update(a).digest();
  const hashB = createHash('sha256').update(b).digest();
  return timingSafeEqual(hashA, hashB);
}
export function sessionCookieOptions(maxAgeSeconds = SESSION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true' || process.env.SITE_URL?.startsWith('https://'),
    sameSite: 'strict' as const,
    path: '/',
    maxAge: maxAgeSeconds
  };
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  let configured:URL;try{configured=new URL(process.env.SITE_URL||request.url);}catch{return false;}
  const allowed = new Set([configured.origin]);
  if (['localhost','127.0.0.1','[::1]'].includes(configured.hostname)) {
    for (const host of ['localhost','127.0.0.1','[::1]']) allowed.add(`${configured.protocol}//${host}${configured.port ? ':'+configured.port : ''}`);
    const target = new URL(request.url);
    if (process.env.NODE_ENV === 'development' && target.protocol === configured.protocol && ['localhost','127.0.0.1','[::1]'].includes(target.hostname)) {
      // Next development can select another port when the configured port is busy.
      // Permit only this request's loopback port, never arbitrary origins or ports.
      for (const host of ['localhost','127.0.0.1','[::1]']) allowed.add(`${target.protocol}//${host}${target.port ? ':'+target.port : ''}`);
    }
  }
  return allowed.has(origin);
}
export function publicError(error: unknown) {
  if (error instanceof RequestError) return {message:error.message,status:error.status};
  if (error instanceof Error && error.message === 'CONFLICT') return { message: 'Another edit was saved. Reload before saving your changes.', status: 409 };
  return { message: 'Unable to complete the request. Please try again.', status: 500 };
}
