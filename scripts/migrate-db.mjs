import {databaseConnection} from '../lib/database-config.ts';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import pg from 'pg';
import nextEnv from '@next/env';
import {fileURLToPath} from 'node:url';

export async function migrateDatabase(connectionString) {
  const c=new pg.Client(databaseConnection(connectionString,process.env.DATABASE_SSL_CA));await c.connect();
  try {
    await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(72134485)');
    await c.query('CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY,applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    await c.query(readFileSync(resolve('data/schema.sql'),'utf8'));
    await c.query('INSERT INTO schema_migrations(version) VALUES(2),(3) ON CONFLICT DO NOTHING');
    const seed=JSON.parse(readFileSync(resolve('data/seed.json'),'utf8'));
    await c.query('INSERT INTO site_content(id,draft,published,published_at) VALUES(1,$1,$1,now()) ON CONFLICT DO NOTHING',[JSON.stringify(seed)]);
    if (process.env.DATABASE_URL) {
      const role = decodeURIComponent(new URL(process.env.DATABASE_URL).username);
      if (role) {
        const {rows} = await c.query("SELECT format('GRANT SELECT, INSERT, UPDATE ON TABLE public.admin_credentials TO %I', $1::text) AS ddl",[role]);
        await c.query(rows[0].ddl);
      }
    }
    await c.query('COMMIT');
  } catch(e){await c.query('ROLLBACK');throw e;}finally{await c.end();}
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  nextEnv.loadEnvConfig(process.cwd());
  const file=resolve('.local/database-owner-url');
  const current=new URL(process.env.DATABASE_URL);
  const local=current.hostname==='127.0.0.1'&&current.port==='55439'&&current.pathname==='/hill_charity';
  const url=process.env.MIGRATION_DATABASE_URL||(local&&existsSync(file)?readFileSync(file,'utf8').trim():process.env.DATABASE_URL);
  if(!url)throw new Error('Configure a migration database connection.');
  await migrateDatabase(url);console.log('Additive database migration complete. Existing content preserved.');
}
