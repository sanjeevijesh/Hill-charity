import {adminAccounts,accountEpoch} from '../lib/admin-accounts.ts';
// Browser regression checks. Requires a running local app and Playwright (QA_PLAYWRIGHT_MODULE).
// Only a temporary admin session is written; report responses and reconciliation are mocked.
import env from '@next/env';
import pg from 'pg';
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {reportQuerySchema} from '../lib/report-model.ts';
env.loadEnvConfig(process.cwd());
const {chromium}=await import(process.env.QA_PLAYWRIGHT_MODULE||'../tmp/browser-tools/node_modules/playwright/index.mjs');
const base=process.env.REPORT_TEST_URL||'http://127.0.0.1:3000';
assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname));assert.ok(['127.0.0.1','localhost'].includes(new URL(process.env.DATABASE_URL).hostname));
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
const hash=s=>createHash('sha256').update(s).digest('hex');const token=randomBytes(32).toString('base64url');const fingerprint=hash(token);let browser;
const checks=[];const check=(name,ok=true)=>{assert.ok(ok,name);checks.push(name);console.log('PASS',name);};
try {
 await pool.query("INSERT INTO admin_sessions(token_hash,auth_epoch,expires_at) VALUES($1,$2,now()+interval '10 minutes')",[fingerprint,accountEpoch(adminAccounts()[0])]);
 browser=await chromium.launch({channel:process.env.QA_BROWSER_CHANNEL||'msedge',headless:true});
 const context=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:1000}});await context.addCookies([{name:'hill_admin_session',value:token,url:base}]);
 const page=await context.newPage();page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));let failure=0,slow=false,big=false,lastQuery,requests=0;
 const allRows=Array.from({length:31},(_,i)=>({id:'qa-'+i,name:'QA_Donor_'+i,phone:'+91 90000 00000',email:'qa_donor@example.test',date:'2026-10-23T06:00:00Z',amount:10000+i,status:'paid',method:'upi',transaction:'pay_report_'+i,type:i===0?'package':'normal',packageName:i===0?'QA Package':'',packageAmount:i===0?10000:null,packageType:i===0?'Food':'',net:10000+i,mode:'live'}));
 await page.route('**/api/admin/reports?**',async route=>{
  requests++;const q=reportQuerySchema.parse(Object.fromEntries(new URL(route.request().url()).searchParams));lastQuery=q;
  if(failure){const status=failure;failure=0;return route.fulfill({status,contentType:'application/json',body:JSON.stringify({error:status===401?'Please sign in.':'Temporary report failure'})});}
  if(q.format!=='json'){if(slow)await new Promise(r=>setTimeout(r,500));return route.fulfill({contentType:q.format==='csv'?'text/csv':'application/octet-stream',headers:{'Content-Disposition':`attachment; filename="report.${q.format}"`},body:'Mock download for browser event verification only.'});}
  const matches=q.name==='Missing'?[]:allRows;const total=big?10001:matches.length;const collected=matches.reduce((n,r)=>n+r.net,0);const pageNumber=Math.min(q.page,Math.max(1,Math.ceil(total/q.pageSize)));
  const data={filters:{...q,page:pageNumber},range:{from:q.period==='custom'?q.from:'2026-10-01',to:q.period==='custom'?q.to:'2026-10-23'},generatedAt:'2026-10-23T06:00:00Z',rows:matches.slice((pageNumber-1)*q.pageSize,pageNumber*q.pageSize),summary:{total,collected,normal:Math.max(0,total-1),package:total?1:0,average:10000,confirmed:total,unresolvedRefunds:0},dashboard:{today:collected,week:collected,month:collected,lifetime:collected,lifetimeDonations:total,activePackages:total?1:0},charts:{daily:[{label:'2026-10-23',count:total,amount:collected}],weekly:[],monthly:[],types:[],packages:[]},methods:['upi','card']};
  await route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.route('**/api/admin/reconcile',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({checked:3,errors:0})}));
 await page.goto(base+'/edit/admin/reports');await page.getByText('pay_report_0',{exact:true}).waitFor();
 check('Identifiers and donor underscores render exactly',await page.getByText('QA_Donor_0',{exact:true}).isVisible());check('No payment-mode dropdown or Test option',await page.getByLabel('Payment mode',{exact:true}).count()===0&&await page.getByRole('option',{name:'Test',exact:true}).count()===0);
 const initial=requests;await page.getByLabel('Donor name',{exact:true}).fill('Missing');await page.getByText('Filters have changed.',{exact:false}).waitFor();check('Unapplied filters are explained and exports paused',await page.getByRole('button',{name:'CSV',exact:true}).isDisabled()&&requests===initial);
 await page.getByRole('button',{name:'Generate report',exact:true}).click();await page.getByText('No donation records match these filters.',{exact:false}).waitFor();check('Applying search produces useful empty state');
 await page.getByRole('button',{name:'Reset filters',exact:true}).click();await page.getByText('pay_report_0',{exact:true}).waitFor();check('Reset restores records and default filters',await page.getByLabel('Donor name',{exact:true}).inputValue()==='');
 await page.getByLabel('Period',{exact:true}).selectOption('custom');await page.getByLabel('From',{exact:true}).fill('2026-10-20');await page.getByLabel('To',{exact:true}).fill('2026-10-01');
 check('Reversed custom dates rejected by form validation',!(await page.locator('.report-filters').evaluate(el=>el.checkValidity())));
 await page.getByRole('button',{name:'Reset filters',exact:true}).click();await page.getByText('pay_report_0',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Next',exact:true}).click();await page.getByText('Page 2 of 2',{exact:true}).waitFor();check('Next page works');
 await page.getByRole('button',{name:'Previous',exact:true}).click();await page.getByText('Page 1 of 2',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Amount (INR)',exact:true}).click();await page.waitForFunction(()=>document.querySelector('th[aria-sort="ascending"]')?.textContent?.includes('Amount'));check('Column sorting requests correct sort',lastQuery.sort==='amount'&&lastQuery.direction==='asc');
 await page.getByLabel('Rows per page',{exact:true}).selectOption('50');await page.getByText('Page 1 of 1',{exact:true}).waitFor();check('Page-size change reloads records',lastQuery.pageSize===50);
 slow=true;const download=page.waitForEvent('download');await page.getByRole('button',{name:'CSV',exact:true}).click();check('Filters locked during export',await page.getByLabel('Donor name',{exact:true}).isDisabled());const file=await download;await file.path();await page.getByRole('button',{name:'CSV',exact:true}).waitFor();check('Browser download uses pinned displayed dates',lastQuery.period==='custom'&&lastQuery.from==='2026-10-01'&&lastQuery.to==='2026-10-23');slow=false;
 await page.getByRole('button',{name:'Check payment status',exact:true}).click();await page.getByText('Checked 3 orders.',{exact:false}).waitFor();check('Payment checking refreshes report and displays outcome');
 await page.waitForFunction(()=>!!document.querySelector('.report-table')&&!Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Refresh')?.disabled);
 failure=503;await page.getByRole('button',{name:'Refresh',exact:true}).click();await page.locator('.form-error[role=alert]').waitFor();await page.getByRole('button',{name:'Retry report',exact:true}).click();await page.getByText('pay_report_0',{exact:true}).waitFor();check('Server failures show retry action and recover');
 big=true;await page.getByRole('button',{name:'Refresh',exact:true}).click();await page.getByText('More than 10,000 records match.',{exact:false}).waitFor();check('Oversized export prevented with useful explanation',await page.getByRole('button',{name:'PDF',exact:true}).isDisabled());big=false;
 await page.getByRole('button',{name:'Refresh',exact:true}).click();await page.getByText('pay_report_0',{exact:true}).waitFor();
 for(const width of [360,390,768,1440]){await page.setViewportSize({width,height:900});check('No page overflow at '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
 await page.getByLabel('Donor name',{exact:true}).focus();await page.keyboard.press('Tab');check('Filter keyboard focus advances',await page.getByLabel('Phone number',{exact:true}).evaluate(el=>el===document.activeElement));
 mkdirSync('tmp/report-checks',{recursive:true});await page.screenshot({path:'tmp/report-checks/reports-browser.png',fullPage:true});
 failure=401;await page.getByRole('button',{name:'Refresh',exact:true}).click();await page.getByRole('link',{name:'Sign in again',exact:true}).waitFor();check('Expired session offers sign-in link');check('No browser runtime errors',errors.length===0);
 console.log(`Browser report checks passed: ${checks.length}. No donation records or payment-provider calls were made.`);
}finally{if(browser)await browser.close();await pool.query('DELETE FROM admin_sessions WHERE token_hash=$1',[fingerprint]);await pool.end();}
