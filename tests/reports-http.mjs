import {adminAccounts,accountEpoch} from '../lib/admin-accounts.ts';
import nextEnv from '@next/env';
import { Pool } from 'pg';
import { randomBytes, createHash } from 'node:crypto';
import assert from 'node:assert/strict';

nextEnv.loadEnvConfig(process.cwd());
const base=new URL(process.env.REPORT_TEST_URL || 'http://127.0.0.1:3000');
const database=new URL(process.env.DATABASE_URL);
if(![base.hostname,database.hostname].every(host=>['127.0.0.1','localhost'].includes(host)))throw new Error('HTTP report checks require a local server and database.');
const hash=value=>createHash('sha256').update(value).digest('hex');
const token=randomBytes(32).toString('base64url');const fingerprint=hash(token);
const pool=new Pool({connectionString:database.toString()});
try{
  // A short-lived local test session is always deleted; no credential is printed or stored in an artifact.
  const epoch=accountEpoch(adminAccounts()[0]);
  await pool.query("INSERT INTO admin_sessions(token_hash,auth_epoch,expires_at) VALUES($1,$2,now()+interval '2 minutes')",[fingerprint,epoch]);
  const cookie=`hill_admin_session=${token}`;
  const unique='REPORT_TEST_NO_MATCH_'+randomBytes(16).toString('hex');
  for(const format of ['json','csv','xlsx','pdf']){
    const url=new URL('/api/admin/reports',base);url.searchParams.set('name',unique);url.searchParams.set('format',format);
    const denied=await fetch(url);assert.equal(denied.status,401);
    const allowed=await fetch(url,{headers:{Cookie:cookie}});assert.equal(allowed.status,200,format);assert.ok(allowed.headers.get('cache-control').includes('no-store'));
    if(format==='json'){const body=await allowed.json();assert.equal(body.summary.total,0);assert.equal(body.rows.length,0);}
    else {assert.ok(allowed.headers.get('content-disposition').includes(`.${format}`));assert.ok((await allowed.arrayBuffer()).byteLength>100);}
  }
  const bad=await fetch(new URL('/api/admin/reports?sort=invalid',base),{headers:{Cookie:cookie}});assert.equal(bad.status,400);
  const page=await fetch(new URL('/edit/admin/reports',base),{headers:{Cookie:cookie}});assert.equal(page.status,200);assert.ok((await page.text()).includes('Donation reports'));
  console.log('PASS authenticated report page, all four API formats, private caching, unauthenticated denial, invalid filter rejection. No donation records were modified.');
}finally{await pool.query('DELETE FROM admin_sessions WHERE token_hash=$1',[fingerprint]);await pool.end();}
