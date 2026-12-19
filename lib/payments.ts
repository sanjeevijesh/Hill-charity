export { validSignature } from './security.ts';
import { db } from './db.ts';
import { publicDeployment } from './client-identity.ts';
import { queueMail } from './mail.ts';
export function paymentsReady() {
  if(!(process.env.RAZORPAY_KEY_ID&&process.env.RAZORPAY_KEY_SECRET&&process.env.RAZORPAY_WEBHOOK_SECRET))return false;
  return !(process.env.NODE_ENV==='production'&&publicDeployment()&&!process.env.RAZORPAY_KEY_ID.startsWith('rzp_live_'));
}
export async function razorpay(endpoint: string, data?: unknown) {
  const r = await fetch(`https://api.razorpay.com/v1/${endpoint}`, { method: data ? 'POST' : 'GET', headers: { Authorization: `Basic ${Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')}`, 'Content-Type': 'application/json' }, ...(data ? { body: JSON.stringify(data) } : {}), signal: AbortSignal.timeout(15000), cache: 'no-store' });
  if (!r.ok) throw new Error('Payment provider unavailable');
  return r.json();
}
export type ProviderPayment={id:string;order_id:string;amount:number;currency:string;status:string;amount_refunded?:number;method?:string};
export async function applyPayment(client:import('pg').PoolClient,payment:ProviderPayment){
  if(!['captured','refunded'].includes(payment.status))return false;
  const refunded=payment.amount_refunded||0;
  if(!Number.isSafeInteger(payment.amount)||payment.amount<=0||!Number.isSafeInteger(refunded)||refunded<0||refunded>payment.amount)return false;
  const state=payment.status==='refunded'||refunded>=payment.amount?'refunded':refunded?'partially_refunded':'paid';
  const r=await client.query(`UPDATE donations SET status=CASE WHEN status='refunded' THEN status WHEN status='partially_refunded' AND $5='paid' THEN status ELSE $5 END,payment_id=$1, donor=donor || jsonb_build_object('paymentMethod',COALESCE($6::text,donor->>'paymentMethod'),'refundedAmount',GREATEST(COALESCE((donor->>'refundedAmount')::bigint,0),$7::bigint)) WHERE order_id=$2 AND amount=$3 AND currency=$4 AND (payment_id IS NULL OR payment_id=$1) RETURNING *`,[payment.id,payment.order_id,payment.amount,payment.currency,state,typeof payment.method==='string'&&/^[a-z_]{1,40}$/.test(payment.method)?payment.method:null,refunded]);
  if(!r.rowCount)return false;
  const d=r.rows[0];
  if(d.status!=='paid')await client.query('UPDATE mail_outbox SET cancelled_at=now() WHERE message_key=$1 AND sent_at IS NULL',[`donation:${d.id}`]);
  if(d.status==='paid')await queueMail(client,`donation:${d.id}`,{to:d.donor.email,subject:'Thank you for supporting Hill Charity',lines:[`Dear ${d.donor.name},`,`Thank you for your donation of INR ${(d.amount/100).toFixed(2)}.`,`Reference: ${d.id}`,`Payment: ${d.payment_id}`,'This is a payment acknowledgement. For donation documentation, please contact Hill Charity.']});
  return d.status==='paid';
}
export async function confirmPayment(payment:ProviderPayment){
  const client=await(await db()).connect();
  try{await client.query('BEGIN');const paid=await applyPayment(client,payment);await client.query('COMMIT');return paid;}
  catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
export async function reconcilePayments(){
  if(!paymentsReady())throw new Error('Payment provider is not configured.');
  const p=await db();
  const pending=await p.query("SELECT id,order_id FROM donations WHERE order_id IS NOT NULL AND status IN ('created','paid','partially_refunded') ORDER BY reconciled_at ASC NULLS FIRST,created_at ASC LIMIT 20");
  let checked=0,errors=0;
  for(const donation of pending.rows){
    try{
      const result=await razorpay(`orders/${encodeURIComponent(donation.order_id)}/payments`);
      for(const payment of result.items||[])if(['captured','refunded'].includes(payment.status))await confirmPayment(payment);
      checked++;
    }catch{errors++;}
    finally{await p.query('UPDATE donations SET reconciled_at=now() WHERE id=$1',[donation.id]);}
  }
  return {checked,errors};
}
