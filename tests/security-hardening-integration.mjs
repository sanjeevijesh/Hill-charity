import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {totpCode} from '../lib/totp.ts';
export async function checkSecurityHardening({pool,base,request,check,username,password,webhookId,mfaUsername,mfaSecret}) {
 const source=(ip)=>({'x-audit-client-ip':ip});
 for(let i=0;i<13;i++)await request('/api/admin/login',{username,password:'wrong'},{headers:source('192.0.2.10')});
 check('Targeting a known admin cannot lock out a different client',(await request('/api/admin/login',{username,password},{headers:source('192.0.2.11')})).status===200);
 check('Login abuse is blocked for the offending source',(await request('/api/admin/login',{username,password:'wrong'},{headers:source('192.0.2.10')})).status===429);
 const missing=await request('/api/admin/login',{username:mfaUsername,password},{headers:source('192.0.2.12')});check('MFA account rejects password-only login',missing.status===401);
 check('MFA account rejects invalid authenticator code',(await request('/api/admin/login',{username:mfaUsername,password,code:'abcdef'},{headers:source('192.0.2.12')})).status===401);
 const code=totpCode(mfaSecret,Math.floor(Date.now()/30000));
 const attempts=await Promise.all(['192.0.2.12','192.0.2.13'].map(ip=>request('/api/admin/login',{username:mfaUsername,password,code},{headers:source(ip)})));
 const signed=attempts.find(response=>response.status===200);check('Concurrent MFA replay permits exactly one session',attempts.filter(response=>response.status===200).length===1&&attempts.filter(response=>response.status===401).length===1);check('Named admin authenticates with password plus valid MFA',!!signed);
 const cookie=signed.headers.get('set-cookie').split(';')[0];check('Admin session cookie is HttpOnly and SameSite Strict',/httponly/i.test(signed.headers.get('set-cookie'))&&/samesite=strict/i.test(signed.headers.get('set-cookie')));
 check('A successful authenticator code cannot be replayed',(await request('/api/admin/login',{username:mfaUsername,password,code},{headers:source('192.0.2.13')})).status===401);
 const draft=await(await fetch(base+'/api/admin/content',{headers:{Cookie:cookie}})).json();
 const saved=await request('/api/admin/content',{site:draft.site,version:draft.version,publish:false},{method:'PUT',headers:{Cookie:cookie}});assert.equal(saved.status,200);
 check('Content history identifies the individual administrator',(await pool.query('SELECT actor FROM content_history ORDER BY id DESC LIMIT 1')).rows[0].actor===mfaUsername);
 const message={kind:'contact',name:'Security Audit',email:'security@example.test',phone:'',message:'Temporary isolated security check.',consent:true};
 for(let i=0;i<10;i++)assert.equal((await request('/api/inquiries',{...message,requestKey:randomUUID(),email:`security-${i}@example.test`},{headers:source('198.51.100.10')})).status,200);
 const blocked=await request('/api/inquiries',{...message,requestKey:randomUUID()},{headers:source('198.51.100.10')});check('Excess enquiries are blocked for the abusive client',blocked.status===429);
 check('Abuse cannot exhaust another client enquiry allowance',(await request('/api/inquiries',{...message,requestKey:randomUUID()},{headers:source('198.51.100.11')})).status===200);
 check('No site-wide enquiry or donation quota can be exhausted',(await pool.query("SELECT count(*)::int AS n FROM rate_limits WHERE key IN ('inquiry-total','donation-total')")).rows[0].n===0);
 await pool.query("UPDATE donations SET donor=donor || $2::jsonb WHERE id=$1",[webhookId,JSON.stringify({name:'PRIVATE_SECURITY_DONOR',paymentMode:'live'})]);
 const recent=await(await fetch(base+'/api/donations/recent')).json();assert.ok(recent.donations.length>0);check('Public donation feed never discloses donor names or contact details',recent.donations.every(d=>d.name==='a kind supporter')&&!JSON.stringify(recent).includes('PRIVATE_SECURITY_DONOR')&&!JSON.stringify(recent).includes('@'));
 const used=(await pool.query('SELECT count(*)::int AS n FROM admin_totp_used')).rows[0].n;check('MFA replay prevention is persisted in PostgreSQL',used===1);
}
