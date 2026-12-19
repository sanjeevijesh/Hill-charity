import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateRange, reportQuerySchema, spreadsheetText } from '../lib/report-model.ts';
import { siteSchema } from '../lib/model.ts';
import { prepareSite } from '../lib/site-content.ts';
import { resolveDonationPackage } from '../lib/donation-package.ts';
import { readFileSync } from 'node:fs';

test('IST report boundaries cover today, Monday weeks, months and valid custom dates',()=>{
  const now=new Date('2026-10-18T19:00:00Z'); // Monday in India.
  assert.deepEqual(dateRange(reportQuerySchema.parse({period:'daily'}),now),{from:'2026-10-19',to:'2026-10-19'});
  assert.deepEqual(dateRange(reportQuerySchema.parse({period:'weekly'}),now),{from:'2026-10-19',to:'2026-10-19'});
  assert.deepEqual(dateRange(reportQuerySchema.parse({period:'monthly'}),now),{from:'2026-10-01',to:'2026-10-19'});
  assert.throws(()=>dateRange(reportQuerySchema.parse({period:'custom',from:'2026-02-30',to:'2026-03-01'})));
  assert.throws(()=>dateRange(reportQuerySchema.parse({period:'custom',from:'2026-10-20',to:'2026-10-01'})));
  assert.equal(reportQuerySchema.safeParse({sort:'name; DROP TABLE donations'}).success,false);
  assert.equal(reportQuerySchema.safeParse({pageSize:100000}).success,false);
});
test('CSV cell text cannot start an executable spreadsheet formula',()=>{
  for(const value of ['=1+1','+919999999999','@SUM(A1)',' -1+2','\t=HYPERLINK("bad")'])assert.equal(spreadsheetText(value),"'"+value);
  assert.equal(spreadsheetText('Donor name'),'Donor name');
});
test('locations default to real office addresses and saved empty or expanded lists survive',()=>{
  const seed=siteSchema.parse(JSON.parse(readFileSync('data/seed.json','utf8')));
  const prepared=prepareSite(seed);assert.equal(prepared.settings.locations?.length,2);
  assert.equal(prepared.settings.locations?.[0].address,seed.settings.address);
  seed.settings.locations=[];assert.equal(prepareSite(seed).settings.locations?.length,0);
  seed.settings.locations=[{id:'new',name:'Another office',description:'Test',address:'Test address'}];
  assert.equal(prepareSite(seed).settings.locations?.[0].id,'new');
});
test('package settings require bounded amounts and unique stable identifiers',()=>{
  const seed=JSON.parse(readFileSync('data/seed.json','utf8'));
  const pack={id:'meal',name:'Meals',type:'Food',description:'',active:true,amount:10000};
  seed.settings.packages=[pack];assert.ok(siteSchema.safeParse(seed).success);
  seed.settings.packages=[pack,pack];assert.equal(siteSchema.safeParse(seed).success,false);
  seed.settings.packages=[{...pack,amount:-100}];assert.equal(siteSchema.safeParse(seed).success,false);
  seed.settings.packages=[{...pack,id:'bad#id'}];assert.equal(siteSchema.safeParse(seed).success,false);
});


test('checkout package snapshots use approved server prices and immutable details',()=>{
  const packages=[{id:'meal',name:'Meals',type:'Food',description:'Description',active:true,amount:20000}];
  assert.equal(resolveDonationPackage(packages,undefined,10000),null);
  assert.throws(()=>resolveDonationPackage(packages,'meal',100));
  assert.throws(()=>resolveDonationPackage(packages,'unknown',20000));
  assert.throws(()=>resolveDonationPackage([{...packages[0],active:false}],'meal',20000));
  const snapshot=resolveDonationPackage(packages,'meal',20000);
  packages[0].name='Changed later';packages[0].amount=30000;
  assert.deepEqual(snapshot,{id:'meal',name:'Meals',type:'Food',amount:20000});
});
