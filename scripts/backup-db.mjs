import {databaseConnection} from '../lib/database-config.ts';
import nextEnv from '@next/env';
import pg from 'pg';
import {existsSync,readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {randomBytes,createHash} from 'node:crypto';
nextEnv.loadEnvConfig(process.cwd());
const ownerFile=resolve('.local/database-owner-url');
const current=new URL(process.env.DATABASE_URL);
const local=current.hostname==='127.0.0.1'&&current.port==='55439'&&current.pathname==='/hill_charity';
const connection=process.env.MIGRATION_DATABASE_URL||(local&&existsSync(ownerFile)?readFileSync(ownerFile,'utf8').trim():process.env.DATABASE_URL);
const url=new URL(connection);
const bin=process.env.POSTGRES_BIN||(process.platform==='win32'?'C:/Program Files/PostgreSQL/18/bin':'/usr/lib/postgresql/18/bin');
const directory=resolve('.local/backups',new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomBytes(3).toString('hex'));mkdirSync(directory,{recursive:true});
const dump=join(directory,'database.dump');
function run(name,args,database=url.pathname.slice(1)) {
  const env={...process.env,PGHOST:url.hostname,PGPORT:url.port||'5432',PGUSER:decodeURIComponent(url.username),PGPASSWORD:decodeURIComponent(url.password),PGDATABASE:database,PGCONNECT_TIMEOUT:'10'};
  if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname)){env.PGSSLMODE='verify-full';if(process.env.DATABASE_SSL_CA){const caFile=join(directory,'database-ca.pem');writeFileSync(caFile,databaseConnection(connection,process.env.DATABASE_SSL_CA).ssl.ca,{mode:0o600});env.PGSSLROOTCERT=caFile;}}
  const result=spawnSync(join(bin,name+(process.platform==='win32'?'.exe':'')),args,{env,encoding:'utf8',windowsHide:true});
  if(result.status!==0)throw new Error(`${name} failed; backup was not verified.`);
}
run('pg_dump',['--format=custom','--file',dump]);
if(existsSync('.local/uploads'))cpSync('.local/uploads',join(directory,'uploads'),{recursive:true});
const manifest={createdAt:new Date().toISOString(),database:url.pathname.slice(1),dumpSha256:createHash('sha256').update(readFileSync(dump)).digest('hex'),localUploadsIncluded:existsSync('.local/uploads'),restoreVerified:false,tableCounts:{}};
if(process.argv.includes('--verify')) {
  if(url.hostname!=='127.0.0.1'||url.port!=='55439'||url.pathname!=='/hill_charity')throw new Error('Automated restore verification is limited to the isolated project database.');
  const temporary='hill_restore_'+randomBytes(8).toString('hex');const adminUrl=new URL(url);adminUrl.pathname='/postgres';
  const admin=new pg.Client({...databaseConnection(adminUrl.toString(),process.env.DATABASE_SSL_CA)});await admin.connect();let created=false;
  try {
    await admin.query(`CREATE DATABASE "${temporary}"`);created=true;
    run('pg_restore',['--exit-on-error','--no-owner','--dbname',temporary,dump],temporary);
    const restoredUrl=new URL(url);restoredUrl.pathname='/'+temporary;
    const source=new pg.Client({...databaseConnection(connection,process.env.DATABASE_SSL_CA)}),restored=new pg.Client({...databaseConnection(restoredUrl.toString(),process.env.DATABASE_SSL_CA)});await source.connect();await restored.connect();
    try {
      for(const table of ['site_content','content_history','inquiries','donations','payment_events','mail_outbox','admin_sessions','admin_totp_used','rate_limits']) {
        const a=await source.query(`SELECT count(*)::int AS count FROM ${table}`),b=await restored.query(`SELECT count(*)::int AS count FROM ${table}`);
        if(a.rows[0].count!==b.rows[0].count)throw new Error(`Restore count mismatch: ${table}`);
        manifest.tableCounts[table]=a.rows[0].count;
      }
      const query='SELECT draft,published,version FROM site_content WHERE id=1';
      if(JSON.stringify((await source.query(query)).rows)!==JSON.stringify((await restored.query(query)).rows))throw new Error('Restored content differs.');
      manifest.restoreVerified=true;
    }finally{await source.end();await restored.end();}
  } finally {
    if(created&&/^hill_restore_[a-f0-9]{16}$/.test(temporary))await admin.query(`DROP DATABASE "${temporary}"`);
    await admin.end();
  }
}
writeFileSync(join(directory,'manifest.json'),JSON.stringify(manifest,null,2),{mode:0o600});
console.log(`Backup saved: ${directory}`);console.log(`Restore verified: ${manifest.restoreVerified}`);
