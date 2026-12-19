import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { createReceipt, ReceiptTextError } from '../lib/receipt.ts';

const settings=JSON.parse(readFileSync('data/seed.json','utf8')).settings;
const donation={id:'11111111-1111-4111-8111-111111111111',amount:100000,currency:'INR',status:'paid',order_id:'order_receiptQA',payment_id:'pay_receiptQA',created_at:new Date(),donor:{name:'Sample Donor',email:'sample@example.test',phone:'+91 9999999999',programme:'General support',paymentMode:'test'}};
mkdirSync('tmp/pdfs',{recursive:true});
for(const [name,donor] of [['standard','Sample Donor'],['tamil','அன்பு சிவா'],['long','A very long donor name '.repeat(4)]]){
  const bytes=await createReceipt({...donation,donor:{...donation.donor,name:donor}},settings);
  assert.equal((await PDFDocument.load(bytes)).getPageCount(),1);
  writeFileSync(`tmp/pdfs/receipt-${name}.pdf`,bytes);
  console.log(`PASS ${name} receipt generates a one-page PDF`);
}
await assert.rejects(()=>createReceipt({...donation,status:'created'},settings));
console.log('PASS unconfirmed donation cannot render a receipt');
await assert.rejects(()=>createReceipt({...donation,status:'refunded'},settings));
console.log('PASS refunded donation cannot render a paid receipt');
await assert.rejects(()=>createReceipt({...donation,donor:{...donation.donor,name:'Sample 🌍'}},settings),ReceiptTextError);
console.log('PASS unsupported characters are never silently substituted in a donor name');
