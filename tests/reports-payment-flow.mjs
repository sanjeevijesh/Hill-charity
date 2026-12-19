import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readSheet } from 'read-excel-file/node';
import { PDFDocument } from 'pdf-lib';

// Called only by the operation audit, whose database/server are isolated and deleted afterwards.
export async function checkDonationReportFlow({pool,base,cookie,sendEvent,check}) {
  const database=(await pool.query('SELECT current_database() AS name')).rows[0].name;
  assert.match(database,/^hill_audit_[a-f0-9]{16}$/);
  const prefix='ReportFlow'+randomUUID().replaceAll('-','').slice(0,8);
  const get=async(params={})=>{
    const query=new URLSearchParams({period:'all',mode:'live',name:prefix,...params});
    const response=await fetch(`${base}/api/admin/reports?${query}`,{headers:{Cookie:cookie}});
    assert.equal(response.status,200);return response;
  };
  const read=async(params={})=>(await get(params)).json();
  const before=await read();
  const fixtures=[
    {label:'Normal',amount:50000,method:'upi',net:50000,status:'paid'},
    {label:'Package',amount:100000,method:'card',net:100000,status:'paid',package:{id:'report-flow-meal',name:'QA meal support',type:'Food',amount:100000}},
    {label:'Partial refund',amount:200000,method:'upi',net:150000,status:'partially_refunded'},
    {label:'Pending',amount:75000,net:0,status:'created'}
  ];
  for(const fixture of fixtures){
    fixture.id=randomUUID();fixture.order='order_'+randomUUID().replaceAll('-','');fixture.payment='pay_'+randomUUID().replaceAll('-','');
    await pool.query('INSERT INTO donations(id,request_key,order_id,amount,donor) VALUES($1,$2,$3,$4,$5)',[fixture.id,randomUUID(),fixture.order,fixture.amount,JSON.stringify({name:prefix+' '+fixture.label,email:'report-flow@example.test',phone:'9000000000',paymentMode:'live',...(fixture.package?{package:fixture.package}:{})})]);
    if(fixture.status==='created')continue;
    const entity={id:fixture.payment,order_id:fixture.order,amount:fixture.amount,currency:'INR',status:'captured',method:fixture.method};
    const body={event:'payment.captured',payload:{payment:{entity}}};
    assert.equal((await sendEvent(randomUUID(),body)).status,200);
    if(fixture.status==='partially_refunded')assert.equal((await sendEvent(randomUUID(),{event:'payment.captured',payload:{payment:{entity:{...entity,amount_refunded:50000}}}})).status,200);
  }
  const report=await read();
  check('Report fetch returns three completed simulated donations',report.summary.total===3&&report.rows.length===3);
  for(const fixture of fixtures){
    const row=report.rows.find(r=>r.id===fixture.id);
    if(fixture.status==='created'){assert.equal(row,undefined);continue;}
    assert.ok(row,fixture.label);assert.equal(row.amount,fixture.amount);assert.equal(row.status,fixture.status);assert.equal(row.net,fixture.net);
    if(fixture.status!=='created'){assert.equal(row.transaction,fixture.payment);assert.equal(row.method,fixture.method);}
    assert.equal(row.type,fixture.package?'package':'normal');
  }
  check('Fetched donor amounts, payment references, methods and statuses match stored donations',true);
  check('Report collected total is INR 3000 after INR 500 partial refund; pending INR 750 excluded',report.summary.collected===300000&&report.summary.confirmed===3&&report.summary.package===1&&report.summary.normal===2);
  check('Dashboard lifetime collection increases by exactly INR 3000',report.dashboard.lifetime-before.dashboard.lifetime===300000);
  for(const series of ['daily','weekly','monthly'])assert.equal(report.charts[series].reduce((sum,p)=>sum+p.amount,0),300000);
  check('Daily, weekly and monthly charts agree with fetched collection total',true);
  check('Paid status filter returns only the two fully paid donations',(await read({status:'paid'})).summary.total===2);
  check('Package filter returns the INR 1000 package donation',(await read({type:'package'})).summary.collected===100000);
  check('UPI filter returns INR 2000 net across two donations',(await read({method:'upi'})).summary.collected===200000);
  check('Donor search finds exactly one matching payment',(await read({name:prefix+' Normal'})).rows[0].id===fixtures[0].id);
  const sorted=await read({sort:'amount',direction:'asc'});assert.deepEqual(sorted.rows.map(r=>r.amount),[50000,100000,200000]);
  const csv=await(await get({format:'csv'})).text();for(const fixture of fixtures)assert.equal(csv.includes(prefix+' '+fixture.label),fixture.status!=='created');
  const bytes=Buffer.from(await(await get({format:'xlsx'})).arrayBuffer());
  assert.equal((await readSheet(bytes,'Normal donations')).length,3);
  assert.equal((await readSheet(bytes,'Package donations')).length,2);
  assert.ok((await PDFDocument.load(await(await get({format:'pdf'})).arrayBuffer())).getPageCount()>=1);
  check('Nonempty CSV, Excel and PDF exports fetch the simulated donation records',true);
  console.log('Donation report scenario: INR 500 paid + INR 1000 package paid + INR 2000 less INR 500 refund + INR 750 pending = INR 3000 collected.');
}
