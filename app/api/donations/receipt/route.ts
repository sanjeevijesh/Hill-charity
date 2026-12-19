import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdmin } from '@/lib/auth';
import { db, getSite, limited } from '@/lib/db';
import { sameOrigin, validSignature } from '@/lib/security';
import { readJson, RequestError } from '@/lib/request';
import { createReceipt, ReceiptTextError } from '@/lib/receipt';

export const runtime = 'nodejs';
const schema = z.union([
  z.object({ donationId: z.uuid() }),
  z.object({ razorpay_order_id: z.string().max(100).regex(/^order_[a-zA-Z0-9]+$/), razorpay_payment_id: z.string().max(100).regex(/^pay_[a-zA-Z0-9]+$/), razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/) })
]);
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Request not allowed.' }, { status: 403 });
  try {
    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid receipt request.' }, { status: 400 });
    const input = parsed.data;
    let result;
    if ('donationId' in input) {
      if (!await isAdmin()) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
      if (await limited('admin-receipts', 120, 60)) return NextResponse.json({ error: 'Please try again shortly.' }, { status: 429 });
      result = await (await db()).query('SELECT * FROM donations WHERE id=$1', [input.donationId]);
    } else {
      if (!validSignature(`${input.razorpay_order_id}|${input.razorpay_payment_id}`, input.razorpay_signature, process.env.RAZORPAY_KEY_SECRET || '')) return NextResponse.json({ error: 'Receipt access denied.' }, { status: 403 });
      if (await limited(`receipt:${input.razorpay_payment_id}`, 15, 60)) return NextResponse.json({ error: 'Please try again shortly.' }, { status: 429 });
      result = await (await db()).query('SELECT * FROM donations WHERE order_id=$1 AND payment_id=$2', [input.razorpay_order_id, input.razorpay_payment_id]);
    }
    const donation = result.rows[0];
    if (!donation) return NextResponse.json({ error: 'Receipt unavailable.' }, { status: 404 });
    if (donation.status !== 'paid') return NextResponse.json({ error: 'Receipt is available after payment confirmation.' }, { status: 409 });
    const site = await getSite();
    const bytes = await createReceipt(donation, site.site.settings);
    return new Response(Buffer.from(bytes), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="Hill-Charity-${donation.id}.pdf"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
  } catch (error) { return NextResponse.json({ error: error instanceof RequestError || error instanceof ReceiptTextError ? error.message : 'Unable to prepare receipt. Please try again.' }, { status: error instanceof RequestError ? error.status : error instanceof ReceiptTextError ? 422 : 503 }); }
}
