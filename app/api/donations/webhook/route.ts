import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { hashToken } from '@/lib/security';
import { applyPayment, validSignature } from '@/lib/payments';
import { readBytes, RequestError } from '@/lib/request';
import { z } from 'zod';
export async function POST(request: Request) {
  if (Number(request.headers.get('content-length')) > 128000) return new Response('Too large', { status: 413 });
  let raw:string;
  try{raw=new TextDecoder('utf-8',{fatal:true}).decode(await readBytes(request,128000));}catch(e){return NextResponse.json({error:'Invalid webhook request.'},{status:e instanceof RequestError?e.status:400});}
  if (raw.length > 128000 || !validSignature(raw, request.headers.get('x-razorpay-signature') || '', process.env.RAZORPAY_WEBHOOK_SECRET || '')) return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 });
  try {
    const parsed=z.object({event:z.string().max(100),payload:z.object({payment:z.object({entity:z.object({id:z.string().regex(/^pay_[a-zA-Z0-9]+$/).max(100),order_id:z.string().regex(/^order_[a-zA-Z0-9]+$/).max(100),amount:z.number().int().positive(),currency:z.literal('INR'),status:z.enum(['captured','refunded','authorized','failed','created']),amount_refunded:z.number().int().nonnegative().optional(),method:z.string().regex(/^[a-z_]{1,40}$/).optional()})}).optional()})}).safeParse(JSON.parse(raw));
    if(!parsed.success)return NextResponse.json({error:'Invalid webhook payload.'},{status:400});
    const event=parsed.data;const payment=event.payload.payment?.entity;
    const id = (request.headers.get('x-razorpay-event-id') || hashToken(raw)).slice(0, 200);
    const client=await(await db()).connect();
    try{
      await client.query('BEGIN');
      const inserted=await client.query('INSERT INTO payment_events(event_id,payload) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING event_id',[id,JSON.stringify({event:event.event,paymentId:payment?.id,orderId:payment?.order_id})]);
      if(inserted.rowCount&&payment&&['payment.captured','payment.refunded'].includes(event.event))await applyPayment(client,payment);
      await client.query('COMMIT');
    }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
    return NextResponse.json({ ok: true });
  } catch(e) { return NextResponse.json({ error: e instanceof SyntaxError?'Invalid webhook payload.':'Please retry.' }, { status: e instanceof SyntaxError?400:500 }); }
}
