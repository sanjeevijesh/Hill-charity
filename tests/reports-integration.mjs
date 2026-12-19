import nextEnv from '@next/env';
import { Pool } from 'pg';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { readSheet } from 'read-excel-file/node';
import { PDFDocument } from 'pdf-lib';
import { donationReport } from '../lib/reports.ts';
import { reportQuerySchema } from '../lib/report-model.ts';
import { csvReport, xlsxReport, pdfReport } from '../lib/report-export.ts';

nextEnv.loadEnvConfig(process.cwd());
const url=new URL(process.env.DATABASE_URL);
if(!['127.0.0.1','localhost'].includes(url.hostname))throw new Error('Report integration checks require a local database.');
// One connection, session-local temporary table. No real donation or mail records are touched.
const pool=new Pool({connectionString:url.toString(),max:1});
try{
  await pool.query('CREATE TEMP TABLE donations (LIKE public.donations INCLUDING ALL)');
  const resolved=await pool.query("SELECT c.relpersistence FROM pg_class c WHERE c.oid='donations'::regclass");
  assert.equal(resolved.rows[0].relpersistence,'t');
  await pool.query('CREATE TEMP TABLE mail_outbox (LIKE public.mail_outbox INCLUDING ALL)');
  const insert=async({name='Sample Donor',amount=10000,status='paid',mode='live',date='2026-10-16T06:00:00Z',pack=null,refund,method='upi',phone='+919999999999'}={})=>{
    const id=randomUUID();await pool.query('INSERT INTO donations(id,request_key,amount,status,created_at,donor,payment_id) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,randomUUID(),amount,status,date,JSON.stringify({name,email:'donor@example.test',phone,paymentMode:mode,paymentMethod:method,package:pack,...(refund===undefined?{}:{refundedAmount:refund})}),'pay_'+id.replaceAll('-','')]);return id;
  };
  const {applyPayment}=await import('../lib/payments.ts');
  const snapshot={id:'preserved',name:'Original package',type:'Food',amount:10000};
  const paymentId=randomUUID();
  await pool.query('INSERT INTO donations(id,request_key,order_id,amount,donor) VALUES($1,$2,$3,$4,$5)',[paymentId,randomUUID(),'order_reportcheck',10000,JSON.stringify({name:'Payment test',email:'test@example.test',package:snapshot,paymentMode:'test'})]);
  const client=await pool.connect();
  try{
    const payment={id:'pay_reportcheck',order_id:'order_reportcheck',amount:10000,currency:'INR',status:'captured',method:'upi'};
    assert.equal(await applyPayment(client,{...payment,amount:1}),false);
    assert.equal(await applyPayment(client,payment),true);
    assert.equal(await applyPayment(client,{...payment,amount_refunded:2000}),false);
    assert.equal(await applyPayment(client,payment),false);
    const saved=(await client.query('SELECT * FROM donations WHERE id=$1',[paymentId])).rows[0];
    assert.equal(saved.donor.paymentMethod,'upi');assert.equal(saved.donor.refundedAmount,2000);assert.equal(saved.status,'partially_refunded');assert.deepEqual(saved.donor.package,snapshot);
    await client.query('DELETE FROM donations WHERE id=$1',[paymentId]);
  }finally{client.release();}
  const pack={id:'test-package',name:'Test meal package',type:'Food',amount:20000};
  await insert({name:'=Formula donor',amount:20000,pack});
  await insert({amount:10000});
  await insert({amount:30000,status:'partially_refunded',refund:10000});
  await insert({amount:40000,status:'refunded'});
  await insert({amount:50000,status:'created'});
  await insert({amount:60000,status:'partially_refunded'});
  await insert({amount:999999,mode:'test'});
  await insert({date:'2026-10-15T18:29:59Z'}); // previous IST date
  await insert({date:'2026-10-16T18:30:00Z'}); // next IST date
  const query=reportQuerySchema.parse({period:'custom',from:'2026-10-16',to:'2026-10-16'});
  const report=await donationReport(pool,query,true);
  assert.equal(report.summary.total,5);assert.equal(report.summary.collected,50000);assert.equal(report.summary.package,1);assert.equal(report.summary.normal,4);assert.equal(report.summary.unresolvedRefunds,1);assert.equal(report.summary.confirmed,3);
  assert.equal(report.charts.daily[0].amount,50000);assert.equal(report.rows.length,5);
  assert.equal(report.dashboard.lifetime,report.summary.collected);
  const packageOnly=await donationReport(pool,{...query,type:'package'});
  assert.equal(packageOnly.dashboard.lifetime,20000);assert.equal(packageOnly.dashboard.lifetimeDonations,1);
  const unmatched=await donationReport(pool,{...query,name:'No such donor'});
  assert.equal(unmatched.dashboard.lifetime,0);assert.equal(unmatched.dashboard.activePackages,0);
  assert.equal((await donationReport(pool,{...query,phone:'+91 99999-99999'})).summary.total,5);
  assert.equal((await donationReport(pool,{...query,phone:'letters only'})).summary.total,0);

  assert.equal((await donationReport(pool,{...query,type:'package'})).summary.total,1);
  assert.equal((await donationReport(pool,{...query,name:'formula'})).summary.total,1);
  assert.equal((await donationReport(pool,{...query,phone:'999999'})).summary.total,5);
  assert.equal((await donationReport(pool,{...query,name:"' OR 1=1 --"})).summary.total,0);
  assert.equal((await donationReport(pool,{...query,method:'card'})).summary.total,0);
  assert.equal((await donationReport(pool,{...query,mode:'test'})).summary.total,1);
  assert.equal((await donationReport(pool,{...query,status:'paid'})).summary.total,2);
  for(const sort of Object.keys((await import('../lib/report-model.ts')).reportColumns))await donationReport(pool,{...query,sort,direction:'asc'});
  for(let i=0;i<32;i++)await insert({name:'Pagination '+i});
  const first=await donationReport(pool,{...query,page:1,pageSize:25});const second=await donationReport(pool,{...query,page:2,pageSize:25});
  assert.equal(first.rows.length,25);assert.equal(second.rows.length,12);assert.equal(new Set([...first.rows,...second.rows].map(row=>row.id)).size,37);
  const clamped=await donationReport(pool,{...query,page:999});
  assert.equal(clamped.filters.page,2);assert.equal(clamped.rows.length,12);
  const csv=csvReport(report);assert.ok(csv.includes("'=Formula donor"));assert.ok(csv.includes("'+919999999999"));
  const bytes=await xlsxReport(report);
  const normalSheet=await readSheet(bytes,'Normal donations');
  const packageSheet=await readSheet(bytes,'Package donations');
  assert.equal(normalSheet.length,5);assert.equal(packageSheet.length,2);
  assert.equal(packageSheet[1][0],'=Formula donor');
  assert.equal(packageSheet[1][4],200);
  const pdf=await pdfReport(report);assert.ok((await PDFDocument.load(pdf)).getPageCount()>=1);
  const tamilReport=structuredClone(report);tamilReport.rows[0].name='அன்பு சிவா';await pdfReport(tamilReport);
  const longReport=structuredClone(report);longReport.rows=Array.from({length:35},(_,i)=>({...report.rows[i%report.rows.length],name:'Long donor name '.repeat(6),email:'long-email-address-for-wrapping@example.test'}));const multi=await pdfReport(longReport);assert.ok((await PDFDocument.load(multi)).getPageCount()>1);

  // Detect reused manual references even when staff filter the other claimant out.
  const manual = async (name) => pool.query(
    "INSERT INTO donations(id,request_key,amount,donor,created_at) VALUES($1,$2,120000,$3,'2026-10-16T06:00:00Z')",
    [randomUUID(),randomUUID(),JSON.stringify({name,manual:true,paymentMethod:'upi',transferReference:'TESTREFERENCE123',paymentMode:'live'})]);
  const {transferClaim,confirmTransfer}=await import('../lib/manual-verification.ts');
  const auditQuery={...query,period:'all',name:'Verification fixture'};
  const fixture=randomUUID(), reference='AUDITBANKCREDIT';
  const donor={name:auditQuery.name,manual:true,paymentMode:'live'};
  await pool.query('INSERT INTO donations(id,request_key,amount,donor) VALUES($1,$2,$3,$4)',
    [fixture,randomUUID(),120000,JSON.stringify(donor)]);
  const excluded=async()=>{
    const snapshot=await donationReport(pool,auditQuery,true);
    assert.equal(snapshot.rows.length,0);
    assert.equal(snapshot.summary.total,0);
    assert.equal(snapshot.dashboard.lifetime,0);
    assert.equal(snapshot.charts.daily.length,0);
    assert.ok(!csvReport(snapshot).includes(reference));
  };
  await excluded();
  await pool.query('UPDATE donations SET donor=donor || $2::jsonb WHERE id=$1',
    [fixture,JSON.stringify({transferReference:reference,paymentMethod:'upi'})]);
  await excluded();
  const input={id:fixture,reference,amount:120000,method:'upi'};
  assert.equal((await transferClaim(pool,reference)).length,1);
  assert.equal(await confirmTransfer(pool,{...input,amount:110000},'test-reviewer'),false);
  assert.equal(await confirmTransfer(pool,{...input,method:'bank_transfer'},'test-reviewer'),false);
  await excluded();
  assert.equal(await confirmTransfer(pool,input,'test-reviewer'),true);
  assert.equal(await confirmTransfer(pool,input,'test-reviewer'),false);
  const verified=await donationReport(pool,auditQuery,true);
  assert.equal(verified.summary.total,1);assert.equal(verified.summary.collected,120000);
  assert.equal(verified.rows[0].transaction,reference);assert.equal(verified.charts.daily.length,1);
  await manual('Transfer A');
  const firstClaim=await donationReport(pool,{...query,name:'Transfer A'});
  assert.equal(firstClaim.rows.length,0);
  assert.equal(firstClaim.summary.collected,0);
  await manual('Transfer B');
  const reused=await donationReport(pool,{...query,name:'Transfer B'});
  assert.equal(reused.rows.length,0);
  const claims=await transferClaim(pool,'TESTREFERENCE123');
  assert.equal(claims.length,2);
  assert.equal(await confirmTransfer(pool,{id:claims[0].id,reference:'TESTREFERENCE123',amount:120000,method:'upi'},'test-reviewer'),false);
  assert.equal(reused.summary.confirmed,0);
  assert.equal(reused.summary.collected,0);
  await insert({name:'Future imported order',date:'2100-01-01T06:00:00Z'});
  const future=await donationReport(pool,{...query,period:'custom',from:'2099-01-01',to:'2100-12-31',name:'Future imported order'});
  assert.equal(future.summary.collected,10000);assert.equal(future.dashboard.week,0);assert.equal(future.dashboard.month,0);
  for(const [name,refund] of [['Malformed refund','not-a-number'],['Excess refund',20000],['Full refund in partial state',10000]])await insert({name,amount:10000,status:'partially_refunded',refund});
  const malformed=await donationReport(pool,{...query,name:'Malformed refund'});assert.equal(malformed.summary.unresolvedRefunds,1);assert.equal(malformed.summary.collected,0);
  const excess=await donationReport(pool,{...query,name:'Excess refund'});assert.equal(excess.summary.unresolvedRefunds,1);
  const zeroNet=await donationReport(pool,{...query,name:'Full refund in partial state'});assert.equal(zeroNet.summary.confirmed,0);assert.equal(zeroNet.summary.average,0);
  await pool.query("INSERT INTO donations(id,request_key,amount,donor,status,created_at) SELECT gen_random_uuid(),gen_random_uuid(),10000,$1::jsonb,'paid','2026-10-16T06:00:00Z'::timestamptz FROM generate_series(1,10001)",[JSON.stringify({name:'Export limit scenario',paymentMode:'live'})]);
  await assert.rejects(()=>donationReport(pool,{...query,name:'Export limit scenario'},true),/Export is limited/);
  assert.equal((await donationReport(pool,{...query,name:'Export limit scenario',pageSize:25})).rows.length,25);
  mkdirSync('tmp/report-checks',{recursive:true});writeFileSync('tmp/report-checks/report.pdf',pdf);writeFileSync('tmp/report-checks/report.xlsx',bytes);writeFileSync('tmp/report-checks/report.csv',csv);writeFileSync('tmp/report-checks/multi-page.pdf',multi);
  console.log('PASS temporary-table report checks: date boundaries, modes, refunds, search, filters, all sort columns, pagination, CSV injection, XLSX string typing, PDF and multipage exports.');
}finally{await pool.end();}
