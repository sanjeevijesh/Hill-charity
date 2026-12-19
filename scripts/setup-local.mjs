import {databaseConnection} from '../lib/database-config.ts';
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync, openSync, closeSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash, randomBytes, scryptSync } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import pg from 'pg';
import {migrateDatabase} from './migrate-db.mjs';
import {parseEnv} from 'node:util';

const root = process.cwd();
const local = resolve(root, '.local');
mkdirSync(local, { recursive: true });
const bin = process.env.POSTGRES_BIN || (process.platform === 'win32' ? 'C:/Program Files/PostgreSQL/18/bin' : '/usr/lib/postgresql/18/bin');
const exe = (name) => join(bin, name + (process.platform === 'win32' ? '.exe' : ''));
const cluster = resolve(local, 'postgres');
const run = (name, args) => {
  const fd=openSync(resolve(local,'bootstrap.log'),'a',0o600);
  let r;
  try { r=spawnSync(exe(name), args, { encoding: 'utf8', windowsHide: true, stdio: ['ignore',fd,fd] }); }
  finally { closeSync(fd); }
  if (r.status !== 0) throw new Error(`${name} failed. See .local/bootstrap.log.`);
};
if (process.argv.includes('--stop')) {
  if (existsSync(join(cluster, 'postmaster.pid'))) run('pg_ctl', ['-D', cluster, '-m', 'fast', 'stop']);
  console.log('Project PostgreSQL stopped.');
  process.exit(0);
}
const envPath = resolve(root, '.env.local');
let original = existsSync(envPath) ? readFileSync(envPath, 'utf8') : '';
const originalValues=parseEnv(original);
const values={...originalValues};
let access;
if (!values.ADMIN_PASSWORD_HASH && !values.ADMIN_PASSWORD) {
  const password = randomBytes(18).toString('base64url');
  values.ADMIN_USERNAME ||= 'hilladmin';
  values.ADMIN_PASSWORD = password;
  access = `Local Hill Charity administrator\nURL: http://localhost:3000/edit/admin\nUsername: ${values.ADMIN_USERNAME}\nPassword: ${password}\n\nKeep this file private. Re-run setup without deleting .env.local to preserve access.\n`;
}
values.SESSION_SECRET ||= randomBytes(48).toString('hex');
values.SITE_URL ||= 'http://localhost:3000';
values.COOKIE_SECURE ||= 'false';
if (!values.DATABASE_URL) {
  if (!existsSync(exe('initdb'))) throw new Error('Set DATABASE_URL in .env.local or POSTGRES_BIN to an installed PostgreSQL bin directory.');
  if (existsSync(cluster)) throw new Error('An existing project cluster has no DATABASE_URL. Restore .env.local; setup will not replace it.');
  const dbPassword = randomBytes(24).toString('hex');
  const passwordFile = resolve(local, 'database-bootstrap-password');
  writeFileSync(passwordFile, dbPassword, { mode: 0o600 });
  try { run('initdb', ['-D', cluster, '-U', 'hill_admin', '-A', 'scram-sha-256', '--pwfile', passwordFile, '--encoding=UTF8', '--locale=C']); }
  finally { unlinkSync(passwordFile); }
  values.DATABASE_URL = `postgresql://hill_admin:${dbPassword}@127.0.0.1:55439/hill_charity`;
}
for (const [key, value] of Object.entries(values)) {
  if(originalValues[key]===value)continue;
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  original = pattern.test(original) ? original.replace(pattern, () => `${key}=${value}`) : `${original.trimEnd()}\n${key}=${value}\n`;
}
writeFileSync(envPath, original.trimStart(), { mode: 0o600 });
if (access) writeFileSync(resolve(local, 'admin-access.txt'), access, { mode: 0o600 });
const requested=new URL(values.DATABASE_URL);
const isProjectLocal=requested.hostname==='127.0.0.1'&&requested.port==='55439'&&requested.pathname==='/hill_charity';
if(!isProjectLocal){console.log('Existing external DATABASE_URL preserved. Provision its database and run db:migrate with MIGRATION_DATABASE_URL.');process.exit(0);}
if (existsSync(join(cluster, 'PG_VERSION'))) {
  const status = spawnSync(exe('pg_ctl'), ['-D', cluster, 'status'], { windowsHide: true, stdio: 'ignore' });
  if (status.error) throw new Error('Could not check local PostgreSQL. Verify POSTGRES_BIN.');
  if (status.status === 3) {
    // An interrupted server can leave postmaster.pid behind; pg_ctl checks the actual process.
    run('pg_ctl', ['-D', cluster, '-l', resolve(local, 'postgres.log'), '-o', '-p 55439 -h 127.0.0.1', '-w', 'start']);
  } else if (status.status !== 0) {
    throw new Error('Could not determine local PostgreSQL status. Inspect .local/postgres.log.');
  }
}
const ownerFile=resolve(local,'database-owner-url');
const ownerConnection=existsSync(ownerFile)?readFileSync(ownerFile,'utf8').trim():values.DATABASE_URL;
const url = new URL(ownerConnection);
const dbName = url.pathname.slice(1);
const adminUrl = new URL(url); adminUrl.pathname = '/postgres';
const client = new pg.Client({ ...databaseConnection(adminUrl.toString(),process.env.DATABASE_SSL_CA) });
await client.connect();
const found = await client.query('SELECT 1 FROM pg_database WHERE datname=$1', [dbName]);
if (!found.rowCount) {
  if (!/^[a-z_][a-z0-9_]*$/.test(dbName)) throw new Error('Unsafe database name.');
  await client.query(`CREATE DATABASE "${dbName}"`);
}
await client.end();
await migrateDatabase(ownerConnection);
if (values.ADMIN_PASSWORD && values.ADMIN_USERNAME && !values.ADMIN_PASSWORD_HASH) {
  const salt = randomBytes(16).toString('hex');
  const passwordHash = `scrypt:${salt}:${scryptSync(values.ADMIN_PASSWORD, salt, 64).toString('hex')}`;
  const fingerprint = createHash('sha256').update([values.ADMIN_USERNAME, values.ADMIN_PASSWORD, values.SESSION_SECRET || ''].join(':')).digest('hex');
  const credClient = new pg.Client({ ...databaseConnection(ownerConnection, process.env.DATABASE_SSL_CA) });
  await credClient.connect();
  try {
    await credClient.query(
      'INSERT INTO admin_credentials(username, password_hash, source_fingerprint, updated_at) VALUES($1,$2,$3,now()) ON CONFLICT(username) DO UPDATE SET password_hash=EXCLUDED.password_hash, source_fingerprint=EXCLUDED.source_fingerprint, updated_at=now()',
      [values.ADMIN_USERNAME, passwordHash, fingerprint]
    );
  } finally {
    await credClient.end();
  }
}
if(url.hostname==='127.0.0.1'&&url.port==='55439'&&url.pathname==='/hill_charity'&&url.username==='hill_admin'){
 const r=spawnSync(process.execPath,[resolve(root,'scripts/harden-local-db.mjs')],{stdio:'inherit',windowsHide:true});if(r.status!==0)throw new Error('Local database hardening failed.');
}
console.log('Local PostgreSQL and admin configuration ready.');
console.log('Private login details: .local/admin-access.txt');
