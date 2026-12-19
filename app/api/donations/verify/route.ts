import { NextResponse } from 'next/server';
import { z } from 'zod';
import {limited} from '@/lib/db';
import {clientIdentity} from '@/lib/client-identity';
import { sameOrigin } from '@/lib/security';
import { confirmPayment, razorpay, validSignature } from '@/lib/payments';
import { readJson, RequestError } from '@/lib/request';
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Request not allowed.' }, { status: 403 });
  let body:unknown;
  try{body=await readJson(request);}catch(e){return NextResponse.json({error:e instanceof RequestError?e.message:'Invalid request.'},{status:e instanceof RequestError?e.status:400});}
  const parsed = z.object({ razorpay_order_id: z.string().max(100).regex(/^order_[a-zA-Z0-9]+$/), razorpay_payment_id: z.string().max(100).regex(/^pay_[a-zA-Z0-9]+$/), razorpay_signature: z.string().length(64) }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payment response.' }, { status: 400 });
  const d = parsed.data;
  if (!validSignature(`${d.razorpay_order_id}|${d.razorpay_payment_id}`, d.razorpay_signature, process.env.RAZORPAY_KEY_SECRET || '')) return NextResponse.json({ error: 'Payment verification failed.' }, { status: 400 });
  try {
    const source=clientIdentity(request);
    if(await limited(`payment-verify:${source}`,30,60))return NextResponse.json({error:'Please wait before checking again.'},{status:429});
    const payment = await razorpay(`payments/${d.razorpay_payment_id}`);
    if (payment.order_id !== d.razorpay_order_id) return NextResponse.json({ error: 'Payment does not match this order.' }, { status: 400 });
    const confirmed = await confirmPayment(payment);
    if(payment.status==='refunded'||payment.amount_refunded>0)return NextResponse.json({confirmed:false,refunded:true,message:'This payment has a refund recorded. Please contact our team with your payment reference.'});
    return NextResponse.json({ confirmed, message: confirmed ? 'Thank you. Your donation is confirmed.' : 'Your payment is being confirmed. Please keep your payment reference.' });
  } catch(error) {if(error instanceof RequestError)return NextResponse.json({error:error.message},{status:error.status}); return NextResponse.json({ confirmed: false, message: 'Your payment is being confirmed. Please keep your payment reference.' }, { status: 202 }); }
}
