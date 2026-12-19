import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import nextEnv from '@next/env';
import pg from 'pg';
import { databaseConnection } from '../lib/database-config.ts';
import { hashPasswordAsync } from '../lib/security.ts';
import { adminAccounts } from '../lib/admin-accounts.ts';

async function readPassword() {
  if (!process.stdin.isTTY) throw Error('Run this command in an interactive terminal.');
  const silent = new Writable({write(_chunk,_encoding,done){done();}});
  const reader = createInterface({input:process.stdin,output:silent,terminal:true});
  try {
    process.stdout.write('New password (15–256 characters, input hidden): ');
    const password = await reader.question('');
    process.stdout.write('\nConfirm password: ');
    const confirmation = await reader.question('');
    process.stdout.write('\n');
    if (password !== confirmation) throw Error('Passwords differ.');
    if (password.length < 15 || password.length > 256) throw Error('Use 15–256 characters.');
    return password;
  } finally { reader.close(); }
}

export async function saveAdmin(pool, action, username, password) {
  const hash = await hashPasswordAsync(password);
  // A legacy account may exist only in the environment until its first replacement.
  const legacy = adminAccounts().some(account => account.username === username) ||
    (process.env.ADMIN_USERNAME === username && !!process.env.ADMIN_PASSWORD);
  if (action === 'add' && legacy) throw Error('Account exists. Use replace.');
  const sql = action === 'add' || legacy
    ? "INSERT INTO admin_credentials(username,password_hash,source_fingerprint) VALUES($1,$2,'db-admin-v1') " +
      (action === 'add' ? 'ON CONFLICT DO NOTHING' : "ON CONFLICT(username) DO UPDATE SET password_hash=excluded.password_hash,source_fingerprint='db-admin-v1',updated_at=now()")
    : "UPDATE admin_credentials SET password_hash=$2,source_fingerprint='db-admin-v1',updated_at=now() WHERE username=$1";
  const result = await pool.query(sql,[username,hash]);
  if (!result.rowCount) throw Error(action === 'add' ? 'Account exists. Use replace.' : 'Unknown username. Use add.');
}

import { pathToFileURL } from 'node:url';
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  nextEnv.loadEnvConfig(process.cwd());
  const [action,username,...extra] = process.argv.slice(2);
  let pool;
  try {
    if (!['add','replace'].includes(action) || !/^[A-Za-z0-9._-]{2,80}$/.test(username || '') || extra.length)
      throw Error('Usage: npm run admin -- add USERNAME or npm run admin -- replace USERNAME');
    const password = await readPassword();
    pool = new pg.Pool(databaseConnection(process.env.DATABASE_URL,process.env.DATABASE_SSL_CA));
    await saveAdmin(pool,action,username,password);
    console.log('Admin saved. Sign in with your username and password.');
  } catch (error) {
    console.error(error.code ? 'Database operation failed. Check the connection and run the database migration.' : error.message);
    process.exitCode=1;
  } finally { await pool?.end(); }
}
