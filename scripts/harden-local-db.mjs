import {databaseConnection} from '../lib/database-config.ts';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import pg from 'pg';
import nextEnv from '@next/env';
import {migrateDatabase} from './migrate-db.mjs';

nextEnv.loadEnvConfig(process.cwd());
const requested=new URL(process.env.DATABASE_URL);
if(requested.hostname!=='127.0.0.1'||requested.port!=='55439'||requested.pathname!=='/hill_charity')throw new Error('External database configuration will not be changed.');
const ownerFile='.local/database-owner-url';
const ownerUrl=existsSync(ownerFile)?readFileSync(ownerFile,'utf8').trim():process.env.DATABASE_URL;
const parsed=new URL(ownerUrl);
if(parsed.hostname!=='127.0.0.1'||parsed.port!=='55439'||parsed.pathname!=='/hill_charity')throw new Error('This command only manages the isolated Hill Charity local database.');
if(parsed.username!=='hill_admin')throw new Error('A local database-owner connection is required.');
writeFileSync(ownerFile,ownerUrl,{mode:0o600});
await migrateDatabase(ownerUrl);
const current=new URL(process.env.DATABASE_URL);
const password=current.username==='hill_app'?decodeURIComponent(current.password):randomBytes(32).toString('hex');
const c=new pg.Client({...databaseConnection(ownerUrl,process.env.DATABASE_SSL_CA)});await c.connect();
try {
  await c.query('BEGIN');
  const role=await c.query("SELECT 1 FROM pg_roles WHERE rolname='hill_app'");
  // Generated/reused password is a single quoted SQL literal, never a shell argument.
  const quoted="'"+password.replaceAll("'","''")+"'";
  await c.query(`${role.rowCount?'ALTER':'CREATE'} ROLE hill_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT PASSWORD ${quoted}`);
  await c.query('REVOKE CREATE ON SCHEMA public FROM PUBLIC');
  await c.query('GRANT CONNECT ON DATABASE hill_charity TO hill_app');
  await c.query('GRANT USAGE ON SCHEMA public TO hill_app');
  await c.query('GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO hill_app');
  await c.query('REVOKE INSERT,UPDATE,DELETE ON schema_migrations FROM hill_app');
  await c.query('GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO hill_app');
  await c.query('COMMIT');
}catch(e){await c.query('ROLLBACK');throw e;}finally{await c.end();}
const runtime=new URL(ownerUrl);runtime.username='hill_app';runtime.password=password;
const envFile='.env.local';const env=readFileSync(envFile,'utf8');
writeFileSync(envFile,env.replace(/^DATABASE_URL=.*$/m,()=>`DATABASE_URL=${runtime}`),{mode:0o600});
console.log('Runtime database access restricted. Owner connection retained privately for migration/backup.');
