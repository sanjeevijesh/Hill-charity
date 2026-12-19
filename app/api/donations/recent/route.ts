import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { createHash } from 'node:crypto';

export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    const pool = await db();
    // Public acknowledgements never expose donor identity.
    // Outbox creation records the first confirmed payment, not order creation.
    const mode = process.env.NODE_ENV !== 'production' && process.env.RAZORPAY_KEY_ID?.startsWith('rzp_test_') ? 'test' : 'live';
    const { rows } = await pool.query(`SELECT d.id FROM donations d
      JOIN mail_outbox m ON m.message_key = 'donation:' || d.id::text
      WHERE d.status = 'paid' AND d.currency = 'INR' AND d.donor->>'paymentMode' = $1
        AND m.created_at > now() - interval '5 minutes' AND m.created_at <= now()
      ORDER BY m.created_at ASC, d.id ASC LIMIT 100`, [mode]);
    return NextResponse.json({ donations: rows.map(row => ({ key: createHash('sha256').update(`public-thanks:${row.id}`).digest('hex'), name: 'a kind supporter' })) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ donations: [] }, { status: 503 });
  }
}
