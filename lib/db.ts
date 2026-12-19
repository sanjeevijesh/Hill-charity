import { Pool } from 'pg';
import { databaseConnection } from './database-config.ts';
import type { Site, SiteEnvelope } from './model';
import { prepareSite } from './site-content.ts';
import seed from '../data/seed.json' with { type: 'json' };

const globalDb = globalThis as unknown as { hillPool?: Pool; hillInit?: Promise<void> };
function pool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required. Run npm run setup:local.');
  if(!globalDb.hillPool){
    const p=new Pool({...databaseConnection(process.env.DATABASE_URL,process.env.DATABASE_SSL_CA),max:8,connectionTimeoutMillis:5000,idleTimeoutMillis:30000,statement_timeout:15000,query_timeout:20000});
    p.on('error',()=>console.error('An idle database connection was lost.'));
    globalDb.hillPool=p;
  }
  return globalDb.hillPool;
}
export async function db() {
  const p = pool();
  if (!globalDb.hillInit) globalDb.hillInit = (async () => {
    const migrated=await p.query('SELECT version FROM schema_migrations WHERE version=3');
    if(!migrated.rowCount)throw new Error('Run npm run db:migrate before starting the app.');
    const role=await p.query('SELECT rolsuper,rolcreatedb,rolcreaterole FROM pg_roles WHERE rolname=current_user');
    if(role.rows[0]?.rolsuper||role.rows[0]?.rolcreatedb||role.rows[0]?.rolcreaterole)throw new Error('Use a restricted runtime database role.');

  })().catch(e => { globalDb.hillInit = undefined; throw e; });
  await globalDb.hillInit;
  return p;
}
export async function getSite(draft = false): Promise<SiteEnvelope> {
  if (!draft && !process.env.DATABASE_URL) {
    return { site: prepareSite(structuredClone(seed) as unknown as Site, false), version: 1, publishedAt: null };
  }
  const p = await db();
  const { rows } = await p.query(`SELECT ${draft?'draft':'published'} AS content,version,published_at FROM site_content WHERE id=1`);
  return { site: prepareSite(rows[0].content as Site, draft), version: rows[0].version, publishedAt: rows[0].published_at?.toISOString() || null };
}
export async function saveSite(site: Site, version: number, publish: boolean, actor: string | null = null) {
  const p = await db(); const c = await p.connect();
  try {
    await c.query('BEGIN');
    const result = await c.query(`UPDATE site_content SET draft=$1, published=CASE WHEN $3 THEN $1::jsonb ELSE published END, version=version+1, published_at=CASE WHEN $3 THEN now() ELSE published_at END WHERE id=1 AND version=$2 RETURNING version`, [JSON.stringify(site), version, publish]);
    if (!result.rowCount) throw new Error('CONFLICT');
    await c.query('INSERT INTO content_history(payload,action,actor) VALUES($1,$2,$3)', [JSON.stringify(site), publish ? 'Published' : 'Draft saved',actor]);
    await c.query('COMMIT');
    return result.rows[0].version as number;
  } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}
export async function limited(key: string, max: number, seconds: number) {
  const p = await db();
  const r = await p.query(`INSERT INTO rate_limits(key,count,expires_at) VALUES($1,1,now()+($2*interval '1 second')) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN rate_limits.expires_at<now() THEN 1 ELSE rate_limits.count+1 END, expires_at=CASE WHEN rate_limits.expires_at<now() THEN now()+($2*interval '1 second') ELSE rate_limits.expires_at END RETURNING count`, [key, seconds]);
  return r.rows[0].count > max;
}
