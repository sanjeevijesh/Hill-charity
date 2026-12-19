import {databaseConnection} from '../lib/database-config.ts';
import nextEnv from '@next/env';
import pg from 'pg';
import {readFileSync,writeFileSync} from 'node:fs';
nextEnv.loadEnvConfig(process.cwd());
const runtime=new pg.Client({...databaseConnection(process.env.DATABASE_URL,process.env.DATABASE_SSL_CA)});await runtime.connect();
const report={checkedAt:new Date().toISOString(),runtime:{},settings:{},tables:[],authentication:[]};
try{
  report.runtime=(await runtime.query("SELECT current_user AS role,rolsuper,rolcreatedb,rolcreaterole,rolreplication,has_schema_privilege(current_user,'public','CREATE') AS can_create_in_public FROM pg_roles WHERE rolname=current_user")).rows[0];
  const migrations=await runtime.query('SELECT version FROM schema_migrations ORDER BY version');report.migrations=migrations.rows.map(r=>r.version);
  for(const name of ['site_content','content_history','admin_sessions','rate_limits','inquiries','donations','payment_events','mail_outbox'])report.tables.push({name,rows:(await runtime.query(`SELECT count(*)::int AS n FROM ${name}`)).rows[0].n});
  report.content=(await runtime.query("SELECT version,jsonb_array_length(published->'pages') AS published_pages,jsonb_array_length(draft->'pages') AS draft_pages FROM site_content WHERE id=1")).rows[0];
  report.duplicateOrders=(await runtime.query('SELECT count(*)::int AS n FROM (SELECT order_id FROM donations WHERE order_id IS NOT NULL GROUP BY order_id HAVING count(*)>1) duplicates')).rows[0].n;
  report.invalidAmounts=(await runtime.query('SELECT count(*)::int AS n FROM donations WHERE amount<=0')).rows[0].n;
}finally{await runtime.end();}
const owner=new pg.Client(databaseConnection(readFileSync('.local/database-owner-url','utf8').trim(),process.env.DATABASE_SSL_CA));await owner.connect();
try{
  report.settings=(await owner.query("SELECT current_setting('server_version') AS version,current_setting('listen_addresses') AS listen_addresses,current_setting('port') AS port,current_setting('password_encryption') AS password_encryption,current_setting('ssl') AS ssl,current_setting('autovacuum') AS autovacuum,current_setting('max_connections') AS max_connections")).rows[0];
  report.authentication=(await owner.query('SELECT type,database,user_name,address,auth_method,error FROM pg_hba_file_rules ORDER BY rule_number')).rows;
}finally{await owner.end();}
writeFileSync('.local/db-audit.json',JSON.stringify(report,null,2),{mode:0o600});
console.log(JSON.stringify(report,null,2));
