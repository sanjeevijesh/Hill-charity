import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scryptSync} from 'node:crypto';
import {totpCode,verifyTotp,validTotpSecret} from '../lib/totp.ts';
import {adminAccounts,accountEpoch,adminAuthReady} from '../lib/admin-accounts.ts';
import {clientIdentity} from '../lib/client-identity.ts';
import {databaseConnection} from '../lib/database-config.ts';
import {verifyPasswordAsync,sameOrigin} from '../lib/security.ts';
import {readBytes,RequestError} from '../lib/request.ts';
const secret='GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const passwordHash=`scrypt:security-test-salt:${scryptSync('correct test password','security-test-salt',64).toString('hex')}`;
function env(values:Record<string,string|undefined>,run:()=>void){const old={...process.env};try{for(const [k,v]of Object.entries(values)){if(v===undefined)delete process.env[k];else process.env[k]=v;}run();}finally{for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];Object.assign(process.env,old);}}
test('TOTP matches RFC 6238 SHA-1 vectors and restricts accepted time windows',()=>{
 for(const [seconds,code]of [[59,'287082'],[1111111109,'081804'],[1111111111,'050471'],[1234567890,'005924'],[2000000000,'279037'],[20000000000,'353130']] as const){assert.equal(totpCode(secret,Math.floor(seconds/30)),code);assert.equal(verifyTotp(secret,code,seconds*1000),Math.floor(seconds/30));}
 assert.equal(verifyTotp(secret,'287082',59*1000+120000),null);assert.equal(verifyTotp(secret,'abcdef'),null);assert.equal(verifyTotp('bad','123456'),null);assert.equal(validTotpSecret('short'),false);
});
test('asynchronous password verification rejects wrong and malformed credentials',async()=>{
 assert.equal(await verifyPasswordAsync('correct test password',passwordHash),true);assert.equal(await verifyPasswordAsync('wrong',passwordHash),false);assert.equal(await verifyPasswordAsync('anything','scrypt:bad:00'),false);
});
test('public production admin requires HTTPS, MFA and valid individual account settings',()=>env({NODE_ENV:'production',SITE_URL:'https://hill.example',SESSION_SECRET:'s'.repeat(48),ADMIN_USERNAME:'one',ADMIN_PASSWORD_HASH:passwordHash,ADMIN_TOTP_SECRET:undefined,ADMIN_ACCOUNTS_JSON:undefined},()=>{
 assert.equal(adminAuthReady(),false);process.env.ADMIN_TOTP_SECRET=secret;assert.equal(adminAuthReady(),true);
 const first=accountEpoch(adminAccounts()[0]);process.env.ADMIN_TOTP_SECRET='A'.repeat(32);assert.notEqual(accountEpoch(adminAccounts()[0]),first);
 process.env.ADMIN_ACCOUNTS_JSON=JSON.stringify([{username:'alice',passwordHash,totpSecret:secret},{username:'bob',passwordHash,totpSecret:secret}]);const accounts=adminAccounts();assert.equal(accounts.length,2);assert.notEqual(accountEpoch(accounts[0]),accountEpoch(accounts[1]));
 process.env.SITE_URL='http://hill.example';assert.equal(adminAuthReady(),false);delete process.env.SITE_URL;assert.equal(adminAuthReady(),false);
 process.env.ADMIN_ACCOUNTS_JSON='invalid json';assert.deepEqual(adminAccounts(),[]);
}));
test('proxy IP identity is opt-in, ignores forged forwarding headers, and separates clients',()=>env({SITE_URL:'https://hill.example',NODE_ENV:'production',SESSION_SECRET:'s'.repeat(48),TRUSTED_CLIENT_IP_HEADER:undefined},()=>{
 const request=(headers:Record<string,string>)=>new Request('https://hill.example/api/admin/login',{headers});
 assert.throws(()=>clientIdentity(request({'x-forwarded-for':'1.2.3.4'})),(e:unknown)=>e instanceof RequestError&&e.status===503);
 process.env.TRUSTED_CLIENT_IP_HEADER='x-trusted-client-ip';
 const one=clientIdentity(request({'x-trusted-client-ip':'192.0.2.1','x-forwarded-for':'1.2.3.4'}));
 assert.equal(one,clientIdentity(request({'x-trusted-client-ip':'192.0.2.1','x-forwarded-for':'5.6.7.8'})));assert.notEqual(one,clientIdentity(request({'x-trusted-client-ip':'192.0.2.2'})));assert.ok(!one.includes('192.0.2'));
 assert.equal(clientIdentity(request({'x-trusted-client-ip':'192.0.2.1, 192.0.2.2'})),one);
 assert.equal(clientIdentity(request({'x-trusted-client-ip':'192.0.2.1:8080, 192.0.2.2'})),one);
 assert.throws(()=>clientIdentity(request({'x-trusted-client-ip':'192.0.2.1, invalid-proxy'})),(e:unknown)=>e instanceof RequestError&&e.status===400);
 assert.throws(()=>clientIdentity(request({'x-trusted-client-ip':'bad-ip, 192.0.2.2'})),(e:unknown)=>e instanceof RequestError&&e.status===400);
 assert.throws(()=>clientIdentity(request({'x-trusted-client-ip':'192.0.2.01, 192.0.2.2'})),(e:unknown)=>e instanceof RequestError&&e.status===400);
 assert.throws(()=>clientIdentity(request({'x-trusted-client-ip':'192.0.2.1, '})),(e:unknown)=>e instanceof RequestError&&e.status===400);
 assert.equal(clientIdentity(request({'x-trusted-client-ip':'2001:db8::1'})),clientIdentity(request({'x-trusted-client-ip':'2001:0db8:0:0:0:0:0:1'})));
 assert.equal(clientIdentity(request({'x-trusted-client-ip':'[2001:db8::1]:443, 192.0.2.2'})),clientIdentity(request({'x-trusted-client-ip':'2001:db8::1'})));
}));
test('remote PostgreSQL cannot disable certificate verification through URL flags',()=>{
 const result=databaseConnection('postgresql://user:password@db.example/database?sslmode=no-verify&sslrejectUnauthorized=false');assert.deepEqual(result.ssl,{rejectUnauthorized:true});assert.ok(!result.connectionString!.includes('sslmode'));
 assert.equal((databaseConnection('postgresql://user@db.example/database','CERT'+String.fromCharCode(92)+'nEND').ssl as {ca:string}).ca,'CERT'+String.fromCharCode(10)+'END');
 assert.deepEqual(databaseConnection('postgresql://user:password@localhost/database'),{connectionString:'postgresql://user:password@localhost/database'});
});
test('slow request streams time out and release the reader',async()=>{
 let cancelled=false;const stream=new ReadableStream<Uint8Array>({cancel(){cancelled=true;}});const request=new Request('http://localhost/api',{method:'POST',body:stream,duplex:'half'} as RequestInit);
 await assert.rejects(()=>readBytes(request,100,20),(e:unknown)=>e instanceof RequestError&&e.status===408);assert.equal(cancelled,true);
});
test('malformed configured origins fail closed',()=>env({SITE_URL:'bad-url'},()=>assert.equal(sameOrigin(new Request('http://localhost/api',{headers:{origin:'http://localhost'}})),false)));

test('public PDF uploads reject forged headers, scripts and embedded attachments',async()=>{
  const {PDFDocument}=await import('pdf-lib');const {validatePublicPdf}=await import('../lib/pdf-security.ts');
  await assert.rejects(()=>validatePublicPdf(Buffer.from('%PDF-1.7 fake file')),/valid/);
  const good=await PDFDocument.create();good.addPage();await validatePublicPdf(await good.save());
  const script=await PDFDocument.create();script.addPage();script.addJavaScript('startup','app.alert(1)');const scriptBytes=await script.save();await assert.rejects(()=>validatePublicPdf(scriptBytes),/static PDF/);
  const attachment=await PDFDocument.create();attachment.addPage();await attachment.attach(Buffer.from('unsafe attachment'),'payload.txt');const attachmentBytes=await attachment.save();await assert.rejects(()=>validatePublicPdf(attachmentBytes),/static PDF/);
});

test('admin provisioning generates private individual credentials and refuses accidental replacement',async()=>{
  const fs=await import('node:fs');const path=await import('node:path');const {spawnSync}=await import('node:child_process');const {parseEnv}=await import('node:util');
  fs.mkdirSync('tmp',{recursive:true});const root=fs.mkdtempSync(path.join(path.resolve('tmp'),'security-provision-'));
  try{
    fs.writeFileSync(path.join(root,'.env.local'),"ADMIN_USERNAME='legacy#admin'\nADMIN_PASSWORD_HASH="+passwordHash+"\n");
    const script=path.resolve('scripts/provision-admin.mjs');
    const run=(replace=false)=>spawnSync(process.execPath,[script,'--username','qa-admin',...(replace?['--replace']:[])],{cwd:root,encoding:'utf8',windowsHide:true});
    const first=run();assert.equal(first.status,0);const values=parseEnv(fs.readFileSync(path.join(root,'.env.local'),'utf8'));const account=JSON.parse(values.ADMIN_ACCOUNTS_JSON).find((a:{username:string})=>a.username==='qa-admin');assert.ok(JSON.parse(values.ADMIN_ACCOUNTS_JSON).some((a:{username:string})=>a.username==='legacy#admin')); 
    const enrollment=fs.readFileSync(path.join(root,'.local',fs.readdirSync(path.join(root,'.local'))[0]),'utf8');const password=enrollment.match(/Password: ([^\r\n]+)/)![1];
    assert.ok(await verifyPasswordAsync(password,account.passwordHash));assert.ok(validTotpSecret(account.totpSecret));assert.ok(!first.stdout.includes(password));assert.ok(!first.stdout.includes(account.totpSecret));
    const duplicate=run();assert.equal(duplicate.status,1);assert.equal(parseEnv(fs.readFileSync(path.join(root,'.env.local'),'utf8')).ADMIN_ACCOUNTS_JSON,values.ADMIN_ACCOUNTS_JSON);
    assert.equal(run(true).status,0);const replaced=JSON.parse(parseEnv(fs.readFileSync(path.join(root,'.env.local'),'utf8')).ADMIN_ACCOUNTS_JSON).find((a:{username:string})=>a.username==='qa-admin');assert.notEqual(replaced.passwordHash,account.passwordHash);assert.notEqual(replaced.totpSecret,account.totpSecret);
  }finally{
    // Delete only the known test files, without a recursive filesystem operation.
    const local=path.join(root,'.local');if(fs.existsSync(local)){for(const name of fs.readdirSync(local))fs.unlinkSync(path.join(local,name));fs.rmdirSync(local);}
    if(fs.existsSync(path.join(root,'.env.local')))fs.unlinkSync(path.join(root,'.env.local'));fs.rmdirSync(root);
  }
});

test('public production cannot present test checkout as a live donation',async()=>{
 const {paymentsReady}=await import('../lib/payments.ts');
 env({NODE_ENV:'production',SITE_URL:'https://hill.example',RAZORPAY_KEY_ID:'rzp_test_fixture',RAZORPAY_KEY_SECRET:'fixture-only',RAZORPAY_WEBHOOK_SECRET:'fixture-only'},()=>{
   assert.equal(paymentsReady(),false);process.env.RAZORPAY_KEY_ID='rzp_live_fixture';assert.equal(paymentsReady(),true);process.env.SITE_URL='http://localhost:3000';process.env.RAZORPAY_KEY_ID='rzp_test_fixture';assert.equal(paymentsReady(),true);
 });
});

test('plain ADMIN_PASSWORD is hashed into DB credentials and reused across requests',async()=>{
 const {resolveAdminAccounts}=await import('../lib/admin-accounts.ts');
 const {hashPasswordAsync}=await import('../lib/security.ts');
 const direct=await hashPasswordAsync('sample-admin-secret');
 assert.equal(await verifyPasswordAsync('sample-admin-secret',direct),true);
 assert.equal(await verifyPasswordAsync('wrong-secret',direct),false);

 const store=new Map<string,{password_hash:string;source_fingerprint:string}>();
 const fakePool={
   async query(sql:string,params:string[]){
     if(sql.startsWith('SELECT password_hash, source_fingerprint')){
       const row=store.get(params[0]);
       return {rows:row?[row]:[]};
     }
     if(sql.startsWith('INSERT INTO admin_credentials')){
       store.set(params[0],{password_hash:params[1],source_fingerprint:params[2]});
       return {rows:[]};
     }
     if(sql.startsWith('SELECT password_hash FROM admin_credentials')){
       const row=store.get(params[0]);
       return {rows:row?[{password_hash:row.password_hash}]:[]};
     }
     return {rows:[]};
   }
 };

 const old={...process.env};
 try{
   process.env.ADMIN_USERNAME='hilladmin';
   process.env.ADMIN_PASSWORD='plain-env-password-123';
   process.env.SESSION_SECRET='s'.repeat(48);
   delete process.env.ADMIN_PASSWORD_HASH;
   delete process.env.ADMIN_ACCOUNTS_JSON;
   delete process.env.ADMIN_TOTP_SECRET;

   const first=await resolveAdminAccounts(fakePool as never);
   assert.equal(first.length,1);
   assert.notEqual(first[0].passwordHash,'plain-env-password-123');
   assert.match(first[0].passwordHash,/^scrypt:[^:\s]{8,128}:[a-f0-9]{128}$/);
   assert.equal(await verifyPasswordAsync('plain-env-password-123',first[0].passwordHash),true);

   const second=await resolveAdminAccounts(fakePool as never);
   assert.equal(second[0].passwordHash,first[0].passwordHash);

   delete process.env.ADMIN_PASSWORD;
   const fromDbOnly=await resolveAdminAccounts(fakePool as never);
   assert.equal(fromDbOnly[0].passwordHash,first[0].passwordHash);

   process.env.ADMIN_PASSWORD='rotated-env-password-456';
   const rotated=await resolveAdminAccounts(fakePool as never);
   assert.notEqual(rotated[0].passwordHash,first[0].passwordHash);
   assert.equal(await verifyPasswordAsync('rotated-env-password-456',rotated[0].passwordHash),true);
 }finally{
   for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];
   Object.assign(process.env,old);
 }
});
