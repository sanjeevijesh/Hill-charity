import type { Pool } from 'pg';
import { hashPasswordAsync, hashToken } from './security.ts';
import { publicDeployment } from './client-identity.ts';
import { validTotpSecret } from './totp.ts';
export type AdminAccount={username:string;passwordHash:string;totpSecret?:string;databaseManaged?:boolean};
const SCRYPT_FORMAT = /^scrypt:[^:\s]{8,128}:[a-f0-9]{128}$/;

function validAccount(a: unknown): a is AdminAccount {
  if (!a || typeof a !== 'object') return false;
  const item = a as Record<string, unknown>;
  return (
    typeof item.username === 'string' &&
    !!item.username.trim() &&
    item.username === item.username.trim() &&
    item.username.length <= 100 &&
    typeof item.passwordHash === 'string' &&
    SCRYPT_FORMAT.test(item.passwordHash) &&
    (item.totpSecret === undefined || (typeof item.totpSecret === 'string' && validTotpSecret(item.totpSecret)))
  );
}

export function adminAccounts():AdminAccount[] {
  let accounts:unknown;
  try{
    accounts=process.env.ADMIN_ACCOUNTS_JSON?JSON.parse(process.env.ADMIN_ACCOUNTS_JSON):[{username:process.env.ADMIN_USERNAME,passwordHash:process.env.ADMIN_PASSWORD_HASH,totpSecret:process.env.ADMIN_TOTP_SECRET||undefined}];
    if(!Array.isArray(accounts)||!accounts.length||accounts.length>20)return [];
    if(!accounts.every(validAccount))return [];
    if(new Set(accounts.map(a=>a.username)).size!==accounts.length)return [];
    return accounts.map(({username,passwordHash,totpSecret}) => ({username,passwordHash,totpSecret}));
  }catch{return [];}
}
export function accountEpoch(account:AdminAccount) {
  const base=[process.env.SESSION_SECRET,account.passwordHash,account.username].join(':');
  return hashToken(base+(account.totpSecret?':'+account.totpSecret:''));
}
export function isAdminAuthReady(accounts: AdminAccount[]) {
  if(!accounts.length||(process.env.SESSION_SECRET?.length||0)<32)return false;
  if(publicDeployment()&&process.env.NODE_ENV==='production'){
    try{if(new URL(process.env.SITE_URL||'').protocol!=='https:')return false;}catch{return false;}
    return accounts.every(a=>a.databaseManaged === true || !!a.totpSecret);
  }
  return true;
}
export function adminAuthReady() {
  return isAdminAuthReady(adminAccounts());
}

/**
 * Resolves administrator accounts, storing only scrypt password hashes in PostgreSQL
 * when `ADMIN_PASSWORD` is configured in plain text in the environment.
 */
export async function resolveAdminAccounts(pool: Pool): Promise<AdminAccount[]> {
  // Only operator-provisioned rows enable password-only database authentication.
  const managed = await pool.query<{username:string;password_hash:string}>(
    "SELECT username,password_hash FROM admin_credentials WHERE source_fingerprint='db-admin-v1'");
  if (managed.rowCount) {
    return managed.rows.map(row => ({
      username:row.username, passwordHash:row.password_hash, databaseManaged:true
    })).filter(validAccount);
  }
  const direct = adminAccounts();
  if (direct.length) return direct;
  if (process.env.ADMIN_ACCOUNTS_JSON) return [];

  const username = process.env.ADMIN_USERNAME;
  if (typeof username !== 'string' || !username.trim() || username !== username.trim() || username.length > 100) return [];

  const totpSecret = process.env.ADMIN_TOTP_SECRET || undefined;
  if (totpSecret !== undefined && !validTotpSecret(totpSecret)) return [];

  const plainPassword = process.env.ADMIN_PASSWORD;
  if (typeof plainPassword === 'string' && plainPassword.length > 0) {
    if (plainPassword.length > 256) return [];
    const fingerprint = hashToken([username, plainPassword, process.env.SESSION_SECRET || ''].join(':'));
    const existing = await pool.query<{ password_hash: string; source_fingerprint: string }>(
      'SELECT password_hash, source_fingerprint FROM admin_credentials WHERE username=$1',
      [username]
    );
    if (
      existing.rows[0] &&
      existing.rows[0].source_fingerprint === fingerprint &&
      SCRYPT_FORMAT.test(existing.rows[0].password_hash)
    ) {
      return [{ username, passwordHash: existing.rows[0].password_hash, totpSecret }];
    }
    const passwordHash = await hashPasswordAsync(plainPassword);
    await pool.query(
      'INSERT INTO admin_credentials(username, password_hash, source_fingerprint, updated_at) VALUES($1,$2,$3,now()) ON CONFLICT(username) DO UPDATE SET password_hash=EXCLUDED.password_hash, source_fingerprint=EXCLUDED.source_fingerprint, updated_at=now()',
      [username, passwordHash, fingerprint]
    );
    return [{ username, passwordHash, totpSecret }];
  }

  const stored = await pool.query<{ password_hash: string }>(
    'SELECT password_hash FROM admin_credentials WHERE username=$1',
    [username]
  );
  const hash = stored.rows[0]?.password_hash;
  if (!hash || !SCRYPT_FORMAT.test(hash)) return [];
  return [{ username, passwordHash: hash, totpSecret }];
}
